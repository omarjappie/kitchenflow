'use strict';
const { Pool } = require('pg');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

// ─── CONNECTION ───────────────────────────────────────────────────────────────
// On Railway: DATABASE_URL is set automatically when you add a PostgreSQL plugin.
// Locally: falls back to JSON file storage so the app still works without Postgres.

let pool = null;
let useJsonFallback = false;

function getPool() {
  if (pool) return pool;
  if (process.env.DATABASE_URL) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
    });
    return pool;
  }
  // No DATABASE_URL — use JSON fallback (local dev)
  useJsonFallback = true;
  return null;
}

// ─── JSON FALLBACK (local development without PostgreSQL) ─────────────────────
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const FILES = {
  jobs:      path.join(DATA_DIR, 'jobs.json'),
  units:     path.join(DATA_DIR, 'units.json'),
  parts:     path.join(DATA_DIR, 'parts.json'),
  templates: path.join(DATA_DIR, 'templates.json'),
};
function jread(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; } }
function jwrite(file, data) { fs.writeFileSync(file, JSON.stringify(data, null, 2)); }

// ─── SCHEMA INIT (PostgreSQL) ─────────────────────────────────────────────────
async function initSchema() {
  const p = getPool();
  if (!p) return seedJsonTemplates();

  await p.query(`
    CREATE TABLE IF NOT EXISTS spec_templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      carcass_material TEXT DEFAULT 'Picco White / White Melamine 16mm',
      door_material TEXT DEFAULT 'Melowood Harvard Cherry Fusion 16mm',
      backing_material TEXT DEFAULT '3mm Masonite',
      plinth_material TEXT DEFAULT 'Harvard Cherry 16mm',
      base_carcass_height INTEGER DEFAULT 780,
      base_depth INTEGER DEFAULT 565,
      wall_depth INTEGER DEFAULT 320,
      plinth_height INTEGER DEFAULT 100,
      board_length INTEGER DEFAULT 2700,
      board_width INTEGER DEFAULT 1830,
      handle_type TEXT DEFAULT 'handle',
      runner_brand TEXT DEFAULT 'Grass Nova Pro',
      runner_length INTEGER DEFAULT 500,
      runner_side_deduction INTEGER DEFAULT 20,
      carcass_edging TEXT DEFAULT '1L1mm 2S0.4mm',
      door_edging TEXT DEFAULT 'EAR1mm',
      base_shelves INTEGER DEFAULT 1,
      waste_factor REAL DEFAULT 0.15,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      project_name TEXT NOT NULL,
      order_number TEXT,
      client_name TEXT,
      job_date TEXT,
      designer TEXT,
      factory_notes TEXT,
      status TEXT DEFAULT 'draft',
      revision INTEGER DEFAULT 1,
      spec_template_id TEXT REFERENCES spec_templates(id),
      plan_data JSONB,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    -- Add plan_data column to existing jobs table if it doesn't exist yet
    ALTER TABLE jobs ADD COLUMN IF NOT EXISTS plan_data JSONB;

    CREATE TABLE IF NOT EXISTS units (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      plan_number TEXT NOT NULL,
      unit_type TEXT NOT NULL DEFAULT 'base',
      width_mm INTEGER,
      height_mm INTEGER,
      depth_mm INTEGER,
      num_doors INTEGER DEFAULT 0,
      num_drawer_fronts INTEGER DEFAULT 0,
      num_drawers INTEGER DEFAULT 0,
      num_shelves INTEGER DEFAULT -1,
      has_visible_left BOOLEAN DEFAULT FALSE,
      has_visible_right BOOLEAN DEFAULT FALSE,
      is_island BOOLEAN DEFAULT FALSE,
      has_island_back BOOLEAN DEFAULT FALSE,
      appliance_type TEXT,
      appliance_by_client BOOLEAN DEFAULT FALSE,
      notes TEXT,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS parts (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      unit_id TEXT NOT NULL REFERENCES units(id) ON DELETE CASCADE,
      plan_number TEXT,
      part_type TEXT,
      part_name TEXT,
      material TEXT,
      material_category TEXT,
      height_mm INTEGER,
      width_mm INTEGER,
      quantity INTEGER DEFAULT 1,
      edging_code TEXT,
      grain_direction TEXT DEFAULT 'none',
      is_split BOOLEAN DEFAULT FALSE,
      split_part INTEGER DEFAULT 0,
      full_height_mm INTEGER,
      notes TEXT
    );
  `);

  // Seed templates if empty
  const { rows } = await p.query('SELECT COUNT(*) as c FROM spec_templates');
  if (parseInt(rows[0].c) === 0) await seedPgTemplates(p);
}

