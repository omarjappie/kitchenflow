'use strict';

const UNIT_TYPES = [
  {value:'base',       label:'Base Unit'},
  {value:'drawer',     label:'Drawer Unit'},
  {value:'sink',       label:'Sink Base'},
  {value:'oven',       label:'Oven Housing'},
  {value:'hob',        label:'Hob Unit'},
  {value:'wall',       label:'Wall Unit'},
  {value:'tall',       label:'Tall Unit'},
  {value:'pantry',     label:'Pantry Unit'},
  {value:'island',     label:'Island Unit'},
  {value:'open_shelf', label:'Open Shelf'},
  {value:'filler',     label:'Filler'},
  {value:'side_panel', label:'Side Panel'},
  {value:'end_panel',  label:'End Panel'},
  {value:'plinth',     label:'Plinth (standalone)'},
  {value:'appliance',  label:'Appliance Housing'},
  {value:'pullout_bin',label:'Pull-Out Bin Unit'},
];

const statusBadge = s => {
  const map = { draft:'badge-secondary', in_progress:'badge-warning', complete:'badge-success', on_hold:'badge-error' };
  return `<span class="badge ${map[s]||'badge-ghost'}">${s?.replace('_',' ')}</span>`;
};

const layout = (title, body, scripts='') => `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} — KitchenFlow AI</title>
<link href="https://cdn.jsdelivr.net/npm/daisyui@4.6.0/dist/full.min.css" rel="stylesheet">
<script src="https://cdn.tailwindcss.com"></script>
<style>
  body{font-family:'Inter',system-ui,sans-serif}
  .kf-header{background:linear-gradient(135deg,#1B3A6B 0%,#2E5FA3 100%)}
  .part-carcass{background:#EBF4FF}
  .part-door{background:#F0FFF0}
  .part-masonite{background:#FFFBEB}
  .part-plinth{background:#FFF0F0}
  .part-drawer_box{background:#F5F0FF}
  .part-visible_panel{background:#F0F8FF}
  @media print{.no-print{display:none!important}.print-full{width:100%!important}}
</style>
</head>
<body class="bg-gray-50 min-h-screen">
<nav class="kf-header text-white shadow-lg">
  <div class="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
    <a href="/" class="flex items-center gap-3">
      <div class="w-9 h-9 bg-white rounded-lg flex items-center justify-center">
        <span class="text-blue-800 font-black text-lg">K</span>
      </div>
      <div>
        <div class="font-bold text-lg leading-tight">KitchenFlow AI</div>
        <div class="text-blue-200 text-xs">Factory Production System</div>
      </div>
    </a>
    <div class="flex gap-3 no-print">
      <a href="/" class="btn btn-sm btn-ghost text-white">Dashboard</a>
      <a href="/jobs/new" class="btn btn-sm bg-amber-500 hover:bg-amber-400 text-white border-0">+ New Job</a>
    </div>
  </div>
</nav>
<main class="max-w-7xl mx-auto px-4 py-6">${body}</main>
<footer class="text-center text-xs text-gray-400 py-4 no-print">KitchenFlow AI v1.0 — Factory Production System</footer>
${scripts}
</body></html>`;

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
function dashboard(jobs) {
  const stats = {
    total: jobs.length,
    complete: jobs.filter(j=>j.status==='complete').length,
    inProgress: jobs.filter(j=>j.status==='in_progress').length,
    draft: jobs.filter(j=>j.status==='draft').length,
  };
  const rows = jobs.map(j => `
    <tr class="hover cursor-pointer" onclick="location.href='/jobs/${j.id}'">
      <td class="font-semibold text-blue-800">${j.project_name}</td>
      <td class="font-mono text-sm">${j.order_number||'—'}</td>
      <td>${j.client_name||'—'}</td>
      <td>${j.job_date||'—'}</td>
      <td>${j.designer||'—'}</td>
      <td>${j.template_name||'Custom'}</td>
      <td class="text-center">${j.unit_count||0}</td>
      <td>${statusBadge(j.status)}</td>
      <td>
        <a href="/jobs/${j.id}" class="btn btn-xs btn-outline btn-primary">Open</a>
        <a href="/jobs/${j.id}/delete" class="btn btn-xs btn-outline btn-error" onclick="return confirm('Delete this job?')">Del</a>
      </td>
    </tr>`).join('');

  return layout('Dashboard', `
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="text-2xl font-bold text-gray-800">Job Dashboard</h1>
        <p class="text-gray-500 text-sm">All kitchen production jobs</p>
      </div>
      <a href="/jobs/new" class="btn btn-primary no-print">+ New Job</a>
    </div>

    <div class="grid grid-cols-4 gap-4 mb-6">
      <div class="stat bg-white rounded-xl shadow border border-gray-100 p-4">
        <div class="stat-title text-xs">Total Jobs</div>
        <div class="stat-value text-2xl text-blue-800">${stats.total}</div>
      </div>
      <div class="stat bg-white rounded-xl shadow border border-gray-100 p-4">
        <div class="stat-title text-xs">In Progress</div>
        <div class="stat-value text-2xl text-amber-500">${stats.inProgress}</div>
      </div>
      <div class="stat bg-white rounded-xl shadow border border-gray-100 p-4">
        <div class="stat-title text-xs">Complete</div>
        <div class="stat-value text-2xl text-green-600">${stats.complete}</div>
      </div>
      <div class="stat bg-white rounded-xl shadow border border-gray-100 p-4">
        <div class="stat-title text-xs">Draft</div>
        <div class="stat-value text-2xl text-gray-400">${stats.draft}</div>
      </div>
    </div>

    <div class="bg-white rounded-xl shadow border border-gray-100 overflow-hidden">
      <div class="p-4 border-b border-gray-100 flex items-center justify-between">
        <h2 class="font-semibold text-gray-700">All Jobs</h2>
        <input type="text" placeholder="Filter jobs..." class="input input-bordered input-sm w-64" oninput="filterTable(this.value)">
      </div>
      ${jobs.length === 0 ? `
        <div class="p-12 text-center text-gray-400">
          <div class="text-5xl mb-3">📋</div>
          <div class="font-medium">No jobs yet</div>
          <div class="text-sm mt-1">Create your first job to get started</div>
          <a href="/jobs/new" class="btn btn-primary btn-sm mt-4">Create First Job</a>
        </div>` : `
      <div class="overflow-x-auto">
        <table class="table table-sm" id="jobTable">
          <thead class="bg-gray-50">
            <tr><th>Project</th><th>Order No.</th><th>Client</th><th>Date</th><th>Designer</th><th>Template</th><th class="text-center">Units</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`}
    </div>`,
  `<script>
    function filterTable(q){
      const rows=document.querySelectorAll('#jobTable tbody tr');
      rows.forEach(r=>r.style.display=r.innerText.toLowerCase().includes(q.toLowerCase())?'':'none');
    }
  </script>`);
}

