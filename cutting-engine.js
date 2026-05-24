'use strict';

// ═══════════════════════════════════════════════════════════════════════════
//  SYNERGY CABINETS — CUTTING LIST ENGINE
//  Converts AI-extracted plan data into factory-ready cutting lists.
//
//  Manufacturing rules applied:
//    Carcass internal width  = nominal_width - 32mm
//    Shelf depth             = depth - 16mm
//    Masonite back height    = carcass_height - 32mm
//    Door / panel cut size   = outside_dim - 2mm (each direction)
//    Drawer front per-row H  = (carcass_H - 2 - (rows-1)*2) / rows
//    Drawer front cut width  = nominal_width - 2mm
// ═══════════════════════════════════════════════════════════════════════════

// ── HELPERS ───────────────────────────────────────────────────────────────────

function r(n) { return Math.round(n); }

function carcassRow(area, part, h, w, qty, edging, notes, mat) {
  return {
    area_label: area,
    part,
    h: r(h),
    w: r(w),
    qty: r(qty),
    edging: edging || '1L 1mm 2S 0.4mm',
    notes: notes || '',
    material_type: mat || 'melamine',
  };
}

// ── SECTION A: WHITE MELAMINE CARCASS PARTS ──────────────────────────────────

function generateCarcassParts(sections) {
  const parts = [];

  for (const section of sections) {
    const sectionUnits = section.carcass_units || [];

    for (const unit of sectionUnits) {
      const qty        = unit.quantity || 1;
      const nomW       = unit.nominal_width_mm;
      const plinthH    = unit.plinth_height_mm || 0;
      const totalH     = unit.total_height_mm;
      const depth      = unit.depth_mm || (unit.unit_type === 'wall' ? 320 : 565);
      const area       = unit.area_label || 'Unit';
      const shelfCount = unit.shelf_count || 0;
      const internalW  = nomW - 32;
      const shelfD     = depth - 16;
      const drawerRows = unit.drawer_rows || 0;

      if (unit.unit_type === 'base') {
        const carcH = totalH - plinthH;
        const backH  = carcH - 32;

        parts.push(
          carcassRow(area, 'Side panels',         carcH,   depth,     2 * qty, '1L 1mm 2S 0.4mm', `Base depth ${depth}`),
          carcassRow(area, 'Bottoms',              depth,   internalW, qty,     '1L 1mm 2S 0.4mm', `Internal width ${nomW}-32`),
        );
        if (shelfCount > 0) {
          parts.push(
            carcassRow(area, 'Shelves', shelfD, internalW, qty * shelfCount, '1L 1mm',
              shelfCount === 1 ? 'One shelf per base unit' : `${shelfCount} shelves per unit`),
          );
        }
        parts.push(
          carcassRow(area, 'Top front/back rails',   100,   internalW, 2 * qty, '1L 1mm 2S 0.4mm', 'Rails'),
          carcassRow(area, '3mm Masonite backs',     backH, internalW, qty,     'None', 'Backs rebated/nailed', 'masonite'),
        );

      } else if (unit.unit_type === 'wall') {
        const wallH = totalH;
        const backH = wallH - 32;

        parts.push(
          carcassRow(area, 'Sides',              wallH, depth,     2 * qty, '1L 1mm 2S 0.4mm', `Wall depth ${depth}`),
          carcassRow(area, 'Tops',               depth, internalW, qty,     '1L 1mm 2S 0.4mm', `Internal width ${nomW}-32`),
          carcassRow(area, 'Bottoms',            depth, internalW, qty,     '1L 1mm 2S 0.4mm', `Internal width ${nomW}-32`),
          carcassRow(area, 'Adjustable shelves', shelfD, internalW, qty * Math.max(shelfCount, 1), '1L 1mm',
            shelfCount <= 1 ? 'One shelf per wall unit' : `${shelfCount} shelves per unit`),
          carcassRow(area, '3mm Masonite backs', backH, internalW, qty, 'None', 'Backs', 'masonite'),
        );

      } else if (unit.unit_type === 'tall') {
        const carcH = totalH - plinthH;
        const backH = carcH - 32;
        const shelves = Math.max(shelfCount, 5);

        parts.push(
          carcassRow(area, 'Sides',          carcH, depth,     2 * qty,        '1L 1mm 2S 0.4mm', 'Height excludes plinth'),
          carcassRow(area, 'Tops/bottoms',   depth, internalW, 2 * qty,        '1L 1mm 2S 0.4mm', `Internal width ${nomW}-32`),
          carcassRow(area, 'Shelves',        shelfD, internalW, qty * shelves, '1L 1mm',           `${shelves} shelves per unit`),
          carcassRow(area, '3mm Masonite backs', backH, internalW, qty, 'None', 'Backs', 'masonite'),
        );

      } else if (unit.unit_type === 'island_end') {
        const carcH = totalH - plinthH;
        const backH = carcH - 32;
        const shelves = Math.max(shelfCount, 1);

        parts.push(
          carcassRow(area, 'Side panels/divisions', carcH, depth,     2 * qty,        '1L 1mm 2S 0.4mm', 'Internal/external carcass sides'),
          carcassRow(area, 'Bottoms',               depth, internalW, qty,             '1L 1mm 2S 0.4mm', `Internal width ${nomW}-32`),
          carcassRow(area, 'Shelves',               shelfD, internalW, qty * shelves,  '1L 1mm',           'One shelf per unit'),
        );

      } else if (unit.unit_type === 'island_open') {
        parts.push(
          carcassRow(area, 'Top/bottom stretchers', 100, internalW, 4 * qty, '1L 1mm 2S 0.4mm',
            'Support rails around open knee space'),
        );
      }
    }
  }

  return parts;
}

