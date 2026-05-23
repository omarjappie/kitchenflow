'use strict';

// ─── EDGING ENGINE ───────────────────────────────────────────────────────────
function edging(partType, materialCategory, spec) {
  if (materialCategory === 'door') return 'EAR 1mm';
  if (materialCategory === 'visible_panel') return 'EAR 1mm';
  if (materialCategory === 'plinth') return 'EAR 1mm';
  if (materialCategory === 'masonite') return 'RAW';
  // carcass melamine
  if (partType === 'side') return spec.carcass_edging || '1L1mm 2S0.4mm';
  if (partType === 'top' || partType === 'top_rail') return '1L1mm';
  if (partType === 'bottom') return '1L1mm 2S0.4mm';
  if (partType === 'shelf') return '1L1mm';
  if (partType === 'filler') return 'EAR 1mm';
  return 'RAW';
}

// ─── SPLIT PANEL CHECK ───────────────────────────────────────────────────────
function applySplit(parts, boardLength) {
  const result = [];
  for (const p of parts) {
    if (p.height_mm > boardLength) {
      const h1 = Math.ceil(p.height_mm / 2);
      const h2 = p.height_mm - h1;
      result.push({ ...p, height_mm: h1, is_split: true, split_part: 1, full_height_mm: p.height_mm,
        notes: (p.notes||'') + ` SPLIT PANEL — PART 1 of 2 — Full height: ${p.height_mm}mm` });
      result.push({ ...p, height_mm: h2, is_split: true, split_part: 2, full_height_mm: p.height_mm,
        notes: (p.notes||'') + ` SPLIT PANEL — PART 2 of 2 — Full height: ${p.height_mm}mm` });
    } else {
      result.push(p);
    }
  }
  return result;
}

// ─── BASE UNIT ───────────────────────────────────────────────────────────────
function calcBase(unit, spec) {
  const W = unit.width_mm, H = spec.base_carcass_height || 780, D = unit.depth_mm || spec.base_depth || 565;
  const T = 16, backRebate = 9, frontSetback = 20;
  const mat = spec.carcass_material || 'Picco White 16mm';
  const parts = [];
  const u = { unit_id: unit.id, plan_number: unit.plan_number, material: mat, material_category: 'carcass' };

  // Sides
  parts.push({ ...u, part_type:'side', part_name:'Left Side',  height_mm: H, width_mm: D-3, quantity:1, grain_direction:'height', edging_code: edging('side','carcass',spec) });
  parts.push({ ...u, part_type:'side', part_name:'Right Side', height_mm: H, width_mm: D-3, quantity:1, grain_direction:'height', edging_code: edging('side','carcass',spec) });
  // Top rail
  parts.push({ ...u, part_type:'top_rail', part_name:'Top Rail', height_mm: 100, width_mm: W-(2*T), quantity:1, grain_direction:'width', edging_code: edging('top_rail','carcass',spec) });
  // Bottom
  parts.push({ ...u, part_type:'bottom', part_name:'Bottom', height_mm: W-(2*T), width_mm: D-backRebate, quantity:1, grain_direction:'width', edging_code: edging('bottom','carcass',spec) });
  // Back (Masonite)
  const backH = H - 100 - T; // H minus top rail minus bottom
  parts.push({ ...u, part_type:'back', part_name:'Back', material: spec.backing_material||'3mm Masonite', material_category:'masonite',
    height_mm: backH, width_mm: W-(2*T), quantity:1, grain_direction:'none', edging_code:'RAW' });
  // Shelves
  const shelfCount = unit.num_shelves >= 0 ? unit.num_shelves : (spec.base_shelves||1);
  if (shelfCount > 0) {
    parts.push({ ...u, part_type:'shelf', part_name:'Shelf', height_mm: W-(2*T)-1, width_mm: D-backRebate-frontSetback, quantity: shelfCount, grain_direction:'width', edging_code: edging('shelf','carcass',spec) });
  }
  return parts;
}

