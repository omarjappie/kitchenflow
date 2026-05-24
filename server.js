'use strict';
const express = require('express');
const path = require('path');
const multer = require('multer');
const db = require('./database');
const calc = require('./calculator');
const views = require('./views');
const { readPlansFromBuffer } = require('./plan-reader');
const cuttingEng = require('./cutting-engine');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true, limit: '20mb' }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Multer — in-memory PDF upload (max 25MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files are accepted'));
  },
});

// Wrap async route handlers so errors propagate correctly
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
app.get('/', wrap(async (req, res) => {
  const jobs = await db.getAllJobs();
  res.send(views.dashboard(jobs));
}));

// ── NEW JOB ───────────────────────────────────────────────────────────────────
app.get('/jobs/new', wrap(async (req, res) => {
  res.send(views.jobForm(await db.getTemplates()));
}));

app.post('/jobs', wrap(async (req, res) => {
  const { project_name, order_number, client_name, job_date, designer, factory_notes, spec_template_id } = req.body;
  if (!project_name?.trim()) return res.send(views.jobForm(await db.getTemplates(), req.body, ['Project name is required']));
  const id = await db.createJob({ project_name, order_number, client_name, job_date, designer, factory_notes, spec_template_id });
  res.redirect(`/jobs/${id}`);
}));

// ── EDIT JOB ──────────────────────────────────────────────────────────────────
app.get('/jobs/:id/edit', wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (!job) return res.redirect('/');
  res.send(views.jobForm(await db.getTemplates(), job));
}));

app.post('/jobs/:id', wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (!job) return res.redirect('/');
  await db.updateJob(req.params.id, { ...req.body, status: job.status });
  res.redirect(`/jobs/${req.params.id}`);
}));

// ── JOB STATUS ────────────────────────────────────────────────────────────────
app.post('/jobs/:id/status', wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (job) await db.updateJob(req.params.id, { ...job, status: req.body.status });
  res.redirect(`/jobs/${req.params.id}`);
}));

// ── DELETE JOB ────────────────────────────────────────────────────────────────
app.get('/jobs/:id/delete', wrap(async (req, res) => {
  await db.deleteJob(req.params.id);
  res.redirect('/');
}));

// ── JOB DETAIL ────────────────────────────────────────────────────────────────
app.get('/jobs/:id', wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (!job) return res.redirect('/');
  const [units, templates] = await Promise.all([db.getUnits(req.params.id), db.getTemplates()]);
  res.send(views.jobDetail(job, units, templates));
}));

// ── ADD / EDIT UNIT ───────────────────────────────────────────────────────────
app.post('/jobs/:id/units', wrap(async (req, res) => {
  await db.upsertUnit({ ...req.body, job_id: req.params.id });
  res.redirect(`/jobs/${req.params.id}`);
}));

app.post('/jobs/:id/units/:uid', wrap(async (req, res) => {
  await db.upsertUnit({ ...req.body, id: req.params.uid, job_id: req.params.id });
  res.redirect(`/jobs/${req.params.id}`);
}));

// ── DELETE UNIT ───────────────────────────────────────────────────────────────
app.get('/jobs/:id/units/:uid/delete', wrap(async (req, res) => {
  await db.deleteUnit(req.params.uid);
  res.redirect(`/jobs/${req.params.id}`);
}));

// ── GENERATE ──────────────────────────────────────────────────────────────────
app.get('/jobs/:id/generate', wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (!job) return res.redirect('/');
  const units = await db.getUnits(req.params.id);
  if (units.length === 0) return res.redirect(`/jobs/${req.params.id}`);

  const spec = buildSpec(job);
  const parts = calc.generateAllParts(units, spec);
  await db.saveParts(req.params.id, parts);

  const hardware = calc.calcHardware(units, spec);
  const boardEst = calc.calcBoardEstimate(parts, spec);
  const validation = calc.validateJob(units, parts, spec);

  if (job.status === 'draft') await db.updateJob(req.params.id, { ...job, status: 'in_progress' });

  res.send(views.resultsPage(job, units, parts, hardware, boardEst, validation));
}));