// ── SECTION B: HARVARD CHERRY DOORS, PANELS, PLINTHS ─────────────────────────

function generateDoorPanelParts(sections) {
  const parts = [];

  for (const section of sections) {
    for (const item of (section.door_panel_items || [])) {
      const type   = item.item_type;
      const planNo = item.plan_number;
      const pieces = item.pieces || [];

      if (type === 'drawer_front') {
        const drawerRows = item.drawer_rows || 3;

        for (const piece of pieces) {
          const carcassH = item.carcass_height_mm || piece.height_mm;
          const cutStack  = carcassH - 2;
          const perFrontH = r((cutStack - (drawerRows - 1) * 2) / drawerRows);
          const cutW      = r(piece.width_mm - 2);

          parts.push({
            plan_number: planNo,
            description: item.description,
            h: perFrontH,
            w: cutW,
            qty: piece.qty,
            edging: 'EAR 1mm',
            notes: `${drawerRows} fronts per unit. Total front height ${cutStack} with 2mm gaps`,
          });
        }

      } else if (type === 'plinth') {
        for (const piece of pieces) {
          parts.push({
            plan_number: 'PL',
            description: item.description,
            h: 100,
            w: piece.width_mm,
            qty: piece.qty,
            edging: 'EAR 1mm',
            notes: piece.notes || (piece.width_mm > 2700 ? `May split for handling` : ''),
          });
        }

      } else if (type === 'cornice_panel') {
        for (const piece of pieces) {
          parts.push({
            plan_number: planNo,
            description: item.description,
            h: piece.height_mm,
            w: piece.width_mm,
            qty: piece.qty,
            edging: 'EAR 1mm',
            notes: piece.notes || (piece.width_mm > 2700 ? `SPLIT LENGTH: cut as 2700 + ${piece.width_mm - 2700}` : ''),
          });
        }

      } else {
        for (const piece of pieces) {
          const isNarrowFiller = piece.width_mm <= 20;
          const cutH = isNarrowFiller ? piece.height_mm : r(piece.height_mm - 2);
          const cutW = isNarrowFiller ? piece.width_mm  : r(piece.width_mm  - 2);

          const suffix = item.is_split && pieces.length > 1
            ? ` - ${piece.notes || 'piece'}`
            : '';

          parts.push({
            plan_number: planNo,
            description: item.description + suffix,
            h: cutH,
            w: cutW,
            qty: piece.qty,
            edging: 'EAR 1mm',
            notes: piece.notes || (isNarrowFiller ? '' : `Outside ${piece.height_mm} x ${piece.width_mm} less 2mm`),
          });
        }
      }
    }
  }

  parts.sort((a, b) => {
    const na = typeof a.plan_number === 'number' ? a.plan_number : (a.plan_number === 'PL' ? 9999 : 9998);
    const nb = typeof b.plan_number === 'number' ? b.plan_number : (b.plan_number === 'PL' ? 9999 : 9998);
    return na - nb;
  });

  return parts;
}

