/* ═══════════════════════════════════════════════════
   BizJet Architecture — Shared Diagram Engine
   ═══════════════════════════════════════════════════ */

/* ── Navigation ──────────────────────────────────── */
function renderNav(activeTabId) {
  const tabs = [
    { id: 'system-overview', label: 'System Overview', href: 'system-overview.html' },
    { id: 'backend', label: 'Backend', href: 'backend.html' },
    { id: 'frontend', label: 'Frontend', href: 'frontend.html' },
    { id: 'auth', label: 'Auth & Security', href: 'auth.html' },
    { id: 'data-flow', label: 'Data Flow', href: 'data-flow.html' },
    { id: 'infrastructure', label: 'Infrastructure', href: 'infrastructure.html' },
    { id: 'ai-architecture', label: 'AI Architecture', href: 'ai-architecture.html' },
    { id: 'evaluation', label: 'Evaluation', href: 'evaluation.html' },
    { id: 'self-learning', label: 'Self-Learning', href: 'self-learning.html' },
  ];
  const nav = document.getElementById('navTabs');
  if (!nav) return;
  tabs.forEach(t => {
    const a = document.createElement('a');
    a.className = 'nav-tab' + (t.id === activeTabId ? ' active' : '');
    a.href = t.href;
    a.textContent = t.label;
    nav.appendChild(a);
  });
}

/* ── Pan & Zoom Engine ───────────────────────────── */
let _viewport, _canvas, _badge, _tip;
let s, px, py, drag = false, ds = {}, didDrag = false;

function initDiagram(config) {
  config = config || {};
  _viewport = document.getElementById(config.viewportId || 'viewport');
  _canvas   = document.getElementById(config.canvasId || 'canvas');
  _badge    = document.getElementById(config.badgeId || 'zoomBadge');
  _tip      = document.getElementById(config.tooltipId || 'tooltip');

  s  = config.initialScale || 0.68;
  px = config.initialX || 20;
  py = config.initialY || -10;

  function apply() {
    _canvas.style.transform = `translate(${px}px,${py}px) scale(${s})`;
    _badge.textContent = Math.round(s * 100) + '%';
  }

  _viewport.addEventListener('mousedown', e => {
    drag = true; didDrag = false;
    ds = { x: e.clientX - px, y: e.clientY - py };
  });
  window.addEventListener('mousemove', e => {
    if (!drag) return;
    const dx = Math.abs(e.clientX - (ds.x + px));
    const dy = Math.abs(e.clientY - (ds.y + py));
    if (dx > 3 || dy > 3) didDrag = true;
    px = e.clientX - ds.x; py = e.clientY - ds.y;
    apply();
  });
  window.addEventListener('mouseup', () => drag = false);
  _viewport.addEventListener('wheel', e => {
    e.preventDefault();
    const r = _viewport.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top, os = s;
    s = Math.max(0.15, Math.min(2.5, s * (e.deltaY > 0 ? 0.93 : 1.07)));
    px = mx - (mx - px) * (s / os); py = my - (my - py) * (s / os);
    apply();
  }, { passive: false });

  function resetView() {
    s = config.initialScale || 0.68;
    px = config.initialX || 20;
    py = config.initialY || -10;
    apply();
    clearSelection();
  }
  function fitAll() {
    s = (config.fitScale || config.initialScale || 0.58);
    px = config.fitX || 40;
    py = config.fitY || 0;
    apply();
  }

  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === '0') resetView();
    if (e.key === 'f') fitAll();
    if (e.key === 'Escape') clearSelection();
  });

  apply();

  return { resetView, fitAll, apply, getDidDrag: () => didDrag };
}

/* ── Tooltips ────────────────────────────────────── */
function initTooltips() {
  const tip = _tip || document.getElementById('tooltip');
  if (!tip) return;

  document.querySelectorAll('[data-tip]').forEach(el => {
    el.style.cursor = 'pointer';
    el.addEventListener('mouseenter', e => {
      const [main, sub] = el.getAttribute('data-tip').split('|');
      const title = el.querySelector('.box-title')?.textContent || '';
      tip.innerHTML = `<b>${title}</b><span>${main}</span>${sub ? `<span>${sub}</span>` : ''}`;
      tip.style.display = 'block';
      positionTip(e);
    });
    el.addEventListener('mousemove', positionTip);
    el.addEventListener('mouseleave', () => tip.style.display = 'none');
  });

  function positionTip(e) {
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.min(e.clientX + 14, innerWidth - r.width - 16) + 'px';
    tip.style.top  = Math.max(e.clientY - r.height - 8, 8) + 'px';
  }
}

/* ── Edge Registry & SVG Drawing ─────────────────── */
const edgeRegistry = [];