// ─── TEMPLATE SEEDS ──────────────────────────────────────────────────────────
const DEFAULT_TEMPLATES = [
  { name:'Handles Kitchen',         handle_type:'handle' },
  { name:'Gola Kitchen',            handle_type:'gola' },
  { name:'Handleless / Push-to-Open', handle_type:'push_to_open' },
  { name:'Wall Units Only',         handle_type:'handle' },
  { name:'Bedroom Cupboard',        handle_type:'handle', base_carcass_height:2100, base_depth:600, wall_depth:400 },
];

async function seedPgTemplates(p) {
  for (const t of DEFAULT_TEMPLATES) {
    await p.query(
      `INSERT INTO spec_templates (id,name,handle_type,base_carcass_height,base_depth,wall_depth)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING`,
      [uuidv4(), t.name, t.handle_type, t.base_carcass_height||780, t.base_depth||565, t.wall_depth||320]
    );
  }
}

function seedJsonTemplates() {
  if (jread(FILES.templates).length > 0) return;
  const base = {
    carcass_material:'Picco White / White Melamine 16mm', door_material:'Melowood Harvard Cherry Fusion 16mm',
    backing_material:'3mm Masonite', plinth_material:'Harvard Cherry 16mm',
    base_carcass_height:780, base_depth:565, wall_depth:320, plinth_height:100,
    board_length:2700, board_width:1830, runner_brand:'Grass Nova Pro',
    runner_length:500, runner_side_deduction:20, carcass_edging:'1L1mm 2S0.4mm',
    door_edging:'EAR1mm', base_shelves:1, waste_factor:0.15,
  };
  jwrite(FILES.templates, DEFAULT_TEMPLATES.map(t => ({ id:uuidv4(), ...base, ...t })));
}

// ─── INIT ON STARTUP ─────────────────────────────────────────────────────────
let schemaReady = false;
async function ensureReady() {
  if (schemaReady) return;
  await initSchema();
  schemaReady = true;
}

// ─── UNIVERSAL QUERY HELPER ──────────────────────────────────────────────────
// Wraps pg or JSON so the rest of the code stays the same.
async function q(pgFn, jsonFn) {
  await ensureReady();
  if (useJsonFallback) return jsonFn();
  return pgFn(getPool());
}

// ─── TEMPLATES ────────────────────────────────────────────────────────────────
async function getTemplates() {
  return q(
    async p => (await p.query('SELECT * FROM spec_templates ORDER BY name')).rows,
    () => jread(FILES.templates).sort((a,b)=>a.name.localeCompare(b.name))
  );
}
async function getTemplate(id) {
  return q(
    async p => (await p.query('SELECT * FROM spec_templates WHERE id=$1',[id])).rows[0],
    () => jread(FILES.templates).find(t=>t.id===id)
  );
}

// ─── JOBS ─────────────────────────────────────────────────────────────────────
async function getAllJobs() {
  return q(
    async p => {
      const { rows } = await p.query(`
        SELECT j.*, st.name as template_name,
          (SELECT COUNT(*) FROM units WHERE job_id=j.id)::int as unit_count
        FROM jobs j LEFT JOIN spec_templates st ON j.spec_template_id=st.id
        ORDER BY j.created_at DESC
      `);
      return rows;
    },
    () => {
      const jobs = jread(FILES.jobs);
      const units = jread(FILES.units);
      const templates = jread(FILES.templates);
      return jobs.map(j=>({
        ...j,
        template_name: templates.find(t=>t.id===j.spec_template_id)?.name||'',
        unit_count: units.filter(u=>u.job_id===j.id).length,
      })).sort((a,b)=>(b.created_at||'').localeCompare(a.created_at||''));
    }
  );
}

async function getJob(id) {
  return q(
    async p => {
      const { rows } = await p.query(`
        SELECT j.*, st.*,
          st.name as template_name, j.id as id, j.status as status,
          j.project_name as project_name, j.created_at as created_at
        FROM jobs j LEFT JOIN spec_templates st ON j.spec_template_id=st.id
        WHERE j.id=$1
      `,[id]);
      return rows[0]||null;
    },
    () => {
      const job = jread(FILES.jobs).find(j=>j.id===id);
      if (!job) return null;
      const tpl = job.spec_template_id ? jread(FILES.templates).find(t=>t.id===job.spec_template_id) : {};
      return { ...(tpl||{}), ...job };
    }
  );
}