// ── SECTION C: DRAWER BOX / RUNNER SCHEDULE ───────────────────────────────────

function generateDrawerBoxes(sections, spec) {
  const rows = [];
  const runnerLen  = spec.runner_length       || 500;
  const brand      = spec.runner_brand        || 'Grass Nova Pro';
  const sideDeduct = (spec.runner_side_deduction || 21) * 2;

  for (const section of sections) {
    for (const unit of (section.carcass_units || [])) {
      if (!unit.has_drawers || !unit.drawer_rows) continue;

      const nomW        = unit.nominal_width_mm;
      const internalW   = nomW - 32;
      const drawerBoxW  = internalW - sideDeduct;
      const totalDrawers = unit.quantity * unit.drawer_rows;
      const plinthH    = unit.plinth_height_mm || 100;
      const carcH      = unit.total_height_mm - plinthH;

      const drawerRows = unit.drawer_rows;
      const stackCut   = carcH - 2;
      const frontH     = Math.round((stackCut - (drawerRows - 1) * 2) / drawerRows);

      const boxLow  = Math.round(frontH * 0.34);
      const boxMed  = Math.round(frontH * 0.47);
      const boxPot  = Math.round(frontH * 0.72);

      rows.push(
        { area: unit.area_label, part: `${brand} runner sets ${runnerLen}mm`, h: '-',   w: `${runnerLen}mm`,          qty: `${totalDrawers} sets`, edging: 'N/A', notes: `${brand} metal side runners` },
        { area: unit.area_label, part: 'Drawer bottoms',                       h: 16,    w: `${drawerBoxW} x ${runnerLen}`, qty: totalDrawers,   edging: 'None', notes: `Drawer width: internal ${internalW} - ${sideDeduct} = ${drawerBoxW}` },
        { area: unit.area_label, part: 'Drawer backs - low',                   h: boxLow, w: drawerBoxW - (sideDeduct), qty: Math.ceil(totalDrawers / drawerRows), edging: '1L 1mm', notes: 'Confirm Nova Pro side height' },
        { area: unit.area_label, part: 'Drawer backs - medium',                h: boxMed, w: drawerBoxW - (sideDeduct), qty: Math.ceil(totalDrawers / drawerRows), edging: '1L 1mm', notes: 'Confirm Nova Pro side height' },
        { area: unit.area_label, part: 'Drawer backs - pot',                   h: boxPot, w: drawerBoxW - (sideDeduct), qty: Math.ceil(totalDrawers / drawerRows), edging: '1L 1mm', notes: 'Confirm Nova Pro side height' },
      );
    }

    for (const item of (section.door_panel_items || [])) {
      if (item.item_type === 'drawer_front' && (item.description || '').toLowerCase().includes('bin')) {
        rows.push({
          area: item.area || section.section_name,
          part: 'Runner/bin mechanism',
          h: '-', w: '500 module', qty: '1 set',
          edging: 'N/A',
          notes: 'Confirm bin hardware before final drilling',
        });
      }
    }
  }

  return rows;
}

// ── SECTION D: HARDWARE LIST ──────────────────────────────────────────────────