// ─── WALL UNIT ───────────────────────────────────────────────────────────────
function calcWall(unit, spec) {
  const W = unit.width_mm, H = unit.height_mm || 720, D = unit.depth_mm || spec.wall_depth || 320;
  const T = 16, backRebate = 9, frontSetback = 20;
  const mat = spec.carcass_material || 'Picco White 16mm';
  const parts = [];
  const u = { unit_id: unit.id, plan_number: unit.plan_number, material: mat, material_category: 'carcass' };

  parts.push({ ...u, part_type:'side', part_name:'Left Side',  height_mm: H, width_mm: D-3, quantity:1, grain_direction:'height', edging_code: edging('side','carcass',spec) });
  parts.push({ ...u, part_type:'side', part_name:'Right Side', height_mm: H, width_mm: D-3, quantity:1, grain_direction:'height', edging_code: edging('side','carcass',spec) });
  parts.push({ ...u, part_type:'top',    part_name:'Top',    height_mm: W-(2*T), width_mm: D-backRebate, quantity:1, grain_direction:'width', edging_code: edging('top','carcass',spec) });
  parts.push({ ...u, part_type:'bottom', part_name:'Bottom', height_mm: W-(2*T), width_mm: D-backRebate, quantity:1, grain_direction:'width', edging_code: edging('bottom','carcass',spec) });
  parts.push({ ...u, part_type:'back', part_name:'Back', material: spec.backing_material||'3mm Masonite', material_category:'masonite',
    height_mm: H-(2*T), width_mm: W-(2*T), quantity:1, grain_direction:'none', edging_code:'RAW' });

  const shelfDefault = H > 600 ? 2 : 1;
  const shelfCount = unit.num_shelves >= 0 ? unit.num_shelves : (spec.wall_shelves_default || shelfDefault);
  if (shelfCount > 0) {
    parts.push({ ...u, part_type:'shelf', part_name:'Shelf', height_mm: W-(2*T)-1, width_mm: D-backRebate-frontSetback, quantity: shelfCount, grain_direction:'width', edging_code: edging('shelf','carcass',spec) });
  }
  return parts;
}

// ─── TALL UNIT ───────────────────────────────────────────────────────────────
function calcTall(unit, spec) {
  const W = unit.width_mm, H = unit.height_mm || 2100, D = unit.depth_mm || spec.base_depth || 565;
  const T = 16, backRebate = 9, frontSetback = 20;
  const mat = spec.carcass_material || 'Picco White 16mm';
  const parts = [];
  const u = { unit_id: unit.id, plan_number: unit.plan_number, material: mat, material_category: 'carcass' };

  parts.push({ ...u, part_type:'side', part_name:'Left Side',  height_mm: H, width_mm: D-3, quantity:1, grain_direction:'height', edging_code: edging('side','carcass',spec) });
  parts.push({ ...u, part_type:'side', part_name:'Right Side', height_mm: H, width_mm: D-3, quantity:1, grain_direction:'height', edging_code: edging('side','carcass',spec) });
  parts.push({ ...u, part_type:'top',    part_name:'Top',    height_mm: W-(2*T), width_mm: D-backRebate, quantity:1, grain_direction:'width', edging_code: edging('top','carcass',spec) });
  parts.push({ ...u, part_type:'bottom', part_name:'Bottom', height_mm: W-(2*T), width_mm: D-backRebate, quantity:1, grain_direction:'width', edging_code: edging('bottom','carcass',spec) });
  parts.push({ ...u, part_type:'back', part_name:'Back', material: spec.backing_material||'3mm Masonite', material_category:'masonite',
    height_mm: H-(2*T), width_mm: W-(2*T), quantity:1, grain_direction:'none', edging_code:'RAW' });

  const shelfCount = unit.num_shelves >= 0 ? unit.num_shelves : Math.max(2, Math.floor((H-200)/300));
  if (shelfCount > 0) {
    parts.push({ ...u, part_type:'shelf', part_name:'Adjustable Shelf', height_mm: W-(2*T)-1, width_mm: D-backRebate-frontSetback, quantity: shelfCount, grain_direction:'width', edging_code: edging('shelf','carcass',spec), notes:'Adjustable shelf' });
  }
  return parts;
}