// ── EXPORT CSV ────────────────────────────────────────────────────────────────
app.get('/jobs/:id/export/csv', wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (!job) return res.redirect('/');
  let parts = await db.getParts(req.params.id);

  if (parts.length === 0) {
    const units = await db.getUnits(req.params.id);
    parts = calc.generateAllParts(units, buildSpec(job));
    await db.saveParts(req.params.id, parts);
  }

  const rows = [
    ['Item No','Unit Description','Part Name','Material','Height (mm)','Width (mm)','Quantity','Edging','Grain','Notes'],
    ...parts.map(p=>[
      p.plan_number, p.part_type?.replace('_',' '), p.part_name, p.material,
      p.height_mm, p.width_mm, p.quantity, p.edging_code, p.grain_direction, p.notes||''
    ])
  ];
  const csv = rows.map(r=>r.map(v=>{ const s=String(v??''); return s.includes(',')|| s.includes('"')?`"${s.replace(/"/g,'""')}"`:s; }).join(',')).join('\r\n');
  const filename = `${(job.project_name||'job').replace(/[^a-zA-Z0-9]/g,'_')}_cutting_list.csv`;
  res.setHeader('Content-Type','text/csv');
  res.setHeader('Content-Disposition',`attachment; filename="${filename}"`);
  res.send(csv);
}));