function generateHardware(sections, spec) {
  let doorCount    = 0;
  let drawerCount  = 0;
  let shelfPins    = 0;
  let wallRailM    = 0;
  let wallBrackets = 0;
  let legCount     = 0;
  let plinthClips  = 0;
  let hasBin       = false;

  for (const section of sections) {
    for (const unit of (section.carcass_units || [])) {
      const qty = unit.quantity;

      if (unit.unit_type === 'wall') {
        wallBrackets += qty * 2;
        wallRailM    += Math.ceil(unit.nominal_width_mm / 1000) * qty;
      }

      if (unit.unit_type === 'base' || unit.unit_type === 'island_end' || unit.unit_type === 'island_open') {
        legCount     += qty * 4;
        plinthClips  += qty * 2;
      }
      if (unit.unit_type === 'tall') {
        legCount     += qty * 4;
        plinthClips  += qty * 2;
      }

      const shelves = (unit.shelf_count || 0) * qty;
      shelfPins += shelves * 4;
    }

    for (const item of (section.door_panel_items || [])) {
      const totalPieceQty = (item.pieces || []).reduce((s, p) => s + (p.qty || 1), 0);

      if (item.item_type === 'door')         doorCount   += totalPieceQty;
      if (item.item_type === 'drawer_front') drawerCount += totalPieceQty;
      if ((item.description || '').toLowerCase().includes('bin')) hasBin = true;
    }
  }

  const hinges     = doorCount * 2;
  const handles    = doorCount + drawerCount;
  const runnerLen  = spec.runner_length || 500;
  const brand      = spec.runner_brand  || 'Grass Nova Pro';
  const handleType = spec.handle_type   || 'Aluminium handles';

  const hardware = [
    { item: `${brand} drawer runners ${runnerLen}mm`,  qty: `${drawerCount} sets`,    notes: 'For drawer units' },
    { item: 'Nova Pro front fixing brackets',          qty: `${drawerCount} sets`,    notes: 'For drawer fronts' },
    hasBin ? { item: 'Pull-out bin mechanism 500mm cabinet', qty: '1 set', notes: 'Confirm bin hardware before final drilling' } : null,
    { item: 'Soft close hinges 110°',                 qty: `Approx ${hinges}`,       notes: 'Final count after door swing confirmation' },
    { item: 'Mounting plates',                        qty: `Approx ${hinges}`,       notes: 'Match hinge system' },
    { item: `Handles — ${handleType}`,                qty: `Approx ${handles} + spares`, notes: '' },
    { item: 'Adjustable legs 100mm plinth system',   qty: legCount || 40,            notes: 'With plinth clips' },
    { item: 'Plinth clips',                           qty: plinthClips || 30,         notes: 'To suit legs' },
    { item: 'Shelf pins 5mm',                         qty: Math.max(shelfPins, 100),  notes: 'For adjustable shelves' },
    { item: 'Confirmat screws 7x50 or factory standard', qty: 250,                   notes: 'Carcass assembly' },
    { item: 'Chipboard screws factory standard',      qty: 300,                      notes: 'General fixing' },
    wallBrackets > 0 ? { item: 'Wall hanging brackets and rail — heavy duty', qty: `${wallBrackets} brackets + ${wallRailM}m rail`, notes: 'Wall units' } : null,
  ].filter(Boolean);

  return hardware;
}

// ── PLAN NUMBER CHECKLIST ─────────────────────────────────────────────────────

function getPlanNumberChecklist(sections) {
  const seen = new Set();
  for (const section of sections) {
    for (const item of (section.door_panel_items || [])) {
      const n = item.plan_number;
      if (n !== undefined && n !== null) seen.add(String(n));
    }
  }
  return [...seen].sort((a, b) => {
    const na = parseInt(a), nb = parseInt(b);
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    return a.localeCompare(b);
  });
}

module.exports = {
  generateCarcassParts,
  generateDoorPanelParts,
  generateDrawerBoxes,
  generateHardware,
  getPlanNumberChecklist,
};
