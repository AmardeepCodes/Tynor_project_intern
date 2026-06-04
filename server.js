const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const FRONTEND_FILE = path.join(__dirname, 'frontend', 'index.html');
const LIB_DIR = path.join(__dirname, 'frontend', 'lib');

const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

// Ensure data dir and files exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const FILES = {
  floors: 'floors.json', cells: 'cells.json', operators: 'operators.json',
  products: 'products.json', processes: 'processes.json',
  process_operators: 'process_operators.json', defect_types: 'defect_types.json',
  job_cards: 'job_cards.json', defect_entries: 'defect_entries.json',
  thresholds: 'thresholds.json'
};

const DEFAULT_DATA = {
  floors: [], cells: [], operators: [], products: [], processes: [],
  process_operators: [], defect_types: [
    {id:'dt1',category:'raw_material',name:'Defective Trim'},
    {id:'dt2',category:'raw_material',name:'Fabric Defect'},
    {id:'dt3',category:'raw_material',name:'Product/Panel Shape Out'},
    {id:'dt4',category:'raw_material',name:'RF Sealing/Laser Cut Improper'},
    {id:'dt5',category:'raw_material',name:'Glueing Improper'},
    {id:'dt6',category:'raw_material',name:'RM Stains'},
    {id:'dt7',category:'raw_material',name:'Weight Out of Tolerance'},
    {id:'dt8',category:'raw_material',name:'Cutting Improper'},
    {id:'dt9',category:'raw_material',name:'Velcro Ultra Sonic Improper'},
    {id:'dt10',category:'in_process',name:'Trim Placement Out/Missing'},
    {id:'dt11',category:'in_process',name:'Dirty In Process'},
    {id:'dt12',category:'in_process',name:'Measurement Out of Tolerance'},
    {id:'dt13',category:'in_process',name:'Taffeta Label Out/Missing'},
    {id:'dt14',category:'in_process',name:'Uncut Thread >5mm'},
    {id:'dt15',category:'in_process',name:'In-Process Fabric/Trim Damage'},
    {id:'dt16',category:'in_process',name:'Piping Rundown Stitch'},
    {id:'dt17',category:'in_process',name:'Margin Uneven'},
    {id:'dt18',category:'in_process',name:'Pleats Due to Stitching'},
    {id:'dt19',category:'in_process',name:'Thread Tension'},
    {id:'dt20',category:'in_process',name:'Bartack Improper'},
    {id:'dt21',category:'in_process',name:'Skip Stitch'},
    {id:'dt22',category:'in_process',name:'Needle Hole'},
    {id:'dt23',category:'in_process',name:'SP2I Improper'},
    {id:'dt24',category:'in_process',name:'Open Seam'},
    {id:'dt25',category:'in_process',name:'Raw Edge Visible'},
    {id:'dt26',category:'in_process',name:'Improper Backtack <10mm'},
    {id:'dt27',category:'in_process',name:'Double Stitch'},
    {id:'dt28',category:'in_process',name:'Puckering'},
    {id:'dt29',category:'in_process',name:'HT/Print Placement Out'},
    {id:'dt30',category:'in_process',name:'Run Down Stitch'},
    {id:'dt31',category:'in_process',name:'Wavy Seam'},
    {id:'dt32',category:'in_process',name:'Broken Stitch'}
  ],
  job_cards: [], defect_entries: [],
  thresholds: { global: { good: 3, watch: 8 }, cells: {} }
};

Object.entries(FILES).forEach(([key, file]) => {
  const fp = path.join(DATA_DIR, file);
  if (!fs.existsSync(fp)) fs.writeFileSync(fp, JSON.stringify(DEFAULT_DATA[key] || [], null, 2));
});

function readData(key) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, FILES[key]), 'utf8')); }
  catch { return []; }
}

function writeData(key, data) {
  fs.writeFileSync(path.join(DATA_DIR, FILES[key]), JSON.stringify(data, null, 2));
}

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