// ── NEW JOB / EDIT JOB ───────────────────────────────────────────────────────
function jobForm(templates, job={}, errors=[]) {
  const today = new Date().toISOString().split('T')[0];
  const tOpts = templates.map(t => `<option value="${t.id}" ${job.spec_template_id===t.id?'selected':''}>${t.name}</option>`).join('');
  const isEdit = !!job.id;
  return layout(isEdit ? 'Edit Job' : 'New Job', `
    <div class="mb-6">
      <h1 class="text-2xl font-bold text-gray-800">${isEdit?'Edit Job':'New Job'}</h1>
      <p class="text-gray-500 text-sm">${isEdit?`Editing: ${job.project_name}`:'Create a new kitchen production job'}</p>
    </div>
    ${errors.length?`<div class="alert alert-error mb-4"><ul>${errors.map(e=>`<li>${e}</li>`).join('')}</ul></div>`:''}
    <div class="bg-white rounded-xl shadow border border-gray-100 p-6 max-w-2xl">
      <form method="POST" action="${isEdit?`/jobs/${job.id}`:`/jobs`}">
        <div class="grid grid-cols-2 gap-4">
          <div class="col-span-2 form-control">
            <label class="label"><span class="label-text font-medium">Project Name *</span></label>
            <input name="project_name" class="input input-bordered" required value="${job.project_name||''}" placeholder="e.g. Grassy Knoll — House Lasswade">
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text font-medium">Order Number</span></label>
            <input name="order_number" class="input input-bordered" value="${job.order_number||''}" placeholder="e.g. O/N14662">
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text font-medium">Client Name</span></label>
            <input name="client_name" class="input input-bordered" value="${job.client_name||''}" placeholder="e.g. Mr & Mrs Smith">
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text font-medium">Date</span></label>
            <input name="job_date" type="date" class="input input-bordered" value="${job.job_date||today}">
          </div>
          <div class="form-control">
            <label class="label"><span class="label-text font-medium">Designer / Salesperson</span></label>
            <input name="designer" class="input input-bordered" value="${job.designer||''}" placeholder="e.g. John McDonald">
          </div>
          <div class="col-span-2 form-control">
            <label class="label"><span class="label-text font-medium">Spec Template</span></label>
            <select name="spec_template_id" class="select select-bordered">
              <option value="">— Select template —</option>
              ${tOpts}
            </select>
          </div>
          <div class="col-span-2 form-control">
            <label class="label"><span class="label-text font-medium">Factory Notes</span></label>
            <textarea name="factory_notes" class="textarea textarea-bordered" rows="3" placeholder="Any special factory instructions...">${job.factory_notes||''}</textarea>
          </div>
        </div>
        <div class="flex gap-3 mt-6">
          <button type="submit" class="btn btn-primary">${isEdit?'Save Changes':'Create Job'}</button>
          <a href="${isEdit?`/jobs/${job.id}`:'/'}\" class="btn btn-ghost">Cancel</a>
        </div>
      </form>
    </div>`);
}

