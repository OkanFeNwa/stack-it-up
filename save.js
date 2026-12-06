(function () {
  const newState = () => ({ points: 0, lv: {}, lang: null, muted: false });
  const serialize = (s) => JSON.stringify({ version: 1, state: s });

  function deserialize(text) {
    let o;
    try { o = JSON.parse(text); } catch { return { ok: false, error: 'json' }; }
    if (!o || o.version !== 1 || !o.state) return { ok: false, error: 'version' };
    const s = o.state;
    if (typeof s.points !== 'number' || !Number.isFinite(s.points) || typeof s.lv !== 'object' || !s.lv)
      return { ok: false, error: 'shape' };
    for (const v of Object.values(s.lv)) if (!Number.isInteger(v) || v < 0) return { ok: false, error: 'shape' };
    return { ok: true, state: s };
  }

  const api = { newState, serialize, deserialize };
  if (typeof module !== 'undefined') module.exports = api;
  if (typeof window !== 'undefined') window.TI = Object.assign(window.TI || {}, api);
})();