// ─── DRAWER UNIT CARCASS ─────────────────────────────────────────────────────
function calcDrawerCarcass(unit, spec) {
  // Same as base but no shelf
  const parts = calcBase(unit, spec);
  return parts.filter(p => p.part_type !== 'shelf');
}

// ─── SINK BASE ───────────────────────────────────────────────────────────────
function calcSinkBase(unit, spec) {
  // Same as base but no top (open top for sink cutout)
  const parts = calcBase(unit, spec);
  return parts.filter(p => p.part_type !== 'top_rail' && p.part_type !== 'shelf');
}

// ─── OVEN HOUSING ────────────────────────────────────────────────────────────
function calcOvenHousing(unit, spec) {
  const parts = calcTall(unit, spec);
  // Fixed shelves for oven - at least 2 fixed dividers
  return parts;
}

// ─── DOORS ───────────────────────────────────────────────────────────────────
function calcDoors(unit, spec) {
  if (!unit.num_doors || unit.num_doors < 1) return [];
  const W = unit.width_mm, T = 16;
  const OW = W - (2*T); // opening width
  const H = unit.unit_type === 'wall' ? (unit.height_mm || 720) : (spec.base_carcass_height || 780);
  const OH = H - T - T; // opening height (top+bottom)
  const mat = spec.door_material || 'Harvard Cherry 16mm';
  const u = { unit_id: unit.id, plan_number: unit.plan_number, material: mat, material_category:'door', grain_direction:'height', edging_code:'EAR 1mm', part_type:'door' };

  if (unit.num_doors === 1) {
    return [{ ...u, part_name:'Door', height_mm: OH-2, width_mm: OW-2, quantity:1 }];
  } else if (unit.num_doors === 2) {
    return [{ ...u, part_name:'Door (pair)', height_mm: OH-2, width_mm: Math.floor(OW/2)-2, quantity:2 }];
  } else {
    // multiple doors - divide opening
    const doorW = Math.floor(OW / unit.num_doors) - 2;
    return [{ ...u, part_name:`Door (x${unit.num_doors})`, height_mm: OH-2, width_mm: doorW, quantity: unit.num_doors }];
  }
}

// ─── DRAWER FRONTS ───────────────────────────────────────────────────────────
function calcDrawerFronts(unit, spec) {
  if (!unit.num_drawer_fronts || unit.num_drawer_fronts < 1) return [];
  const W = unit.width_mm, T = 16, N = unit.num_drawer_fronts;
  const H = spec.base_carcass_height || 780;
  const DFW = W - (2*T) - 2; // opening width minus 2mm reveal
  const AFH = H - 4; // available front height (2mm top + 2mm bottom gap)
  const totalGaps = (N-1) * 2;
  const totalMat = AFH - totalGaps;
  const eachH = Math.floor(totalMat / N);
  const remainder = totalMat - (eachH * N);
  const mat = spec.door_material || 'Harvard Cherry 16mm';
  const u = { unit_id: unit.id, plan_number: unit.plan_number, material: mat, material_category:'door', grain_direction:'height', edging_code:'EAR 1mm', part_type:'drawer_front' };
  const parts = [];

  const labels = ['Top Drawer Front','Middle Drawer Front','Bottom Drawer Front'];
  for (let i = 0; i < N; i++) {
    const h = i === N-1 ? eachH + remainder : eachH;
    const label = i === 0 ? (N > 2 ? 'Top Drawer Front' : 'Top Drawer Front') :
                  i === N-1 ? 'Bottom / Pot Drawer Front' : 'Middle Drawer Front';
    parts.push({ ...u, part_name: label, height_mm: h, width_mm: DFW, quantity:1,
      notes: i === N-1 && remainder > 0 ? `+${remainder}mm balance` : '' });
  }
  return parts;
}