// ── JOB DETAIL (unit schedule) ────────────────────────────────────────────────
function jobDetail(job, units, templates) {
  const typeOpts = UNIT_TYPES.map(t=>`<option value="${t.value}">${t.label}</option>`).join('');
  const unitRows = units.map((u,i) => {
    const typeLabel = UNIT_TYPES.find(t=>t.value===u.unit_type)?.label || u.unit_type;
    const flags = [
      u.has_visible_left?'Vis L':'',
      u.has_visible_right?'Vis R':'',
      u.is_island?'Island':'',
      u.appliance_by_client?'Client appl.':''
    ].filter(Boolean).join(', ');
    return `<tr>
      <td class="font-bold text-blue-800 text-center">${u.plan_number}</td>
      <td>${typeLabel}</td>
      <td class="text-right font-mono">${u.width_mm||'—'}</td>
      <td class="text-right font-mono">${u.height_mm||'—'}</td>
      <td class="text-right font-mono">${u.depth_mm||'—'}</td>
      <td class="text-center">${u.num_doors||0}D / ${u.num_drawer_fronts||0}DF / ${u.num_drawers||0}DB</td>
      <td class="text-xs text-gray-500">${flags||'—'}</td>
      <td class="text-xs text-gray-500 max-w-xs truncate">${u.notes||''}</td>
      <td>
        <button class="btn btn-xs btn-outline btn-primary" onclick="editUnit('${u.id}')">Edit</button>
        <a href="/jobs/${job.id}/units/${u.id}/delete" class="btn btn-xs btn-outline btn-error" onclick="return confirm('Delete unit ${u.plan_number}?')">Del</a>
      </td>
    </tr>`;
  }).join('');

  const tplOpts = templates.map(t=>`<option value="${t.id}" ${job.spec_template_id===t.id?'selected':''}>${t.name}</option>`).join('');

  return layout(`${job.project_name}`, `
    <div class="flex items-start justify-between mb-4 flex-wrap gap-3">
      <div>
        <div class="flex items-center gap-3">
          <h1 class="text-xl font-bold text-gray-800">${job.project_name}</h1>
          ${statusBadge(job.status)}
        </div>
        <div class="text-sm text-gray-500 mt-1 flex gap-4">
          ${job.order_number?`<span>Order: <strong>${job.order_number}</strong></span>`:''}
          ${job.client_name?`<span>Client: <strong>${job.client_name}</strong></span>`:''}
          ${job.designer?`<span>Designer: <strong>${job.designer}</strong></span>`:''}
          ${job.job_date?`<span>Date: <strong>${job.job_date}</strong></span>`:''}
        </div>
        ${job.factory_notes?`<div class="text-xs text-amber-700 bg-amber-50 rounded px-3 py-1 mt-2 border border-amber-200">📋 ${job.factory_notes}</div>`:''}
      </div>
      <div class="flex gap-2 no-print flex-wrap">
        <a href="/jobs/${job.id}/edit" class="btn btn-sm btn-outline">Edit Job</a>
        <form method="POST" action="/jobs/${job.id}/status" class="inline">
          <select name="status" class="select select-bordered select-sm" onchange="this.form.submit()">
            <option value="draft" ${job.status==='draft'?'selected':''}>Draft</option>
            <option value="in_progress" ${job.status==='in_progress'?'selected':''}>In Progress</option>
            <option value="complete" ${job.status==='complete'?'selected':''}>Complete</option>
            <option value="on_hold" ${job.status==='on_hold'?'selected':''}>On Hold</option>
          </select>
        </form>
      </div>
    </div>

    <!-- Spec summary -->
    ${job.template_name ? `
    <div class="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 text-sm">
      <span class="font-semibold text-blue-800">Spec: ${job.template_name}</span>
      <span class="text-blue-600 ml-4">Carcass: ${job.carcass_material||'—'}</span>
      <span class="text-blue-600 ml-4">Door: ${job.door_material||'—'}</span>
      <span class="text-blue-600 ml-4">Runners: ${job.runner_brand||'—'} ${job.runner_length||'—'}mm</span>
    </div>` : `
    <div class="alert alert-warning mb-4 text-sm py-2">No spec template selected — <a href="/jobs/${job.id}/edit" class="link">select one now</a> before generating.</div>`}

    <!-- Unit schedule -->
    <div class="bg-white rounded-xl shadow border border-gray-100 overflow-hidden mb-4">
      <div class="p-4 border-b border-gray-100 flex items-center justify-between">
        <h2 class="font-semibold text-gray-700">Unit Schedule <span class="text-gray-400 font-normal text-sm">(${units.length} units)</span></h2>
        <button class="btn btn-sm btn-primary no-print" onclick="showAddUnit()">+ Add Unit</button>
      </div>
      ${units.length === 0 ? `
        <div class="p-8 text-center text-gray-400">
          <div class="text-4xl mb-2">📐</div>
          <div class="mb-3">No units added yet.</div>
          <a href="/jobs/${job.id}/upload-plans" class="btn btn-accent btn-sm">📄 Upload Plans (AI) — let Claude read your PDF</a>
          <div class="text-xs mt-2">or add units manually with the button above</div>
        </div>` : `
      <div class="overflow-x-auto">
        <table class="table table-xs">
          <thead class="bg-gray-50">
            <tr>
              <th class="text-center">No.</th><th>Type</th>
              <th class="text-right">W</th><th class="text-right">H</th><th class="text-right">D</th>
              <th class="text-center">Doors/Fronts/Boxes</th><th>Flags</th><th>Notes</th><th class="no-print">Actions</th>
            </tr>
          </thead>
          <tbody>${unitRows}</tbody>
        </table>
      </div>`}
    </div>

    <!-- Actions -->
    <div class="flex gap-3 flex-wrap no-print">
      <a href="/jobs/${job.id}/upload-plans" class="btn btn-accent">📄 Upload Plans (AI)</a>
      ${units.length > 0 ? `
        <a href="/jobs/${job.id}/generate" class="btn btn-success">⚙ Generate Cutting List</a>
        <a href="/jobs/${job.id}/export/csv" class="btn btn-outline">📊 Export CSV</a>
        <a href="/jobs/${job.id}/cutting-list" class="btn btn-outline btn-info">📋 View AI Cutting List</a>
        <a href="/jobs/${job.id}/report" target="_blank" class="btn btn-outline">🖨 Print Report</a>
      ` : ''}
    </div>

    <!-- Add/Edit Unit Modal -->
    <div id="unitModal" class="modal">
      <div class="modal-box w-11/12 max-w-3xl">
        <h3 class="font-bold text-lg mb-4" id="modalTitle">Add Unit</h3>
        <form method="POST" id="unitForm" action="/jobs/${job.id}/units">
          <input type="hidden" name="id" id="unitId">
          <div class="grid grid-cols-3 gap-4">
            <div class="form-control">
              <label class="label"><span class="label-text font-medium">Plan Number *</span></label>
              <input name="plan_number" id="f_plan_number" class="input input-bordered input-sm" required placeholder="e.g. 1, 2, B7">
            </div>
            <div class="col-span-2 form-control">
              <label class="label"><span class="label-text font-medium">Unit Type *</span></label>
              <select name="unit_type" id="f_unit_type" class="select select-bordered select-sm" onchange="updateDefaults()">
                ${typeOpts}
              </select>
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text font-medium">Width (mm) *</span></label>
              <input name="width_mm" id="f_width_mm" class="input input-bordered input-sm" type="number" min="1" placeholder="e.g. 600">
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text font-medium">Height (mm)</span></label>
              <input name="height_mm" id="f_height_mm" class="input input-bordered input-sm" type="number" min="1" placeholder="e.g. 780">
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text font-medium">Depth (mm)</span></label>
              <input name="depth_mm" id="f_depth_mm" class="input input-bordered input-sm" type="number" min="1" placeholder="e.g. 565">
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text font-medium">No. of Doors</span></label>
              <input name="num_doors" id="f_num_doors" class="input input-bordered input-sm" type="number" min="0" value="0">
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text font-medium">Drawer Fronts</span></label>
              <input name="num_drawer_fronts" id="f_num_drawer_fronts" class="input input-bordered input-sm" type="number" min="0" value="0">
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text font-medium">Drawer Boxes</span></label>
              <input name="num_drawers" id="f_num_drawers" class="input input-bordered input-sm" type="number" min="0" value="0">
            </div>
            <div class="form-control">
              <label class="label"><span class="label-text font-medium">Shelves (-1=default)</span></label>
              <input name="num_shelves" id="f_num_shelves" class="input input-bordered input-sm" type="number" value="-1">
            </div>
            <div class="col-span-2 form-control">
              <label class="label"><span class="label-text font-medium">Appliance Type</span></label>
              <input name="appliance_type" id="f_appliance_type" class="input input-bordered input-sm" placeholder="e.g. Oven, Hob, Dishwasher">
            </div>
            <div class="col-span-3 flex gap-6 flex-wrap">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="has_visible_left" id="f_has_visible_left" class="checkbox checkbox-sm">
                <span class="label-text">Visible Left Side</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="has_visible_right" id="f_has_visible_right" class="checkbox checkbox-sm">
                <span class="label-text">Visible Right Side</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="is_island" id="f_is_island" class="checkbox checkbox-sm">
                <span class="label-text">Island Unit</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="has_island_back" id="f_has_island_back" class="checkbox checkbox-sm">
                <span class="label-text">Island Back Face</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="appliance_by_client" id="f_appliance_by_client" class="checkbox checkbox-sm">
                <span class="label-text">Appliance by Client</span>
              </label>
            </div>
            <div class="col-span-3 form-control">
              <label class="label"><span class="label-text font-medium">Notes</span></label>
              <input name="notes" id="f_notes" class="input input-bordered input-sm" placeholder="Any special notes for this unit">
            </div>
          </div>
          <div class="modal-action">
            <button type="submit" class="btn btn-primary">Save Unit</button>
            <button type="button" class="btn btn-ghost" onclick="closeModal()">Cancel</button>
          </div>
        </form>
      </div>
      <div class="modal-backdrop" onclick="closeModal()"></div>
    </div>`,

  `<script>
    const UNITS_DATA = ${JSON.stringify(units)};
    const TYPE_DEFAULTS = {
      base:{height_mm:780,depth_mm:565,num_doors:1},
      drawer:{height_mm:780,depth_mm:565,num_drawer_fronts:3,num_drawers:3},
      sink:{height_mm:780,depth_mm:565,num_doors:1},
      wall:{height_mm:720,depth_mm:320,num_doors:1},
      tall:{height_mm:2100,depth_mm:565,num_doors:1},
      pantry:{height_mm:2100,depth_mm:565,num_doors:2},
      oven:{height_mm:2100,depth_mm:565,num_doors:2},
      island:{height_mm:780,depth_mm:565,num_doors:1},
      open_shelf:{height_mm:780,depth_mm:565},
    };
    function showAddUnit(){
      document.getElementById('modalTitle').textContent='Add Unit';
      document.getElementById('unitForm').action='/jobs/${job.id}/units';
      document.getElementById('unitId').value='';
      ['plan_number','width_mm','height_mm','depth_mm','appliance_type','notes'].forEach(f=>document.getElementById('f_'+f).value='');
      ['num_doors','num_drawer_fronts','num_drawers'].forEach(f=>document.getElementById('f_'+f).value='0');
      document.getElementById('f_num_shelves').value='-1';
      document.getElementById('f_unit_type').value='base';
      ['has_visible_left','has_visible_right','is_island','has_island_back','appliance_by_client'].forEach(f=>document.getElementById('f_'+f).checked=false);
      updateDefaults();
      document.getElementById('unitModal').classList.add('modal-open');
    }
    function editUnit(id){
      const u=UNITS_DATA.find(x=>x.id===id);
      if(!u)return;
      document.getElementById('modalTitle').textContent='Edit Unit '+u.plan_number;
      document.getElementById('unitForm').action='/jobs/${job.id}/units/'+id;
      document.getElementById('unitId').value=u.id;
      ['plan_number','unit_type','width_mm','height_mm','depth_mm','num_doors','num_drawer_fronts','num_drawers','num_shelves','appliance_type','notes'].forEach(f=>{ const el=document.getElementById('f_'+f); if(el)el.value=u[f]??''; });
      ['has_visible_left','has_visible_right','is_island','has_island_back','appliance_by_client'].forEach(f=>{ const el=document.getElementById('f_'+f); if(el)el.checked=!!u[f]; });
      document.getElementById('unitModal').classList.add('modal-open');
    }
    function closeModal(){ document.getElementById('unitModal').classList.remove('modal-open'); }
    function updateDefaults(){
      const t=document.getElementById('f_unit_type').value;
      const d=TYPE_DEFAULTS[t]||{};
      if(!document.getElementById('f_height_mm').value) document.getElementById('f_height_mm').value=d.height_mm||'';
      if(!document.getElementById('f_depth_mm').value) document.getElementById('f_depth_mm').value=d.depth_mm||'';
    }
  </script>`);
}

