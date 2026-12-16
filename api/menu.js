const KEY = 'srinivasa_menu';
function db() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}
async function redis(c, cmd) {
  const r = await fetch(c.url, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  if (!r.ok) throw new Error('Database error ' + r.status);
  return (await r.json()).result;
}
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const c = db();
  if (req.method === 'GET') {
    if (!c) return res.status(200).json({});
    try {
      const v = await redis(c, ['GET', KEY]);
      return res.status(200).json(v ? JSON.parse(v) : {});
    } catch (e) { return res.status(200).json({}); }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  const U = (process.env.ADMIN_USER || 'srinivasa bakery').toLowerCase();
  const P = process.env.ADMIN_PASS || 'Venkateshwara';
  const ok = String(b.user || '').trim().toLowerCase() === U && String(b.pass || '') === P;
  if (!ok) {
    await new Promise(r => setTimeout(r, 800));
    return res.status(401).json({ error: 'Incorrect admin name or password' });
  }
  if (b.action === 'login') return res.status(200).json({ ok: true });
  if (b.action === 'save') {
    if (!c) return res.status(500).json({ error: 'Database not connected yet. See setup steps.' });
    const d = b.data;
    if (!d || !Array.isArray(d.cats) || !d.info) return res.status(400).json({ error: 'Invalid menu data' });
    const s = JSON.stringify(d);
    if (s.length > 900000) return res.status(413).json({ error: 'Menu too large. Use fewer or smaller photos.' });
    try { await redis(c, ['SET', KEY, s]); return res.status(200).json({ ok: true }); }
    catch (e) { return res.status(500).json({ error: e.message }); }
  }
  return res.status(400).json({ error: 'Unknown action' });
};