async function createJob(data) {
  const id = uuidv4();
  await q(
    async p => p.query(
      `INSERT INTO jobs (id,project_name,order_number,client_name,job_date,designer,factory_notes,spec_template_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id,data.project_name,data.order_number||null,data.client_name||null,
       data.job_date||new Date().toISOString().split('T')[0],
       data.designer||null,data.factory_notes||null,data.spec_template_id||null]
    ),
    () => {
      const jobs = jread(FILES.jobs);
      jobs.push({ id, ...data, status:'draft', revision:1, created_at:new Date().toISOString(), updated_at:new Date().toISOString() });
      jwrite(FILES.jobs, jobs);
    }
  );
  return id;
}

async function updateJob(id, data) {
  await q(
    async p => p.query(
      `UPDATE jobs SET project_name=$1,order_number=$2,client_name=$3,job_date=$4,
       designer=$5,factory_notes=$6,spec_template_id=$7,status=$8,updated_at=NOW()
       WHERE id=$9`,
      [data.project_name,data.order_number||null,data.client_name||null,data.job_date||null,
       data.designer||null,data.factory_notes||null,data.spec_template_id||null,
       data.status||'draft',id]
    ),
    () => {
      const jobs = jread(FILES.jobs);
      const idx = jobs.findIndex(j=>j.id===id);
      if (idx>=0) { jobs[idx]={ ...jobs[idx], ...data, id, updated_at:new Date().toISOString() }; jwrite(FILES.jobs,jobs); }
    }
  );
}

async function deleteJob(id) {
  await q(
    async p => p.query('DELETE FROM jobs WHERE id=$1',[id]),
    () => {
      jwrite(FILES.jobs, jread(FILES.jobs).filter(j=>j.id!==id));
      jwrite(FILES.units, jread(FILES.units).filter(u=>u.job_id!==id));
      jwrite(FILES.parts, jread(FILES.parts).filter(p=>p.job_id!==id));
    }
  );
}

// ─── UNITS ────────────────────────────────────────────────────────────────────
async function getUnits(jobId) {
  return q(
    async p => (await p.query(
      'SELECT * FROM units WHERE job_id=$1 ORDER BY sort_order, (CASE WHEN plan_number ~ \'^[0-9]+$\' THEN plan_number::int ELSE 9999 END), plan_number',
      [jobId]
    )).rows,
    () => jread(FILES.units).filter(u=>u.job_id===jobId)
        .sort((a,b)=>{ const an=parseInt(a.plan_number)||0,bn=parseInt(b.plan_number)||0; return an&&bn?an-bn:(a.plan_number||'').localeCompare(b.plan_number||''); })
  );
}

async function getUnit(id) {
  return q(
    async p => (await p.query('SELECT * FROM units WHERE id=$1',[id])).rows[0],
    () => jread(FILES.units).find(u=>u.id===id)
  );
}

async function upsertUnit(data) {
  const bool = v => v===true||v==='on'||v==='true'||v===1||v==='1';
  const intOrNull = v => v!==undefined&&v!==''&&v!==null ? parseInt(v) : null;

  if (data.id) {
    await q(
      async p => p.query(
        `UPDATE units SET plan_number=$1,unit_type=$2,width_mm=$3,height_mm=$4,depth_mm=$5,
         num_doors=$6,num_drawer_fronts=$7,num_drawers=$8,num_shelves=$9,
         has_visible_left=$10,has_visible_right=$11,is_island=$12,has_island_back=$13,
         appliance_type=$14,appliance_by_client=$15,notes=$16,sort_order=$17
         WHERE id=$18`,
        [data.plan_number,data.unit_type,intOrNull(data.width_mm),intOrNull(data.height_mm),intOrNull(data.depth_mm),
         intOrNull(data.num_doors)||0,intOrNull(data.num_drawer_fronts)||0,intOrNull(data.num_drawers)||0,intOrNull(data.num_shelves)??-1,
         bool(data.has_visible_left),bool(data.has_visible_right),bool(data.is_island),bool(data.has_island_back),
         data.appliance_type||null,bool(data.appliance_by_client),data.notes||null,intOrNull(data.sort_order)||0,data.id]
      ),
      () => {
        const units = jread(FILES.units);
        const idx = units.findIndex(u=>u.id===data.id);
        if (idx>=0) units[idx]={ ...units[idx], ...data };
        else units.push(data);
        jwrite(FILES.units, units);
      }
    );
    return data.id;
  } else {
    const id = uuidv4();
    await q(
      async p => p.query(
        `INSERT INTO units (id,job_id,plan_number,unit_type,width_mm,height_mm,depth_mm,
         num_doors,num_drawer_fronts,num_drawers,num_shelves,
         has_visible_left,has_visible_right,is_island,has_island_back,
         appliance_type,appliance_by_client,notes,sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        [id,data.job_id,data.plan_number,data.unit_type||'base',
         intOrNull(data.width_mm),intOrNull(data.height_mm),intOrNull(data.depth_mm),
         intOrNull(data.num_doors)||0,intOrNull(data.num_drawer_fronts)||0,intOrNull(data.num_drawers)||0,intOrNull(data.num_shelves)??-1,
         bool(data.has_visible_left),bool(data.has_visible_right),bool(data.is_island),bool(data.has_island_back),
         data.appliance_type||null,bool(data.appliance_by_client),data.notes||null,intOrNull(data.sort_order)||0]
      ),
      () => {
        const units = jread(FILES.units);
        units.push({ id, ...data });
        jwrite(FILES.units, units);
      }
    );
    return id;
  }
}