// ── GENERATE RESULTS ──────────────────────────────────────────────────────────
function resultsPage(job, units, parts, hardware, boardEst, validation) {
  const carcass = parts.filter(p=>p.material_category==='carcass');
  const doors = parts.filter(p=>p.material_category==='door' && p.part_type==='door');
  const drawerFronts = parts.filter(p=>p.material_category==='door' && p.part_type==='drawer_front');
  const panels = parts.filter(p=>p.material_category==='visible_panel');
  const masonite = parts.filter(p=>p.material_category==='masonite');
  const drawerBoxes = parts.filter(p=>p.material_category==='drawer_box');
  const plinths = parts.filter(p=>p.material_category==='plinth');

  const partTable = (list, cats, showGrain=true) => {
    if (!list.length) return `<div class="text-gray-400 text-sm py-4 text-center">No parts in this category</div>`;
    const rows = list.map((p,i) => `<tr class="${i%2===0?'':'bg-gray-50'}">
      <td class="font-bold text-blue-800">${p.plan_number}</td>
      <td>${p.part_name}</td>
      <td class="text-xs">${p.material}</td>
      <td class="text-right font-mono">${p.height_mm}</td>
      <td class="text-right font-mono">${p.width_mm}</td>
      <td class="text-center">${p.quantity}</td>
      <td class="text-xs font-mono">${p.edging_code||'—'}</td>
      ${showGrain?`<td class="text-xs text-gray-500">${p.grain_direction||'—'}</td>`:''}
      <td class="text-xs text-gray-500 max-w-xs">${p.notes||p.is_split?'<span class="badge badge-warning badge-xs">SPLIT</span> '+p.notes:p.notes||''}</td>
    </tr>`).join('');
    return `<div class="overflow-x-auto"><table class="table table-xs">
      <thead class="bg-gray-100"><tr>
        <th>No.</th><th>Part</th><th>Material</th><th class="text-right">H(mm)</th><th class="text-right">W(mm)</th><th class="text-center">Qty</th><th>Edging</th>
        ${showGrain?'<th>Grain</th>':''}
        <th>Notes</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  };

  const hwRows = Object.entries(hardware).filter(([k,v])=>v>0).map(([k,v])=>`
    <tr>
      <td class="font-medium">${k.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}</td>
      <td class="text-right font-mono font-bold">${typeof v==='number'&&k.includes('mm')?v+'mm':v}</td>
    </tr>`).join('');

  const boardRows = boardEst.map(b=>`
    <tr>
      <td class="font-medium">${b.material}</td>
      <td class="text-right font-mono">${b.count}</td>
      <td class="text-right font-mono">${b.net_m2} m²</td>
      <td class="text-right font-mono">${b.gross_m2} m²</td>
      <td class="text-right font-bold text-blue-800">${b.boards}</td>
    </tr>`).join('');

  // Coverage checklist
  const covered = new Set(parts.map(p=>p.plan_number));
  const planNumbers = [...new Set(units.map(u=>u.plan_number))].sort((a,b)=>a-b||a.localeCompare(b));
  const coverageRows = planNumbers.map(n=>`<tr>
    <td class="font-bold text-center">${n}</td>
    <td>${units.find(u=>u.plan_number===n)?.unit_type?.replace('_',' ')||'—'}</td>
    <td>${covered.has(n)?'<span class="badge badge-success badge-sm">Covered</span>':'<span class="badge badge-error badge-sm">Missing parts</span>'}</td>
  </tr>`).join('');

  return layout(`Results — ${job.project_name}`, `
    <div class="flex items-center justify-between mb-4 flex-wrap gap-3">
      <div>
        <h1 class="text-xl font-bold text-gray-800">Production Pack — ${job.project_name}</h1>
        <div class="text-sm text-gray-500">${job.order_number||''} | ${job.client_name||''} | ${job.job_date||''}</div>
      </div>
      <div class="flex gap-2 no-print">
        <a href="/jobs/${job.id}" class="btn btn-sm btn-ghost">← Back</a>
        <a href="/jobs/${job.id}/export/csv" class="btn btn-sm btn-outline">📊 CSV</a>
        <button onclick="window.print()" class="btn btn-sm btn-outline">🖨 Print</button>
      </div>
    </div>

    ${validation.errors.length||validation.warnings.length?`
    <div class="${validation.errors.length?'alert-error':'alert-warning'} alert mb-4 text-sm">
      ${validation.errors.map(e=>`<div>❌ ${e}</div>`).join('')}
      ${validation.warnings.map(w=>`<div>⚠️ ${w}</div>`).join('')}
    </div>`:'<div class="alert alert-success mb-4 text-sm py-2">✅ All validation checks passed</div>'}

    <!-- Spec box -->
    <div class="grid grid-cols-2 gap-3 mb-4 text-sm">
      <div class="bg-blue-50 rounded-lg p-3 border border-blue-200">
        <div class="font-semibold text-blue-800 mb-1">Carcass</div>
        <div>${job.carcass_material||'—'}</div>
        <div>Base H: ${job.base_carcass_height||780}mm | Base D: ${job.base_depth||565}mm | Wall D: ${job.wall_depth||320}mm</div>
        <div>Edging: ${job.carcass_edging||'1L1mm 2S0.4mm'}</div>
      </div>
      <div class="bg-green-50 rounded-lg p-3 border border-green-200">
        <div class="font-semibold text-green-800 mb-1">Doors / Panels</div>
        <div>${job.door_material||'—'}</div>
        <div>Plinth: ${job.plinth_material||'—'} × ${job.plinth_height||100}mm H</div>
        <div>Edging: ${job.door_edging||'EAR1mm'} | Runners: ${job.runner_brand||'—'} ${job.runner_length||500}mm</div>
      </div>
    </div>

    <!-- Tabs -->
    <div class="tabs tabs-boxed mb-4 no-print bg-white border border-gray-200 rounded-xl p-1">
      <a class="tab tab-active" onclick="showTab('carcass',this)">Carcass (${carcass.length})</a>
      <a class="tab" onclick="showTab('doors',this)">Doors/Fronts (${doors.length+drawerFronts.length+panels.length})</a>
      <a class="tab" onclick="showTab('masonite',this)">Masonite Backs (${masonite.length})</a>
      <a class="tab" onclick="showTab('drawer_boxes',this)">Drawer Boxes (${drawerBoxes.length})</a>
      <a class="tab" onclick="showTab('plinths',this)">Plinths (${plinths.length})</a>
      <a class="tab" onclick="showTab('hardware',this)">Hardware</a>
      <a class="tab" onclick="showTab('boards',this)">Board Est.</a>
      <a class="tab" onclick="showTab('coverage',this)">Coverage</a>
    </div>

    <div id="tab-carcass" class="tab-content bg-white rounded-xl shadow border border-gray-100 p-4">
      <h2 class="font-bold text-gray-700 mb-3">🔵 Carcass Cutting List — ${job.carcass_material||'White Melamine'}</h2>
      ${partTable(carcass,'carcass')}
    </div>
    <div id="tab-doors" class="tab-content hidden bg-white rounded-xl shadow border border-gray-100 p-4">
      <h2 class="font-bold text-gray-700 mb-3">🟢 Door, Drawer Front & Visible Panel List — ${job.door_material||'Harvard Cherry'}</h2>
      ${doors.length?`<h3 class="font-semibold text-sm text-gray-600 mt-2 mb-1">Doors</h3>${partTable(doors,'door')}`:''} 
      ${drawerFronts.length?`<h3 class="font-semibold text-sm text-gray-600 mt-4 mb-1">Drawer Fronts</h3>${partTable(drawerFronts,'door')}`:''} 
      ${panels.length?`<h3 class="font-semibold text-sm text-gray-600 mt-4 mb-1">Visible Panels</h3>${partTable(panels,'visible_panel')}`:partTable([],'visible_panel')}
    </div>
    <div id="tab-masonite" class="tab-content hidden bg-white rounded-xl shadow border border-gray-100 p-4">
      <h2 class="font-bold text-gray-700 mb-3">🟡 Masonite Back List — 3mm Masonite</h2>
      ${partTable(masonite,'masonite',false)}
    </div>
    <div id="tab-drawer_boxes" class="tab-content hidden bg-white rounded-xl shadow border border-gray-100 p-4">
      <h2 class="font-bold text-gray-700 mb-3">🟣 Drawer Box List — ${job.runner_brand||'Grass Nova Pro'} ${job.runner_length||500}mm</h2>
      ${partTable(drawerBoxes,'drawer_box',false)}
    </div>
    <div id="tab-plinths" class="tab-content hidden bg-white rounded-xl shadow border border-gray-100 p-4">
      <h2 class="font-bold text-gray-700 mb-3">🔴 Plinth List — ${job.plinth_material||'Harvard Cherry'} ${job.plinth_height||100}mm</h2>
      ${partTable(plinths,'plinth',true)}
    </div>
    <div id="tab-hardware" class="tab-content hidden bg-white rounded-xl shadow border border-gray-100 p-4">
      <h2 class="font-bold text-gray-700 mb-3">⚙️ Hardware List</h2>
      <table class="table table-sm max-w-sm">
        <thead><tr><th>Item</th><th class="text-right">Quantity</th></tr></thead>
        <tbody>${hwRows}</tbody>
      </table>
      <p class="text-xs text-gray-400 mt-3">Note: Runner quantities are pairs. Hinge counts use 2 per door (3 per door over 900mm).</p>
    </div>
    <div id="tab-boards" class="tab-content hidden bg-white rounded-xl shadow border border-gray-100 p-4">
      <h2 class="font-bold text-gray-700 mb-3">📦 Board Estimate — ${job.board_length||2700}mm × ${job.board_width||1830}mm sheets, ${Math.round((job.waste_factor||0.15)*100)}% waste</h2>
      <table class="table table-sm max-w-lg">
        <thead><tr><th>Material</th><th class="text-right">Parts</th><th class="text-right">Net Area</th><th class="text-right">+Waste</th><th class="text-right">Boards</th></tr></thead>
        <tbody>${boardRows}</tbody>
      </table>
    </div>
    <div id="tab-coverage" class="tab-content hidden bg-white rounded-xl shadow border border-gray-100 p-4">
      <h2 class="font-bold text-gray-700 mb-3">✅ Plan Number Coverage Checklist</h2>
      <table class="table table-sm max-w-sm">
        <thead><tr><th class="text-center">No.</th><th>Unit Type</th><th>Status</th></tr></thead>
        <tbody>${coverageRows}</tbody>
      </table>
    </div>`,
  `<script>
    function showTab(name,el){
      document.querySelectorAll('.tab-content').forEach(t=>t.classList.add('hidden'));
      document.querySelectorAll('.tab').forEach(t=>t.classList.remove('tab-active'));
      document.getElementById('tab-'+name).classList.remove('hidden');
      el.classList.add('tab-active');
    }
  </script>`);
}

// ── UPLOAD PLANS FORM ─────────────────────────────────────────────────────────

function uploadPlansForm(job, errorMsg) {
  const err = errorMsg ? `<div class="alert alert-error mb-4"><svg xmlns="http://www.w3.org/2000/svg" class="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg><span>${errorMsg}</span></div>` : '';

  return layout(`Upload Plans — ${job.project_name}`, `
    <div class="max-w-2xl mx-auto">
      <div class="flex items-center gap-3 mb-6">
        <a href="/jobs/${job.id}" class="btn btn-ghost btn-sm">← Back to Job</a>
        <h1 class="text-xl font-bold text-gray-800">📄 Upload Plans — ${job.project_name}</h1>
      </div>
      ${err}
      <div class="bg-white rounded-xl shadow border border-gray-100 p-6">
        <div class="mb-6">
          <h2 class="font-semibold text-gray-700 mb-2">How it works</h2>
          <ol class="text-sm text-gray-600 space-y-2 list-decimal list-inside">
            <li>Upload your kitchen elevation/plan PDF (the one with numbered labels and dimensions)</li>
            <li>Claude AI reads every page, identifies each numbered item and cabinet unit</li>
            <li>The cutting engine calculates all cut sizes applying Synergy's manufacturing rules</li>
            <li>You get a complete cutting list: Section A (carcass), B (doors/panels), C (drawers), D (hardware)</li>
          </ol>
          <div class="alert alert-info mt-4 text-sm py-2">
            <span>ℹ️ The plan numbers on your drawings will correspond to plan numbers in Section B of the cutting list.</span>
          </div>
        </div>
        <form method="POST" action="/jobs/${job.id}/upload-plans" enctype="multipart/form-data">
          <div class="form-control mb-4">
            <label class="label">
              <span class="label-text font-semibold">Select Plans PDF</span>
              <span class="label-text-alt text-gray-400">Max 25MB</span>
            </label>
            <input type="file" name="plans_pdf" accept=".pdf,application/pdf" required
              class="file-input file-input-bordered file-input-primary w-full">
          </div>
          <div class="alert alert-warning text-sm py-2 mb-4">
            <span>⚠️ This uses the Anthropic API (ANTHROPIC_API_KEY must be set in Render environment variables). Processing takes ~30–60 seconds.</span>
          </div>
          <div class="flex gap-3">
            <button type="submit" class="btn btn-primary">
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
              Read Plans with AI
            </button>
            <a href="/jobs/${job.id}" class="btn btn-ghost">Cancel</a>
          </div>
        </form>
      </div>
    </div>`);
}

// ── CUTTING LIST VIEW (Synergy format) ────────────────────────────────────────

function cuttingListView(job, planData, sectionA, sectionB, sectionC, sectionD, planNums) {
  const today = new Date().toLocaleDateString('en-ZA', { day:'2-digit', month:'long', year:'numeric' }).toUpperCase();
  const title  = `${(planData.project_name || job.project_name || '').toUpperCase()} - CUTTING LIST`;
  const orderNo = planData.order_number || job.order_number || '';
  const mats   = planData.materials || {};

  // ── TABLE BUILDERS ──
  const th = (...cols) => `<tr>${cols.map(c=>`<th>${c}</th>`).join('')}</tr>`;
  const td = (...vals) => `<tr>${vals.map(v=>`<td>${v ?? ''}</td>`).join('')}</tr>`;

  // Section A — grouped by area_label, white melamine (separate masonite)
  const melamine = sectionA.filter(r => r.material_type !== 'masonite');
  const masonite = sectionA.filter(r => r.material_type === 'masonite');

  const secARows = melamine.map(r => td(
    `<span class="area-label">${r.area_label}</span>`, r.part, r.h, r.w, r.qty, r.edging, r.notes
  )).join('') + (masonite.length ? masonite.map(r => td(
    `<span class="area-label masonite">${r.area_label}</span>`, r.part, r.h, r.w, r.qty, r.edging, r.notes
  )).join('') : '');

  // Section B — plan numbered items
  const secBRows = sectionB.map(r => td(
    `<strong>${r.plan_number}</strong>`, r.description, r.h, r.w, r.qty, r.edging, r.notes
  )).join('');

  // Section C — drawer boxes
  const secCRows = sectionC.map(r => td(
    r.area, r.part, r.h, r.w, r.qty, r.edging, r.notes
  )).join('');

  // Section D — hardware
  const secDRows = sectionD.map(r => td(r.item, r.qty, r.notes)).join('');

  // Plan number checklist
  const checklistBadges = (planNums || []).map(n =>
    `<span class="badge badge-outline badge-sm">${n}</span>`
  ).join(' ');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} — KitchenFlow AI</title>
<link href="https://cdn.jsdelivr.net/npm/daisyui@4.6.0/dist/full.min.css" rel="stylesheet">
<script src="https://cdn.tailwindcss.com"></script>
<style>
  *{box-sizing:border-box}
  body{font-family:Arial,sans-serif;font-size:11px;color:#1a1a1a;background:#f8f8f8}
  .page{max-width:1100px;margin:0 auto;padding:16px}
  .brand{font-size:24px;font-weight:900;letter-spacing:-1px;color:#1a1a1a}
  .brand span{color:#f97316}
  .doc-title{font-size:13px;color:#555;margin-top:2px;letter-spacing:1px}
  .section-header{font-size:13px;font-weight:700;background:#1a1a1a;color:#fff;padding:6px 10px;margin:18px 0 6px}
  .prod-notes{background:#fff;border:1px solid #e5e7eb;border-radius:6px;padding:12px 16px;margin:12px 0;font-size:10.5px;line-height:1.7}
  .prod-notes ul{list-style:none;padding:0;margin:0}
  .prod-notes li::before{content:"- "}
  table{width:100%;border-collapse:collapse;background:#fff;font-size:10.5px}
  th{background:#1a1a1a;color:#fff;padding:5px 8px;text-align:left;font-weight:600;font-size:10px;text-transform:uppercase;letter-spacing:.5px}
  td{padding:4px 8px;border-bottom:1px solid #e5e7eb;vertical-align:top}
  tr:nth-child(even) td{background:#f9fafb}
  td:nth-child(3),td:nth-child(4),td:nth-child(5){text-align:right;font-family:monospace;font-weight:600}
  .area-label{font-size:9px;color:#6b7280;white-space:nowrap}
  .area-label.masonite{color:#d97706}
  .hw-table td:nth-child(2){text-align:right;font-weight:700}
  .checklist{display:flex;flex-wrap:wrap;gap:4px;padding:8px 0}
  .check-badge{background:#1a1a1a;color:#fff;border-radius:4px;padding:2px 6px;font-size:9px;font-weight:700}
  .toolbar{display:flex;gap:8px;align-items:center;margin-bottom:16px}
  .btn-print{background:#1a1a1a;color:#fff;border:none;padding:8px 20px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600}
  .btn-back{background:#fff;color:#1a1a1a;border:1px solid #ccc;padding:8px 16px;border-radius:6px;cursor:pointer;font-size:12px;text-decoration:none;display:inline-block}
  .btn-upload{background:#2563eb;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600;text-decoration:none;display:inline-block}
  .page-footer{text-align:right;font-size:9px;color:#9ca3af;margin-top:8px;padding-top:4px;border-top:1px solid #e5e7eb}
  @media print{
    .toolbar{display:none!important}
    body{background:#fff}
    .section-header{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    th{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    @page{size:A4 landscape;margin:12mm}
  }
</style>
</head>
<body>
<div class="page">

  <!-- TOOLBAR -->
  <div class="toolbar">
    <a href="/jobs/${job.id}" class="btn-back">← Back to Job</a>
    <a href="/jobs/${job.id}/upload-plans" class="btn-upload">⬆ Re-upload Plans</a>
    <button class="btn-print" onclick="window.print()">🖨 Print / Save PDF</button>
  </div>

  <!-- HEADER -->
  <div style="text-align:center;margin-bottom:16px">
    <div class="brand">synergy <span>cabinets</span></div>
    <div class="doc-title">${title} | ${orderNo} | ${today}</div>
  </div>

  <!-- PRODUCTION NOTES -->
  <div class="prod-notes">
    <strong>Production Notes</strong>
    <ul>
      <li>Board size: 2700 × 1830. Grain direction runs along the 2700 length. All ${mats.doors_panels || 'door/panel'} items must be cut with vertical grain on height unless stated otherwise.</li>
      <li>Carcass material: ${mats.carcass || '16mm White Melamine'}. Backs: ${mats.backing || '3mm Masonite'}. Door, drawer front, exposed side panel and plinth material: ${mats.doors_panels || '16mm Harvard Cherry'}.</li>
      <li>Carcass edging code: 1L 1mm 2S 0.4mm. One front long edge with 1mm edging and two short edges with 0.4mm edging. Use 0.4mm on back long edge where exposed.</li>
      <li>${mats.doors_panels || 'Harvard Cherry'} doors, drawer fronts, visible panels and plinths: EAR 1mm.</li>
      <li>Front sizing rule: deduct 2mm from outside width and 2mm from outside height. Drawer stack gaps between fronts: 2mm.</li>
      <li>Any visible side panel longer than 2700mm is split and marked SPLIT PANEL. Recommended split: lower 2100mm plus upper make-up panel.</li>
    </ul>
  </div>

  <!-- SECTION A -->
  <div class="section-header">SECTION A — ${(mats.carcass || 'WHITE MELAMINE').toUpperCase()} CARCASS PARTS</div>
  <table>
    <thead>${th('Area / Unit', 'Part', 'Height', 'Width', 'Qty', 'Edging', 'Notes')}</thead>
    <tbody>${secARows}</tbody>
  </table>

  <!-- SECTION B -->
  <div class="section-header">SECTION B — ${(mats.doors_panels || 'HARVARD CHERRY').toUpperCase()} DOORS, DRAWER FRONTS, SIDE PANELS AND PLINTHS</div>
  <p style="font-size:10px;color:#555;margin:4px 0 6px">All items 16mm ${mats.doors_panels || 'Harvard Cherry'}. Edging: EAR 1mm. Grain runs with the height shown.</p>
  <table>
    <thead>${th('Plan No.', 'Description', 'Height', 'Width', 'Qty', 'Edging', 'Notes')}</thead>
    <tbody>${secBRows || '<tr><td colspan="7" style="color:#9ca3af;text-align:center">No door/panel items extracted</td></tr>'}</tbody>
  </table>

  <!-- SECTION C -->
  <div class="section-header">SECTION C — DRAWER BOX / RUNNER SCHEDULE</div>
  <table>
    <thead>${th('Area', 'Part', 'Height', 'Width', 'Qty', 'Edging', 'Notes')}</thead>
    <tbody>${secCRows || '<tr><td colspan="7" style="color:#9ca3af;text-align:center">No drawer units detected</td></tr>'}</tbody>
  </table>

  <!-- SECTION D -->
  <div class="section-header">SECTION D — HARDWARE LIST</div>
  <table class="hw-table" style="max-width:700px">
    <thead>${th('Item', 'Qty', 'Notes')}</thead>
    <tbody>${secDRows}</tbody>
  </table>

  <!-- PLAN NUMBER CHECKLIST -->
  <div class="section-header">PLAN NUMBER CHECKLIST</div>
  <div style="background:#fff;padding:10px;border:1px solid #e5e7eb;border-radius:4px">
    <div class="checklist">
      ${(planNums || []).map(n => `<span class="check-badge">${n}</span>`).join('')}
    </div>
    <p style="font-size:9px;color:#6b7280;margin:4px 0 0">
      Appliance openings, exact hinge drilling, sink/cooktop cut-outs and pull-out bin hardware drilling must be verified against site measurements and appliance templates before machining.
    </p>
  </div>

  <div class="page-footer">KitchenFlow AI — ${job.project_name} | Generated ${new Date().toLocaleString()}</div>
</div>
</body>
</html>`;
}

module.exports = { dashboard, jobForm, jobDetail, resultsPage, uploadPlansForm, cuttingListView, UNIT_TYPES };