// ─── DRAWER BOXES (GRASS NOVA PRO) ───────────────────────────────────────────
function calcDrawerBoxes(unit, spec) {
  if (!unit.num_drawers || unit.num_drawers < 1) return [];
  const W = unit.width_mm, T = 16;
  const ICW = W - (2*T);
  const sideDed = spec.runner_side_deduction || 20;
  const runnerLen = spec.runner_length || 500;
  const DBW = ICW - sideDed;
  const DBD = runnerLen - 50; // rear clearance
  const matBottom = 'White Melamine 12mm';
  const matBack = 'White Melamine 12mm';
  const u = { unit_id: unit.id, plan_number: unit.plan_number, material_category:'drawer_box' };
  const parts = [];
  const N = unit.num_drawers;

  const backHeights = { 0: 86, 1: 186, 2: 286 }; // cutlery, standard, pot
  for (let i = 0; i < N; i++) {
    const drawerType = N === 1 ? 'Drawer' : i === 0 ? (N > 2 ? 'Top (Cutlery) Drawer' : 'Top Drawer') :
                       i === N-1 ? 'Bottom / Pot Drawer' : 'Middle Drawer';
    const backH = N === 1 ? 186 : i === 0 ? 86 : i === N-1 ? 286 : 186;
    parts.push({ ...u, part_type:'drawer_bottom', part_name:`${drawerType} — Bottom`,
      material: matBottom, height_mm: DBW, width_mm: DBD, quantity:1,
      notes:`${spec.runner_brand||'Grass Nova Pro'} ${runnerLen}mm runners`, edging_code:'RAW', grain_direction:'none' });
    parts.push({ ...u, part_type:'drawer_back', part_name:`${drawerType} — Back`,
      material: matBack, height_mm: DBW, width_mm: backH, quantity:1,
      notes:`Back height: ${backH}mm`, edging_code:'RAW', grain_direction:'none' });
  }
  // Runner entry in hardware (returned as a note rather than cut part)
  return parts;
}

// ─── PLINTH ───────────────────────────────────────────────────────────────────
function calcPlinth(unit, spec) {
  const W = unit.width_mm;
  const H = spec.plinth_height || 100;
  const mat = spec.plinth_material || 'Harvard Cherry 16mm';
  const u = { unit_id: unit.id, plan_number: unit.plan_number, material: mat, material_category:'plinth',
    part_type:'plinth', grain_direction:'width', edging_code:'EAR 1mm' };
  const parts = [{ ...u, part_name:'Plinth', height_mm: H, width_mm: W, quantity:1 }];
  if (unit.has_island_back) {
    parts.push({ ...u, part_name:'Plinth (Island Back)', height_mm: H, width_mm: W, quantity:1, notes:'Island back face' });
  }
  return parts;
}

// ─── VISIBLE PANELS ──────────────────────────────────────────────────────────
function calcVisiblePanels(unit, spec) {
  const mat = spec.door_material || 'Harvard Cherry 16mm';
  const H = unit.unit_type === 'wall' ? (unit.height_mm || 720) :
            unit.unit_type === 'tall' || unit.unit_type === 'pantry' ? (unit.height_mm || 2100) :
            spec.base_carcass_height || 780;
  const D = unit.depth_mm || (unit.unit_type === 'wall' ? spec.wall_depth : spec.base_depth) || 565;
  const u = { unit_id: unit.id, plan_number: unit.plan_number, material: mat, material_category:'visible_panel',
    part_type:'panel', grain_direction:'height', edging_code:'EAR 1mm' };
  const parts = [];
  if (unit.has_visible_left)  parts.push({ ...u, part_name:'Left End Panel',  height_mm: H, width_mm: D, quantity:1 });
  if (unit.has_visible_right) parts.push({ ...u, part_name:'Right End Panel', height_mm: H, width_mm: D, quantity:1 });
  return parts;
}