// ── PRINT REPORT ─────────────────────────────────────────────────────────────
app.get('/jobs/:id/report', wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (!job) return res.redirect('/');
  const units = await db.getUnits(req.params.id);
  let parts = await db.getParts(req.params.id);
  if (parts.length === 0) {
    parts = calc.generateAllParts(units, buildSpec(job));
    await db.saveParts(req.params.id, parts);
  }
  const spec = buildSpec(job);
  const hardware = calc.calcHardware(units, spec);
  const boardEst = calc.calcBoardEstimate(parts, spec);

  const carcass     = parts.filter(p=>p.material_category==='carcass');
  const doorParts   = parts.filter(p=>['door','drawer_front'].includes(p.part_type));
  const panels      = parts.filter(p=>p.material_category==='visible_panel');
  const masonite    = parts.filter(p=>p.material_category==='masonite');
  const drawerBoxes = parts.filter(p=>p.material_category==='drawer_box');
  const plinths     = parts.filter(p=>p.material_category==='plinth');

  const pTbl = list => `<table class="t"><thead><tr><th>No.</th><th>Part</th><th>Material</th><th>H</th><th>W</th><th>Qty</th><th>Edging</th><th>Grain</th><th>Notes</th></tr></thead><tbody>
    ${list.map((p,i)=>`<tr class="${i%2?'shade':''}"><td>${p.plan_number}</td><td>${p.part_name}</td><td>${p.material}</td><td>${p.height_mm}</td><td>${p.width_mm}</td><td>${p.quantity}</td><td>${p.edging_code||''}</td><td>${p.grain_direction||''}</td><td>${p.notes||''}</td></tr>`).join('')}
  </tbody></table>`;

  res.send(`<!DOCTYPE html><html><head><meta charset="UTF-8">
  <title>Production Report — ${job.project_name}</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;font-size:11px;color:#222}
    .cover{text-align:center;padding:60px 40px;background:#1B3A6B;color:#fff}
    .cover h1{font-size:28px;margin-bottom:8px}.cover h2{font-size:16px;font-weight:normal;opacity:.8}
    .cover .meta{margin-top:20px;font-size:13px;opacity:.9}
    .section{padding:16px;margin-top:20px}
    .section h2{font-size:14px;color:#1B3A6B;border-bottom:2px solid #1B3A6B;padding-bottom:4px;margin-bottom:10px}
    table.t{width:100%;border-collapse:collapse;font-size:10px}
    table.t th{background:#1B3A6B;color:#fff;padding:4px 6px;text-align:left}
    table.t td{padding:3px 6px;border-bottom:1px solid #eee}
    tr.shade td{background:#f5f7fa}
    .spec-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .spec-box{background:#f0f4f8;padding:10px;border-radius:4px}
    .spec-box b{display:block;color:#1B3A6B;margin-bottom:4px}
    @media print{@page{size:A4;margin:15mm}}
  </style></head><body>
  <div class="cover">
    <h1>KitchenFlow AI — Factory Production Pack</h1>
    <h2>${job.project_name}</h2>
    <div class="meta">Order: ${job.order_number||'—'} &nbsp;|&nbsp; Client: ${job.client_name||'—'} &nbsp;|&nbsp; Date: ${job.job_date||'—'} &nbsp;|&nbsp; Designer: ${job.designer||'—'}</div>
    <div class="meta" style="margin-top:8px;font-size:11px;opacity:.7">Revision ${job.revision||1} &nbsp;|&nbsp; Generated: ${new Date().toLocaleDateString()}</div>
  </div>
  <div class="section"><h2>Project Specifications</h2>
    <div class="spec-grid">
      <div class="spec-box"><b>Carcass</b>${job.carcass_material||'—'}<br>H: ${job.base_carcass_height||780}mm | Base D: ${job.base_depth||565}mm | Wall D: ${job.wall_depth||320}mm<br>Edging: ${job.carcass_edging||'1L1mm 2S0.4mm'}</div>
      <div class="spec-box"><b>Doors / Panels</b>${job.door_material||'—'}<br>Edging: ${job.door_edging||'EAR 1mm'}</div>
      <div class="spec-box"><b>Backing</b>${job.backing_material||'3mm Masonite'}</div>
      <div class="spec-box"><b>Plinth</b>${job.plinth_material||'—'} — ${job.plinth_height||100}mm</div>
      <div class="spec-box"><b>Board</b>${job.board_length||2700}x${job.board_width||1830}mm — Grain along ${job.board_length||2700}mm</div>
      <div class="spec-box"><b>Hardware</b>${job.handle_type||'handle'} handles &nbsp;|&nbsp; ${job.runner_brand||'Grass Nova Pro'} ${job.runner_length||500}mm</div>
    </div>
  </div>
  <div class="section"><h2>Plan Number Coverage Checklist</h2>
    <table class="t"><thead><tr><th>No.</th><th>Unit Type</th><th>W</th><th>H</th><th>D</th><th>Status</th></tr></thead><tbody>
    ${units.map((u,i)=>`<tr class="${i%2?'shade':''}"><td>${u.plan_number}</td><td>${(u.unit_type||'').replace('_',' ')}</td><td>${u.width_mm||'—'}</td><td>${u.height_mm||'—'}</td><td>${u.depth_mm||'—'}</td><td>Covered</td></tr>`).join('')}
    </tbody></table>
  </div>
  <div class="section"><h2>1. Carcass Cutting List</h2>${pTbl(carcass)}</div>
  <div class="section"><h2>2. Door, Drawer Front & Panel List</h2>${pTbl([...doorParts,...panels])}</div>
  <div class="section"><h2>3. Masonite Back List</h2>${pTbl(masonite)}</div>
  <div class="section"><h2>4. Drawer Box List</h2>${pTbl(drawerBoxes)}</div>
  <div class="section"><h2>5. Plinth List</h2>${pTbl(plinths)}</div>
  <div class="section"><h2>6. Hardware List</h2>
    <table class="t" style="max-width:400px"><thead><tr><th>Item</th><th>Qty</th></tr></thead><tbody>
    ${Object.entries(hardware).filter(([,v])=>v>0).map(([k,v],i)=>`<tr class="${i%2?'shade':''}"><td>${k.replace(/_/g,' ')}</td><td>${v}</td></tr>`).join('')}
    </tbody></table>
  </div>
  <div class="section"><h2>7. Board Estimate</h2>
    <table class="t" style="max-width:600px"><thead><tr><th>Material</th><th>Parts</th><th>Net Area</th><th>+Waste</th><th>Boards Required</th></tr></thead><tbody>
    ${boardEst.map((b,i)=>`<tr class="${i%2?'shade':''}"><td>${b.material}</td><td>${b.count}</td><td>${b.net_m2} m2</td><td>${b.gross_m2} m2</td><td><b>${b.boards}</b></td></tr>`).join('')}
    </tbody></table>
  </div>
  <script>window.onload=()=>window.print()</script>
  </body></html>`);
}));

// ── UPLOAD PLANS (AI PDF READER) ──────────────────────────────────────────────

// Show upload form
app.get('/jobs/:id/upload-plans', wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (!job) return res.redirect('/');
  res.send(views.uploadPlansForm(job));
}));