function bc(el) { const l=parseFloat(el.style.left),t=parseFloat(el.style.top); return {x:l+el.offsetWidth/2, y:t+el.offsetHeight}; }
function tc(el) { const l=parseFloat(el.style.left),t=parseFloat(el.style.top); return {x:l+el.offsetWidth/2, y:t}; }
function rc(el) { const l=parseFloat(el.style.left),t=parseFloat(el.style.top); return {x:l+el.offsetWidth, y:t+el.offsetHeight/2}; }
function lc(el) { const l=parseFloat(el.style.left),t=parseFloat(el.style.top); return {x:l, y:t+el.offsetHeight/2}; }

function makePath(svg, f, t, col, dash) {
  const p = document.createElementNS('http://www.w3.org/2000/svg','path');
  const dx=t.x-f.x, dy=t.y-f.y;
  if (Math.abs(dy) < 8 && Math.abs(dx) > 8) {
    // Horizontal path
    p.setAttribute('d',`M${f.x} ${f.y}C${f.x+dx*.4} ${f.y},${t.x-dx*.4} ${t.y},${t.x} ${t.y}`);
  } else if (Math.abs(dx) < 8) {
    p.setAttribute('d',`M${f.x} ${f.y}L${t.x} ${t.y}`);
  } else {
    p.setAttribute('d',`M${f.x} ${f.y}C${f.x} ${f.y+dy*.4},${t.x} ${t.y-dy*.4},${t.x} ${t.y}`);
  }
  p.setAttribute('stroke', col);
  p.setAttribute('class', 'conn' + (dash ? ' conn-dash' : ''));
  svg.appendChild(p);
  return p;
}

function makeArrowhead(svg, f, t, col) {
  const a = Math.atan2(t.y-f.y, t.x-f.x), sz=6;
  const tri = document.createElementNS('http://www.w3.org/2000/svg','polygon');
  tri.setAttribute('points',`${t.x},${t.y} ${t.x-sz*Math.cos(a-.4)},${t.y-sz*Math.sin(a-.4)} ${t.x-sz*Math.cos(a+.4)},${t.y-sz*Math.sin(a+.4)}`);
  tri.setAttribute('fill',col); tri.setAttribute('opacity','0.35');
  svg.appendChild(tri);
  return tri;
}

function drawArrow(svg, fromId, toId, fPt, tPt, col, dash) {
  const pathEl = makePath(svg, fPt, tPt, col, dash);
  const arrowEl = makeArrowhead(svg, fPt, tPt, col);
  edgeRegistry.push({ fromId, toId, pathEl, arrowEl });
}

function drawLine(svg, fromId, toId, fPt, tPt, col, dash) {
  const pathEl = makePath(svg, fPt, tPt, col, dash);
  edgeRegistry.push({ fromId, toId, pathEl, arrowEl: null });
}

/* ── Interactive Selection ───────────────────────── */
let selectedId = null;

function getConnectedIds(nodeId) {
  const connected = new Set();
  connected.add(nodeId);
  edgeRegistry.forEach(e => {
    if (e.fromId === nodeId) connected.add(e.toId);
    if (e.toId === nodeId) connected.add(e.fromId);
  });
  return connected;
}

function selectNode(nodeId) {
  if (selectedId === nodeId) { clearSelection(); return; }
  selectedId = nodeId;

  const connected = getConnectedIds(nodeId);

  document.querySelectorAll('.box[id]').forEach(el => {
    el.classList.remove('dimmed', 'highlighted', 'selected');
    if (el.id === nodeId) {
      el.classList.add('selected');
    } else if (connected.has(el.id)) {
      el.classList.add('highlighted');
    } else {
      el.classList.add('dimmed');
    }
  });

  edgeRegistry.forEach(e => {
    const isConn = (e.fromId === nodeId || e.toId === nodeId);
    e.pathEl.classList.remove('dimmed', 'highlighted');
    if (isConn) {
      e.pathEl.classList.add('highlighted');
    } else {
      e.pathEl.classList.add('dimmed');
    }
    if (e.arrowEl) {
      e.arrowEl.classList.remove('dimmed', 'highlighted');
      if (isConn) e.arrowEl.classList.add('highlighted');
      else e.arrowEl.classList.add('dimmed');
    }
  });
}

function clearSelection() {
  selectedId = null;
  document.querySelectorAll('.box[id]').forEach(el => {
    el.classList.remove('dimmed', 'highlighted', 'selected');
  });
  edgeRegistry.forEach(e => {
    e.pathEl.classList.remove('dimmed', 'highlighted');
    if (e.arrowEl) e.arrowEl.classList.remove('dimmed', 'highlighted');
  });
}

function initSelection() {
  document.querySelectorAll('.box[id]').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      if (didDrag) return;
      selectNode(el.id);
    });
  });

  const vp = _viewport || document.getElementById('viewport');
  const cv = _canvas || document.getElementById('canvas');
  vp.addEventListener('click', e => {
    if (didDrag) return;
    if (e.target === vp || e.target === cv || e.target.tagName === 'svg') {
      clearSelection();
    }
  });
}