// ─── HARDWARE COUNT ───────────────────────────────────────────────────────────
function calcHardware(units, spec) {
  const hw = {
    hinges: 0, handles: 0, runners: 0, legs: 0, plinth_clips: 0,
    shelf_pins: 0, wall_brackets: 0, screws_packs: 0,
    gola_rail_mm: 0, gola_end_caps: 0
  };
  for (const u of units) {
    const isBase = ['base','drawer','sink'].includes(u.unit_type);
    const isWall = u.unit_type === 'wall';
    const isTall = ['tall','pantry','oven'].includes(u.unit_type);

    // Hinges: 2 per door up to 900mm high, 3 per door > 900mm
    const doorH = isWall ? (u.height_mm||720) : (spec.base_carcass_height||780);
    const hingesPerDoor = doorH > 900 ? 3 : 2;
    hw.hinges += (u.num_doors||0) * hingesPerDoor;
    if (isTall) hw.hinges += (u.num_doors||0) * 4; // tall doors get 4 hinges

    // Handles / Gola
    if (spec.handle_type === 'gola') {
      hw.gola_rail_mm += u.width_mm||0;
      hw.gola_end_caps += 2;
    } else {
      hw.handles += (u.num_doors||0) + (u.num_drawer_fronts||0);
    }

    // Drawer runners (pairs)
    hw.runners += (u.num_drawers||0);

    // Legs (base and tall only)
    if (isBase || isTall) hw.legs += 4;

    // Plinth clips
    if (isBase || isTall) hw.plinth_clips += 6;

    // Shelf pins
    const shelves = u.num_shelves >= 0 ? u.num_shelves : (isBase ? (spec.base_shelves||1) : isWall ? 1 : 2);
    hw.shelf_pins += shelves * 4;

    // Wall brackets
    if (isWall) hw.wall_brackets += 2;
  }
  hw.screws_packs = Math.ceil(units.length / 5);
  return hw;
}

// ─── BOARD ESTIMATE ──────────────────────────────────────────────────────────
function calcBoardEstimate(parts, spec) {
  const boardL = spec.board_length || 2700;
  const boardW = spec.board_width || 1830;
  const boardArea = (boardL * boardW) / 1e6; // m2
  const waste = 1 + (spec.waste_factor || 0.15);

  const groups = {};
  for (const p of parts) {
    if (!p.material || p.material_category === 'drawer_box') continue;
    const key = p.material;
    if (!groups[key]) groups[key] = { material: key, area_mm2: 0, count: 0 };
    groups[key].area_mm2 += (p.height_mm||0) * (p.width_mm||0) * (p.quantity||1);
    groups[key].count += p.quantity||1;
  }
  return Object.values(groups).map(g => {
    const net_m2 = g.area_mm2 / 1e6;
    const gross_m2 = net_m2 * waste;
    const boards = Math.ceil(gross_m2 / boardArea);
    return { ...g, net_m2: Math.round(net_m2*100)/100, gross_m2: Math.round(gross_m2*100)/100, boards, board_area: Math.round(boardArea*100)/100 };
  });
}

// ─── VALIDATION ───────────────────────────────────────────────────────────────
function validateJob(units, parts, spec) {
  const errors = [], warnings = [];
  for (const u of units) {
    if (!u.width_mm)  errors.push(`Unit ${u.plan_number}: missing width`);
    if (!u.height_mm && !['base','drawer','sink'].includes(u.unit_type)) errors.push(`Unit ${u.plan_number}: missing height`);
    if (!u.depth_mm)  warnings.push(`Unit ${u.plan_number}: depth not set, using default`);
  }
  const unitIds = new Set(units.map(u=>u.id));
  const partUnitIds = new Set(parts.map(p=>p.unit_id));
  for (const uid of unitIds) {
    if (!partUnitIds.has(uid)) errors.push(`Unit ${units.find(u=>u.id===uid)?.plan_number}: no parts generated`);
  }
  // Check no negative dimensions
  for (const p of parts) {
    if (p.height_mm <= 0 || p.width_mm <= 0) errors.push(`Part "${p.part_name}" on unit ${p.plan_number}: invalid dimensions (${p.height_mm}x${p.width_mm})`);
  }
  const splitParts = parts.filter(p=>p.is_split);
  if (splitParts.length > 0) warnings.push(`${splitParts.length} split panel(s) detected — check factory notes`);
  return { errors, warnings, passed: errors.length === 0 };
}