async function deleteUnit(id) {
  await q(
    async p => p.query('DELETE FROM units WHERE id=$1',[id]),
    () => jwrite(FILES.units, jread(FILES.units).filter(u=>u.id!==id))
  );
}

// ─── PARTS ───────────────────────────────────────────────────────────────────
async function saveParts(jobId, partsArray) {
  await q(
    async p => {
      await p.query('DELETE FROM parts WHERE job_id=$1',[jobId]);
      for (const part of partsArray) {
        await p.query(
          `INSERT INTO parts (id,job_id,unit_id,plan_number,part_type,part_name,material,material_category,
           height_mm,width_mm,quantity,edging_code,grain_direction,is_split,split_part,full_height_mm,notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
          [uuidv4(),jobId,part.unit_id,part.plan_number,part.part_type,part.part_name,
           part.material,part.material_category,part.height_mm,part.width_mm,
           part.quantity||1,part.edging_code,part.grain_direction||'none',
           !!part.is_split,part.split_part||0,part.full_height_mm||null,part.notes||null]
        );
      }
    },
    () => {
      const existing = jread(FILES.parts).filter(p=>p.job_id!==jobId);
      const newParts = partsArray.map(p=>({ id:uuidv4(), job_id:jobId, ...p }));
      jwrite(FILES.parts, [...existing, ...newParts]);
    }
  );
}

async function getParts(jobId) {
  return q(
    async p => (await p.query(
      `SELECT * FROM parts WHERE job_id=$1
       ORDER BY (CASE WHEN plan_number ~ '^[0-9]+$' THEN plan_number::int ELSE 9999 END),
                plan_number,
                CASE material_category WHEN 'carcass' THEN 0 WHEN 'door' THEN 1 WHEN 'visible_panel' THEN 2
                  WHEN 'masonite' THEN 3 WHEN 'drawer_box' THEN 4 WHEN 'plinth' THEN 5 ELSE 9 END`,
      [jobId]
    )).rows,
    () => jread(FILES.parts).filter(p=>p.job_id===jobId)
  );
}

// ─── PLAN DATA (AI-extracted from PDF) ───────────────────────────────────────
const PLAN_FILES = { plan: path.join(DATA_DIR, 'plan_data.json') };

async function savePlanData(jobId, planData) {
  await q(
    async p => p.query('UPDATE jobs SET plan_data=$1,updated_at=NOW() WHERE id=$2', [JSON.stringify(planData), jobId]),
    () => {
      const store = jread(PLAN_FILES.plan.replace('plan_data.json','') + '../data/plan_data.json').filter ? jread(path.join(DATA_DIR,'plan_data.json')) : [];
      const idx = store.findIndex(x => x.job_id === jobId);
      if (idx >= 0) store[idx].data = planData;
      else store.push({ job_id: jobId, data: planData });
      jwrite(path.join(DATA_DIR, 'plan_data.json'), store);
    }
  );
}

async function getPlanData(jobId) {
  return q(
    async p => {
      const { rows } = await p.query('SELECT plan_data FROM jobs WHERE id=$1', [jobId]);
      return rows[0]?.plan_data || null;
    },
    () => {
      const store = jread(path.join(DATA_DIR, 'plan_data.json'));
      return store.find(x => x.job_id === jobId)?.data || null;
    }
  );
}

module.exports = {
  getTemplates, getTemplate,
  getAllJobs, getJob, createJob, updateJob, deleteJob,
  getUnits, getUnit, upsertUnit, deleteUnit,
  saveParts, getParts,
  savePlanData, getPlanData,
};