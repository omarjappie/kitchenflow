'use strict';
const Anthropic = require('@anthropic-ai/sdk');

// ── EXTRACTION PROMPT ─────────────────────────────────────────────────────────
// Instructs Claude to read elevation drawings and return structured JSON.
// All dimensions are in mm. Numbers on drawings correspond to Section B plan numbers.

const PROMPT = `You are analyzing kitchen cabinet elevation drawings for a manufacturing factory called Synergy Cabinets.

Study every page carefully. These are technical elevation drawings with numbered labels and dimension annotations in mm.

Extract ALL information and return ONLY valid JSON with NO markdown fences, no explanations, just the raw JSON object:

{
  "order_number": "O/N14662",
  "project_name": "Grassy Knoll – House Lasswade",
  "client_name": "",
  "materials": {
    "carcass": "Picco White 16mm",
    "doors_panels": "Melowood Harvard Cherry Fusion 16mm",
    "plinths": "Harvard Cherry 16mm",
    "backing": "3mm Masonite"
  },
  "sections": [
    {
      "page_label": "PG 1 - 4",
      "section_name": "Main run",
      "overall_width_mm": 4315,
      "overall_height_mm": 3010,
      "plinth_height_mm": 100,
      "carcass_units": [
        {
          "area_label": "Main run - 930 base x3",
          "unit_type": "base",
          "nominal_width_mm": 930,
          "total_height_mm": 880,
          "plinth_height_mm": 100,
          "depth_mm": 565,
          "quantity": 3,
          "has_drawers": true,
          "drawer_rows": 3,
          "shelf_count": 0,
          "notes": ""
        }
      ],
      "door_panel_items": [
        {
          "plan_number": 1,
          "description": "Main run left full side panel - SPLIT PANEL",
          "item_type": "side_panel",
          "is_split": true,
          "pieces": [
            { "height_mm": 2100, "width_mm": 500, "qty": 1, "notes": "Lower part, grain vertical" },
            { "height_mm": 910, "width_mm": 500, "qty": 1, "notes": "Upper make-up piece" }
          ],
          "area": "Main run"
        },
        {
          "plan_number": 5,
          "description": "Main run drawer fronts - 930 modules",
          "item_type": "drawer_front",
          "is_split": false,
          "drawer_rows": 3,
          "carcass_height_mm": 780,
          "pieces": [
            { "height_mm": 780, "width_mm": 930, "qty": 9, "notes": "3 fronts per 930 unit" }
          ],
          "area": "Main run"
        }
      ]
    }
  ]
}

RULES — read carefully:

CARCASS UNITS (Section A — white melamine boxes):
- unit_type must be one of: "base", "wall", "tall", "island_end", "island_open"
- total_height_mm INCLUDES the plinth (e.g. 780mm carcass + 100mm plinth = 880mm total for base units)
- For tall units: total_height_mm is the full room height (e.g. 3010mm including 100mm plinth)
- For wall units: plinth_height_mm = 0, total_height_mm = wall unit height only (e.g. 700mm)
- depth_mm: base/tall units = 565, wall units = 320, island = 565 (unless drawing shows otherwise)
- shelf_count: how many adjustable shelves per unit (0 for drawer units)
- island_end units are the 500mm-wide solid end sections of an island
- island_open units are the open knee-space sections of an island

DOOR/PANEL ITEMS (Section B — Harvard Cherry visible parts):
- item_type must be one of: "door", "drawer_front", "side_panel", "filler_panel", "cornice_panel", "plinth"
- For drawer_front: set carcass_height_mm = the carcass box height (NOT total unit height, so subtract plinth first: e.g. 880-100=780). Also set drawer_rows = number of drawers per unit. Pieces height_mm = carcass_height_mm.
- For side_panel taller than 2700mm: set is_split=true and list each split piece separately in pieces[]
- For plinth items: use plan_number "PL", item_type "plinth", height_mm=100, width_mm=total run width
- height_mm and width_mm in pieces[] are the OUTSIDE/MODULE dimensions (before the -2mm manufacturing deduction — my engine will apply that)
- qty in pieces[] is the total quantity of that piece across ALL units

Include ALL numbered items visible on ALL pages. If a number has both lower and upper doors, create one item_type "door" with both pieces listed.
For items you cannot read clearly, estimate from surrounding dimensions.`;

// ── MAIN EXPORT ───────────────────────────────────────────────────────────────

async function readPlansFromBuffer(pdfBuffer) {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is not set. Please add it in your Render environment variables.');
  }

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  const base64 = pdfBuffer.toString('base64');

  const msg = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 8192,
    messages: [{
      role: 'user',
      content: [
        {
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: base64 }
        },
        { type: 'text', text: PROMPT }
      ]
    }]
  });

  let text = msg.content[0].text.trim();

  // Strip markdown code fences if Claude wraps its response
  text = text.replace(/^```(?:json)?\s*/m, '').replace(/\s*```\s*$/m, '');

  // Find the first { and last } to extract just the JSON
  const start = text.indexOf('{');
  const end   = text.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error(`Claude did not return valid JSON. Response preview: ${text.substring(0, 300)}`);
  }
  text = text.substring(start, end + 1);

  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`JSON parse failed: ${e.message}. Preview: ${text.substring(0, 400)}`);
  }
}

module.exports = { readPlansFromBuffer };