// ─── MASTER GENERATE ─────────────────────────────────────────────────────────
function generateAllParts(units, spec) {
  const allParts = [];
  const boardLength = spec.board_length || 2700;

  for (const unit of units) {
    let carcassParts = [];
    let doorParts = [];
    let drawerFrontParts = [];
    let drawerBoxParts = [];
    let plinthParts = [];
    let panelParts = [];

    // Carcass
    switch(unit.unit_type) {
      case 'base':      carcassParts = calcBase(unit, spec); break;
      case 'drawer':    carcassParts = calcDrawerCarcass(unit, spec); break;
      case 'sink':      carcassParts = calcSinkBase(unit, spec); break;
      case 'oven':      carcassParts = calcOvenHousing(unit, spec); break;
      case 'wall':      carcassParts = calcWall(unit, spec); break;
      case 'tall':
      case 'pantry':    carcassParts = calcTall(unit, spec); break;
      case 'island':    carcassParts = calcBase(unit, spec); break;
      case 'open_shelf':carcassParts = calcBase(unit, spec).filter(p=>p.part_type!=='top_rail'); break;
      case 'filler':
        carcassParts = [{ unit_id:unit.id, plan_number:unit.plan_number,
          material:spec.door_material||'Harvard Cherry 16mm', material_category:'door',
          part_type:'filler', part_name:'Filler Panel',
          height_mm:unit.height_mm||780, width_mm:unit.width_mm, quantity:1,
          edging_code:'EAR 1mm', grain_direction:'height' }];
        break;
      case 'side_panel':
      case 'end_panel':
        carcassParts = [{ unit_id:unit.id, plan_number:unit.plan_number,
          material:spec.door_material||'Harvard Cherry 16mm', material_category:'visible_panel',
          part_type:'panel', part_name: unit.unit_type==='end_panel'?'End Panel':'Side Panel',
          height_mm:unit.height_mm||780, width_mm:unit.depth_mm||spec.base_depth||565,
          quantity:1, edging_code:'EAR 1mm', grain_direction:'height' }];
        break;
      case 'plinth':
        plinthParts = [{ unit_id:unit.id, plan_number:unit.plan_number,
          material:spec.plinth_material||'Harvard Cherry 16mm', material_category:'plinth',
          part_type:'plinth', part_name:'Plinth',
          height_mm:spec.plinth_height||100, width_mm:unit.width_mm,
          quantity:1, edging_code:'EAR 1mm', grain_direction:'width' }];
        break;
      default:
        carcassParts = [];
    }

    // Doors
    if (unit.num_doors > 0) doorParts = calcDoors(unit, spec);
    // Drawer fronts
    if (unit.num_drawer_fronts > 0) drawerFrontParts = calcDrawerFronts(unit, spec);
    // Drawer boxes
    if (unit.num_drawers > 0) drawerBoxParts = calcDrawerBoxes(unit, spec);
    // Plinths (base, island, tall)
    if (['base','drawer','sink','oven','island','tall','pantry'].includes(unit.unit_type)) {
      plinthParts = calcPlinth(unit, spec);
    }
    // Visible panels
    if (unit.has_visible_left || unit.has_visible_right) panelParts = calcVisiblePanels(unit, spec);

    const allUnitParts = [...carcassParts, ...doorParts, ...drawerFrontParts,
                          ...drawerBoxParts, ...plinthParts, ...panelParts];

    // Apply split panel rule to carcass parts
    const withSplits = applySplit(allUnitParts, boardLength);
    allParts.push(...withSplits);
  }

  return allParts;
}

module.exports = { generateAllParts, calcHardware, calcBoardEstimate, validateJob };
