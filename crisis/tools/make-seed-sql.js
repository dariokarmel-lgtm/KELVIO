/* Genera supabase/seed.sql (áreas, responsabilidades y checklists) a partir de seed.js.
   Uso: node tools/make-seed-sql.js > supabase/seed.sql */
const fs = require('fs'), path = require('path');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, '..', 'seed.js'), 'utf8'));
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const out = ['-- PEC: estructura inicial (áreas y checklists). Generado por tools/make-seed-sql.js.',
  '-- Se puede volver a correr: no pisa responsables ni teléfonos ya cargados.', ''];
window.PEC_AREAS.forEach((a, i) => {
  out.push(`insert into areas (id, sort, name, full_name, lead, phone, mission, resp) values (${q(a.id)}, ${i}, ${q(a.name)}, ${q(a.full)}, '', '', ${q(a.mission)}, ${q(JSON.stringify(a.resp))}::jsonb)
  on conflict (id) do update set sort = excluded.sort, name = excluded.name, full_name = excluded.full_name, mission = excluded.mission, resp = excluded.resp;`);
  let n = 0;
  ['act', 'resp', 'cierre'].forEach(ph => a.check[ph].forEach(t => {
    out.push(`insert into checklist_items (id, area_id, sort, phase, text) values (${q(a.id + '-' + ph + '-' + n)}, ${q(a.id)}, ${n}, ${q(ph)}, ${q(t)})
  on conflict (id) do update set sort = excluded.sort, phase = excluded.phase, text = excluded.text;`);
    n++;
  }));
});
out.push('', "insert into crisis_state (id) values (1) on conflict (id) do nothing;");
console.log(out.join('\n'));