function parseBody(req) {
  return new Promise((res, rej) => {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 52428800) rej(new Error('Too large')); });
    req.on('end', () => { try { res(body ? JSON.parse(body) : {}); } catch { rej(new Error('Bad JSON')); } });
    req.on('error', rej);
  });
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function json(res, data, status = 200) {
  cors(res);
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function err(res, msg, status = 400) { json(res, { error: msg }, status); }

function qs(url) {
  const u = new URL(url, 'http://x');
  const o = {};
  u.searchParams.forEach((v, k) => o[k] = v);
  return o;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { cors(res); res.writeHead(204); res.end(); return; }

  const url = req.url.split('?')[0];
  const method = req.method;
  const q = qs(req.url);
  const parts = url.replace(/^\/api/, '').split('/').filter(Boolean);

  // Serve /lib/ static files (local JS libraries)
  if (url.startsWith('/lib/')) {
    const filename = url.slice(5); // strip /lib/
    if (filename.includes('..') || filename.includes('/')) { res.writeHead(403); return res.end('Forbidden'); }
    const filepath = path.join(LIB_DIR, filename);
    try {
      const content = fs.readFileSync(filepath);
      const ext = path.extname(filename);
      cors(res); res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'public, max-age=86400' });
      return res.end(content);
    } catch { res.writeHead(404); return res.end('Not found'); }
  }

  // Health
  if (url === '/api/health') return json(res, { ok: true, ts: Date.now() });

  // Floors
  if (url === '/api/floors') {
    if (method === 'GET') return json(res, readData('floors'));
    if (method === 'POST') {
      const b = await parseBody(req);
      if (!b.name) return err(res, 'name required');
      const item = { id: uid(), name: b.name, created_at: new Date().toISOString() };
      const data = readData('floors'); data.push(item); writeData('floors', data);
      return json(res, item, 201);
    }
  }
  if (url.match(/^\/api\/floors\/[^/]+$/) && method === 'DELETE') {
    const id = parts[1];
    const data = readData('floors').filter(x => x.id !== id);
    writeData('floors', data); return json(res, { ok: true });
  }

  // Cells
  if (url === '/api/cells') {
    if (method === 'GET') {
      let data = readData('cells');
      if (q.floor_id) data = data.filter(x => x.floor_id === q.floor_id);
      return json(res, data);
    }
    if (method === 'POST') {
      const b = await parseBody(req);
      if (!b.name || !b.floor_id) return err(res, 'name and floor_id required');
      const item = { id: uid(), name: b.name, floor_id: b.floor_id, created_at: new Date().toISOString() };
      const data = readData('cells'); data.push(item); writeData('cells', data);
      return json(res, item, 201);
    }
  }
  if (url.match(/^\/api\/cells\/[^/]+$/) && (method === 'PUT' || method === 'DELETE')) {
    const id = parts[1];
    if (method === 'DELETE') { writeData('cells', readData('cells').filter(x => x.id !== id)); return json(res, { ok: true }); }
    const b = await parseBody(req);
    const data = readData('cells').map(x => x.id === id ? { ...x, ...b, id } : x);
    writeData('cells', data); return json(res, data.find(x => x.id === id));
  }

  // Operators
  if (url === '/api/operators') {
    if (method === 'GET') {
      let data = readData('operators');
      if (q.cell_id) data = data.filter(x => x.cell_id === q.cell_id);
      if (q.shift) data = data.filter(x => x.shift === q.shift || x.shift === 'Both');
      if (q.is_qi === 'true') data = data.filter(x => x.role === 'QI');
      if (q.process_id) {
        const po = readData('process_operators').filter(x => x.process_id === q.process_id).map(x => x.operator_id);
        data = data.filter(x => po.includes(x.id));
      }
      return json(res, data);
    }
    if (method === 'POST') {
      const b = await parseBody(req);
      if (!b.name || !b.cell_id) return err(res, 'name and cell_id required');
      const item = { id: uid(), name: b.name, employee_code: b.employee_code || '', cell_id: b.cell_id, shift: b.shift || 'A', role: b.role || 'Worker', active: true, created_at: new Date().toISOString() };
      const data = readData('operators'); data.push(item); writeData('operators', data);
      return json(res, item, 201);
    }
  }
  if (url.match(/^\/api\/operators\/[^/]+$/) && (method === 'PUT' || method === 'DELETE')) {
    const id = parts[1];
    if (method === 'DELETE') { writeData('operators', readData('operators').filter(x => x.id !== id)); return json(res, { ok: true }); }
    const b = await parseBody(req);
    const data = readData('operators').map(x => x.id === id ? { ...x, ...b, id } : x);
    writeData('operators', data); return json(res, data.find(x => x.id === id));
  }

  // Process Operators
  if (url === '/api/process-operators') {
    if (method === 'GET') {
      let data = readData('process_operators');
      if (q.process_id) data = data.filter(x => x.process_id === q.process_id);
      return json(res, data);
    }
    if (method === 'POST') {
      const b = await parseBody(req);
      if (!b.process_id || !b.operator_id) return err(res, 'process_id and operator_id required');
      const existing = readData('process_operators');
      if (existing.find(x => x.process_id === b.process_id && x.operator_id === b.operator_id)) return err(res, 'already linked');
      const item = { id: uid(), process_id: b.process_id, operator_id: b.operator_id };
      existing.push(item); writeData('process_operators', existing);
      return json(res, item, 201);
    }
  }
  if (url.match(/^\/api\/process-operators\/[^/]+$/) && method === 'DELETE') {
    const id = parts[1];
    writeData('process_operators', readData('process_operators').filter(x => x.id !== id));
    return json(res, { ok: true });
  }

  // Products
  if (url === '/api/products') {
    if (method === 'GET') {
      let data = readData('products');
      if (q.cell_id) data = data.filter(x => x.cell_id === q.cell_id);
      return json(res, data.map(p => ({ ...p, image_data: p.image_data ? '[base64]' : null, _has_image: !!p.image_data })));
    }
    if (method === 'POST') {
      const b = await parseBody(req);
      if (!b.name || !b.cell_id) return err(res, 'name and cell_id required');
      const item = { id: uid(), name: b.name, cell_id: b.cell_id, image_data: b.image_data || null, zones_json: b.zones_json || [], created_at: new Date().toISOString() };
      const data = readData('products'); data.push(item); writeData('products', data);
      return json(res, { ...item, image_data: item.image_data ? '[base64]' : null }, 201);
    }
  }
  if (url.match(/^\/api\/products\/[^/]+$/) && (method === 'GET' || method === 'PUT' || method === 'DELETE')) {
    const id = parts[1];
    if (method === 'DELETE') { writeData('products', readData('products').filter(x => x.id !== id)); return json(res, { ok: true }); }
    if (method === 'GET') { const p = readData('products').find(x => x.id === id); return p ? json(res, p) : err(res, 'not found', 404); }
    const b = await parseBody(req);
    const data = readData('products').map(x => x.id === id ? { ...x, ...b, id } : x);
    writeData('products', data);
    const updated = data.find(x => x.id === id);
    return json(res, { ...updated, image_data: updated.image_data ? '[base64]' : null });
  }
  if (url.match(/^\/api\/products\/[^/]+\/duplicate$/) && method === 'POST') {
    const id = parts[1];
    const b = await parseBody(req);
    const src = readData('products').find(x => x.id === id);
    if (!src) return err(res, 'not found', 404);
    const item = { ...src, id: uid(), name: b.new_name || src.name + ' (copy)', cell_id: b.target_cell_id || src.cell_id, created_at: new Date().toISOString() };
    const data = readData('products'); data.push(item); writeData('products', data);
    return json(res, { ...item, image_data: item.image_data ? '[base64]' : null }, 201);
  }

  // Processes
  if (url === '/api/processes') {
    if (method === 'GET') {
      let data = readData('processes');
      if (q.cell_id) data = data.filter(x => x.cell_id === q.cell_id);
      if (q.product_id) data = data.filter(x => !x.product_id || x.product_id === q.product_id);
      return json(res, data);
    }
    if (method === 'POST') {
      const b = await parseBody(req);
      if (!b.process_name || !b.cell_id) return err(res, 'process_name and cell_id required');
      const item = { id: uid(), process_code: b.process_code || uid().slice(0,6).toUpperCase(), process_name: b.process_name, cell_id: b.cell_id, product_id: b.product_id || null, created_at: new Date().toISOString() };
      const data = readData('processes'); data.push(item); writeData('processes', data);
      return json(res, item, 201);
    }
  }
  if (url.match(/^\/api\/processes\/[^/]+$/) && (method === 'PUT' || method === 'DELETE')) {
    const id = parts[1];
    if (method === 'DELETE') { writeData('processes', readData('processes').filter(x => x.id !== id)); return json(res, { ok: true }); }
    const b = await parseBody(req);
    const data = readData('processes').map(x => x.id === id ? { ...x, ...b, id } : x);
    writeData('processes', data); return json(res, data.find(x => x.id === id));
  }

  // Defect Types
  if (url === '/api/defect-types') {
    if (method === 'GET') {
      let data = readData('defect_types');
      if (q.category) data = data.filter(x => x.category === q.category);
      return json(res, data);
    }
    if (method === 'POST') {
      const b = await parseBody(req);
      if (!b.name || !b.category) return err(res, 'name and category required');
      const item = { id: uid(), name: b.name, category: b.category };
      const data = readData('defect_types'); data.push(item); writeData('defect_types', data);
      return json(res, item, 201);
    }
  }
  if (url.match(/^\/api\/defect-types\/[^/]+$/) && method === 'DELETE') {
    const id = parts[1];
    writeData('defect_types', readData('defect_types').filter(x => x.id !== id));
    return json(res, { ok: true });
  }

  // Job Cards
  if (url === '/api/job-cards') {
    if (method === 'GET') {
      let data = readData('job_cards');
      if (q.cell_id) data = data.filter(x => x.cell_id === q.cell_id);
      if (q.shift) data = data.filter(x => x.shift === q.shift);
      if (q.status) data = data.filter(x => x.status === q.status);
      return json(res, data);
    }
    if (method === 'POST') {
      const b = await parseBody(req);
      if (!b.cell_id || !b.product_id) return err(res, 'cell_id and product_id required');
      const jcNum = 'JC' + Date.now().toString(36).toUpperCase();
      const item = { id: uid(), job_card_number: jcNum, cell_id: b.cell_id, product_id: b.product_id, qi_id: b.qi_id || null, shift: b.shift || 'A', date: b.date || new Date().toISOString().split('T')[0], qty_required: b.qty_required || 0, qty_checked: 0, qty_rft: 0, qty_rework: 0, qty_scrap: 0, status: 'open', created_at: new Date().toISOString() };
      const data = readData('job_cards'); data.push(item); writeData('job_cards', data);
      return json(res, item, 201);
    }
  }
  if (url.match(/^\/api\/job-cards\/[^/]+$/) && (method === 'GET' || method === 'PATCH')) {
    const id = parts[1];
    if (method === 'GET') { const jc = readData('job_cards').find(x => x.id === id); return jc ? json(res, jc) : err(res, 'not found', 404); }
    const b = await parseBody(req);
    const data = readData('job_cards').map(x => x.id === id ? { ...x, ...b, id } : x);
    writeData('job_cards', data); return json(res, data.find(x => x.id === id));
  }

  // Defect Entries
  if (url === '/api/defects') {
    if (method === 'POST') {
      const b = await parseBody(req);
      if (!b.job_card_id || !b.defect_type_id) return err(res, 'job_card_id and defect_type_id required');
      const item = { id: uid(), job_card_id: b.job_card_id, operator_id: b.operator_id || null, process_id: b.process_id || null, defect_type_id: b.defect_type_id, zone_label: b.zone_label || '', qty: b.qty || 1, timestamp: new Date().toISOString() };
      const data = readData('defect_entries'); data.push(item); writeData('defect_entries', data);
      // Update job card counts
      const jcs = readData('job_cards').map(jc => {
        if (jc.id !== item.job_card_id) return jc;
        return { ...jc, qty_checked: (jc.qty_checked || 0) + item.qty };
      });
      writeData('job_cards', jcs);
      return json(res, item, 201);
    }
  }
  if (url.match(/^\/api\/defects\/recent\/[^/]+$/)) {
    const jcId = parts[2];
    const limit = parseInt(q.limit || '5');
    const data = readData('defect_entries').filter(x => x.job_card_id === jcId).slice(-limit * 3).reverse();
    // Deduplicate by defect_type_id keeping last
    const seen = new Set(); const result = [];
    for (const d of data) { if (!seen.has(d.defect_type_id) && result.length < limit) { seen.add(d.defect_type_id); result.push(d); } }
    return json(res, result);
  }
  if (url.match(/^\/api\/defects\/[^/]+$/) && method === 'DELETE') {
    const id = parts[1];
    writeData('defect_entries', readData('defect_entries').filter(x => x.id !== id));
    return json(res, { ok: true });
  }

  // Reports
  if (url === '/api/reports/summary') {
    const { report_date, cell_id, shift } = q;
    const date = report_date || new Date().toISOString().split('T')[0];
    let jcs = readData('job_cards').filter(jc => jc.date === date);
    if (cell_id) jcs = jcs.filter(jc => jc.cell_id === cell_id);
    if (shift) jcs = jcs.filter(jc => jc.shift === shift);
    const jcIds = new Set(jcs.map(j => j.id));
    let entries = readData('defect_entries').filter(e => jcIds.has(e.job_card_id));
    const defectTypes = readData('defect_types');
    const operators = readData('operators');
    const processes = readData('processes');
    const totalDefects = entries.reduce((s, e) => s + (e.qty || 1), 0);
    const byType = {}; entries.forEach(e => { const dt = defectTypes.find(d => d.id === e.defect_type_id); const k = dt ? dt.name : 'Unknown'; byType[k] = (byType[k] || 0) + (e.qty || 1); });
    const byOp = {}; entries.forEach(e => { if (!e.operator_id) return; const op = operators.find(o => o.id === e.operator_id); const k = op ? op.name : e.operator_id; byOp[k] = (byOp[k] || 0) + (e.qty || 1); });
    const byProcess = {}; entries.forEach(e => { if (!e.process_id) return; const pr = processes.find(p => p.id === e.process_id); const k = pr ? pr.process_name : e.process_id; byProcess[k] = (byProcess[k] || 0) + (e.qty || 1); });
    return json(res, { total_defects: totalDefects, defect_type_count: Object.keys(byType).length, operators_flagged: Object.keys(byOp).length, processes_flagged: Object.keys(byProcess).length, by_type: Object.entries(byType).map(([n, v]) => ({ name: n, count: v })).sort((a, b) => b.count - a.count), by_operator: Object.entries(byOp).map(([n, v]) => ({ name: n, count: v })).sort((a, b) => b.count - a.count), by_process: Object.entries(byProcess).map(([n, v]) => ({ name: n, count: v })).sort((a, b) => b.count - a.count) });
  }

  if (url === '/api/reports/export') {
    const { report_date, cell_id, shift } = q;
    const date = report_date || new Date().toISOString().split('T')[0];
    let jcs = readData('job_cards').filter(jc => jc.date === date);
    if (cell_id) jcs = jcs.filter(jc => jc.cell_id === cell_id);
    if (shift) jcs = jcs.filter(jc => jc.shift === shift);
    const jcIds = new Set(jcs.map(j => j.id));
    const entries = readData('defect_entries').filter(e => jcIds.has(e.job_card_id));
    const defectTypes = readData('defect_types');
    const operators = readData('operators');
    const processes = readData('processes');
    const cells = readData('cells');
    let csv = 'Date,Cell,Shift,Job Card,Operator,Process,Defect Type,Category,Zone,Qty,Timestamp\n';
    entries.forEach(e => {
      const jc = jcs.find(j => j.id === e.job_card_id) || {};
      const cell = cells.find(c => c.id === jc.cell_id) || {};
      const op = operators.find(o => o.id === e.operator_id) || {};
      const pr = processes.find(p => p.id === e.process_id) || {};
      const dt = defectTypes.find(d => d.id === e.defect_type_id) || {};
      csv += [date, cell.name || '', jc.shift || '', jc.job_card_number || '', op.name || '', pr.process_name || '', dt.name || '', dt.category || '', e.zone_label || '', e.qty || 1, e.timestamp || ''].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',') + '\n';
    });
    cors(res); res.writeHead(200, { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="defects_${date}.csv"` });
    return res.end(csv);
  }

  // Thresholds
  if (url === '/api/thresholds') {
    if (method === 'GET') return json(res, readData('thresholds'));
    if (method === 'PUT') {
      const b = await parseBody(req);
      const existing = readData('thresholds');
      const updated = {
        global: b.global || existing.global,
        cells: b.cells || existing.cells
      };
      writeData('thresholds', updated);
      return json(res, updated);
    }
  }

  // Executive Stats
  if (url === '/api/executive/stats') {
    const date = new Date().toISOString().split('T')[0];
    let cells = readData('cells');
    if (q.floor_id) cells = cells.filter(c => c.floor_id === q.floor_id);
    const jcs = readData('job_cards').filter(j => j.date === date);
    const entries = readData('defect_entries');
    const operators = readData('operators');
    const result = cells.map(cell => {
      const cellJcs = jcs.filter(j => j.cell_id === cell.id);
      const jcIds = new Set(cellJcs.map(j => j.id));
      const cellEntries = entries.filter(e => jcIds.has(e.job_card_id));
      const totalDefects = cellEntries.reduce((s, e) => s + (e.qty || 1), 0);
      const totalChecked = cellJcs.reduce((s, j) => s + (j.qty_checked || 0), 0);
      const totalRequired = cellJcs.reduce((s, j) => s + (j.qty_required || 0), 0);
      const openJobs = cellJcs.filter(j => j.status === 'open').length;
      const rate = totalChecked > 0 ? (totalDefects / totalChecked) * 100 : 0;
      const qi = cellJcs.length > 0 ? operators.find(o => o.id === cellJcs[cellJcs.length - 1].qi_id) : null;
      const shift = cellJcs.length > 0 ? cellJcs[cellJcs.length - 1].shift : null;
      const thresh = readData('thresholds');
      const cellThresh = (thresh.cells && thresh.cells[cell.id]) || thresh.global || { good: 3, watch: 8 };
      return { cell_id: cell.id, cell_name: cell.name, floor_id: cell.floor_id, shift, defect_rate: Math.round(rate * 100) / 100, total_checked: totalChecked, total_defects: totalDefects, qty_required: totalRequired, open_jobs: openJobs, qi_name: qi ? qi.name : null, threshold_good: cellThresh.good, threshold_watch: cellThresh.watch };
    });
    return json(res, result);
  }

  // Import
  if (url === '/api/import/data' && method === 'POST') {
    const b = await parseBody(req);
    let added = { processes: 0, operators: 0, defect_types: 0 };
    const cells = readData('cells');
    const floors = readData('floors');

    if (b.processes && Array.isArray(b.processes)) {
      const procs = readData('processes');
      b.processes.forEach(row => {
        const [floorName, cellName, code, name] = row;
        if (!cellName || !name) return;
        const floor = floors.find(f => f.name.toLowerCase() === String(floorName).toLowerCase());
        const cell = cells.find(c => c.name.toLowerCase() === String(cellName).toLowerCase() && (!floor || c.floor_id === floor.id));
        if (!cell) return;
        if (procs.find(p => p.cell_id === cell.id && p.process_code === String(code))) return;
        procs.push({ id: uid(), process_code: String(code), process_name: String(name), cell_id: cell.id, product_id: null, created_at: new Date().toISOString() });
        added.processes++;
      });
      writeData('processes', procs);
    }

    if (b.operators && Array.isArray(b.operators)) {
      const ops = readData('operators');
      b.operators.forEach(op => {
        const cell = cells.find(c => c.name.toLowerCase() === String(op.cell || '').toLowerCase());
        if (!cell) return;
        if (ops.find(o => o.employee_code === op.employee_code && o.cell_id === cell.id)) return;
        ops.push({ id: uid(), name: op.name, employee_code: op.employee_code || '', cell_id: cell.id, shift: op.shift || 'A', role: op.role || 'Worker', active: true, created_at: new Date().toISOString() });
        added.operators++;
      });
      writeData('operators', ops);
    }

    if (b.defects && Array.isArray(b.defects)) {
      const dts = readData('defect_types');
      b.defects.forEach(row => {
        const [rm, ip] = row;
        if (rm && !dts.find(d => d.name.toLowerCase() === String(rm).toLowerCase())) { dts.push({ id: uid(), name: String(rm), category: 'raw_material' }); added.defect_types++; }
        if (ip && !dts.find(d => d.name.toLowerCase() === String(ip).toLowerCase())) { dts.push({ id: uid(), name: String(ip), category: 'in_process' }); added.defect_types++; }
      });
      writeData('defect_types', dts);
    }

    return json(res, { ok: true, added });
  }

  // Serve frontend
  if (!url.startsWith('/api')) {
    try {
      const content = fs.readFileSync(FRONTEND_FILE);
      cors(res); res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(content);
    } catch { res.writeHead(404); return res.end('Frontend not found'); }
  }

  err(res, 'Not found', 404);
});

server.listen(PORT, () => {
  console.log(`\n🏭 TYNOR DEFECT MONITOR`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`   http://localhost:${PORT}`);
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━\n`);
});