// Process the uploaded PDF with Claude AI
app.post('/jobs/:id/upload-plans', upload.single('plans_pdf'), wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (!job) return res.redirect('/');

  if (!req.file) {
    return res.send(views.uploadPlansForm(job, 'Please select a PDF file to upload.'));
  }

  try {
    // 1. Send PDF to Claude API — get structured plan data
    const planData = await readPlansFromBuffer(req.file.buffer);

    // 2. Persist extracted data to the job record
    await db.savePlanData(req.params.id, planData);

    // 3. Generate the four cutting list sections
    const sections  = planData.sections || [];
    const spec      = buildSpec(job);
    const sectionA  = cuttingEng.generateCarcassParts(sections);
    const sectionB  = cuttingEng.generateDoorPanelParts(sections);
    const sectionC  = cuttingEng.generateDrawerBoxes(sections, spec);
    const sectionD  = cuttingEng.generateHardware(sections, spec);
    const planNums  = cuttingEng.getPlanNumberChecklist(sections);

    // 4. Return the formatted cutting list
    res.send(views.cuttingListView(job, planData, sectionA, sectionB, sectionC, sectionD, planNums));

  } catch (err) {
    console.error('Plan upload error:', err);
    res.send(views.uploadPlansForm(job, `Error reading plans: ${err.message}`));
  }
}));

// Re-view a previously uploaded cutting list
app.get('/jobs/:id/cutting-list', wrap(async (req, res) => {
  const job = await db.getJob(req.params.id);
  if (!job) return res.redirect('/');

  const planData = await db.getPlanData(req.params.id);
  if (!planData) return res.redirect(`/jobs/${req.params.id}/upload-plans`);

  const sections = planData.sections || [];
  const spec     = buildSpec(job);
  const sectionA = cuttingEng.generateCarcassParts(sections);
  const sectionB = cuttingEng.generateDoorPanelParts(sections);
  const sectionC = cuttingEng.generateDrawerBoxes(sections, spec);
  const sectionD = cuttingEng.generateHardware(sections, spec);
  const planNums = cuttingEng.getPlanNumberChecklist(sections);

  res.send(views.cuttingListView(job, planData, sectionA, sectionB, sectionC, sectionD, planNums));
}));

// ── ERROR HANDLER ─────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send(`<h2>Error</h2><pre>${err.message}</pre><a href="/">Back to dashboard</a>`);
});

// ── HELPER ────────────────────────────────────────────────────────────────────
function buildSpec(job) {
  return {
    carcass_material:     job.carcass_material     || 'Picco White / White Melamine 16mm',
    door_material:        job.door_material         || 'Melowood Harvard Cherry Fusion 16mm',
    backing_material:     job.backing_material      || '3mm Masonite',
    plinth_material:      job.plinth_material       || 'Harvard Cherry 16mm',
    base_carcass_height:  job.base_carcass_height   || 780,
    base_depth:           job.base_depth            || 565,
    wall_depth:           job.wall_depth            || 320,
    plinth_height:        job.plinth_height         || 100,
    board_length:         job.board_length          || 2700,
    board_width:          job.board_width           || 1830,
    carcass_edging:       job.carcass_edging        || '1L1mm 2S0.4mm',
    door_edging:          job.door_edging           || 'EAR1mm',
    base_shelves:         job.base_shelves          || 1,
    runner_brand:         job.runner_brand          || 'Grass Nova Pro',
    runner_length:        job.runner_length         || 500,
    runner_side_deduction:job.runner_side_deduction || 20,
    handle_type:          job.handle_type           || 'handle',
    waste_factor:         job.waste_factor          || 0.15,
  };
}

// ── START ─────────────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  const os = require('os');
  const nets = os.networkInterfaces();
  const localIPs = [];
  for (const iface of Object.values(nets)) {
    for (const net of iface) {
      if (net.family === 'IPv4' && !net.internal) localIPs.push(net.address);
    }
  }
  console.log(`\nKitchenFlow AI is running!\n`);
  console.log(`   This computer:  http://localhost:${PORT}`);
  if (localIPs.length > 0) {
    console.log(`\n   From your phone (same WiFi):`);
    localIPs.forEach(ip => console.log(`      http://${ip}:${PORT}`));
  }
  if (process.env.DATABASE_URL) {
    console.log(`\n   PostgreSQL connected`);
  } else {
    console.log(`\n   Using local JSON storage (no DATABASE_URL set)`);
  }
  console.log(`\n   Press Ctrl+C to stop\n`);
});