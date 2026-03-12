/* ═══════════════════════════════════════════════
   CLEAN-KA UPA — app.js  v2.0
   Validación @upatlautla.edu.mx, horarios docente,
   notificaciones push reales, alerts personalizadas
═══════════════════════════════════════════════ */

/* ── ESTADO GLOBAL ── */
let CU = null;           // Current User
let selSId = null;       // Salon seleccionado para cambio estado
let selE = null;         // Estado elegido
let rpFoto = null;       // Foto del reporte
let rtab = 'mis';        // Tab activo en reportes
let sDel = null;         // Salon a eliminar
let pushTimer = null;

/* ── CONSTANTES ── */
const DOMAIN_ESCOLAR = '@upatlautla.edu.mx';
const RL = { admin: 'Administrador', maestro: 'Maestro', alumno: 'Alumno', intendencia: 'Intendencia' };
const RCH = { admin: 'rc-a', maestro: 'rc-m', alumno: 'rc-al', intendencia: 'rc-i' };
const EL = { limpio: '✅ Limpio', sucio: '🔴 Sucio', 'en-proceso': '🔄 En proceso', revisar: '🔍 Revisar' };
const ESC = { limpio: 'sl', sucio: 'ss', 'en-proceso': 'sp', revisar: 'sr' };
const ESB = { limpio: 'sbl', sucio: 'sbs', 'en-proceso': 'sbp', revisar: 'sbr' };
const EBCL = { limpio: 'ebl', sucio: 'ebs', 'en-proceso': 'ebp', revisar: 'ebr' };
const EC = { limpio: '#2563eb', sucio: '#ef4444', 'en-proceso': '#8b5cf6', revisar: '#0891b2' };
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const DIAS_FULL = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const HOY_IDX = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1; // 0=Lun

/* ── STORAGE ── */
const S = {
  get: (k, d = null) => { try { const v = localStorage.getItem(k); return v !== null ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del: (k) => { try { localStorage.removeItem(k); } catch {} }
};

/* ════════════════════════════════════════════
   INIT
════════════════════════════════════════════ */
window.addEventListener('DOMContentLoaded', () => {
  initSeedData();
  initOffline();
  regSW();
  const sess = S.get('session');
  if (sess) {
    const u = S.get('users', []).find(u => u.id === sess.id);
    if (u) { CU = u; launch(); return; }
  }
  showScr('sLogin');
});

function initSeedData() {
  if (!S.get('users')) {
    S.set('users', [
      { id: 'a0', nombre: 'Administrador UPA', email: 'admin@upatlautla.edu.mx', pass: 'admin123', rol: 'admin', grupo: null, horarios: [] },
      { id: 'm1', nombre: 'Profra. García López', email: 'garcia@upatlautla.edu.mx', pass: 'maestra1', rol: 'maestro', grupo: null,
        horarios: [
          { salonId: 's1', dias: [0, 2, 4], horaInicio: '07:00', horaFin: '09:00' },
          { salonId: 's3', dias: [1, 3], horaInicio: '09:00', horaFin: '11:00' }
        ]
      },
      { id: 'i1', nombre: 'Intendencia Martínez', email: 'limpieza@gmail.com', pass: 'limpieza1', rol: 'intendencia', grupo: null, horarios: [] },
      { id: 'al1', nombre: 'Juan Pérez', email: 'juan@upatlautla.edu.mx', pass: 'alumno1', rol: 'alumno', grupo: '1°A Ing. Sistemas', horarios: [] },
    ]);
  }
  if (!S.get('salones')) {
    S.set('salones', [
      { id: 's1', nombre: 'Salón A-101', grupo: '1°A Ing. Sistemas', edificio: 'Edificio A', estado: 'limpio', at: new Date().toISOString(), by: 'Sistema' },
      { id: 's2', nombre: 'Salón A-102', grupo: '2°B Contabilidad', edificio: 'Edificio A', estado: 'sucio', at: new Date().toISOString(), by: 'Sistema' },
      { id: 's3', nombre: 'Salón B-201', grupo: '3°A Administración', edificio: 'Edificio B', estado: 'en-proceso', at: new Date().toISOString(), by: 'Sistema' },
      { id: 's4', nombre: 'Salón B-202', grupo: '1°B Electrónica', edificio: 'Edificio B', estado: 'revisar', at: new Date().toISOString(), by: 'Sistema' },
    ]);
  }
  if (!S.get('reportes')) S.set('reportes', []);
  if (!S.get('notifs')) S.set('notifs', []);
}

function initOffline() {
  window.addEventListener('online', () => {
    document.getElementById('ofbar').classList.remove('on');
    showPushBanner('📶 Conexión restaurada', 'Los datos pendientes se sincronizaron.');
  });
  window.addEventListener('offline', () => {
    document.getElementById('ofbar').classList.add('on');
  });
  if (!navigator.onLine) document.getElementById('ofbar').classList.add('on');
}

/* ════════════════════════════════════════════
   SERVICE WORKER + NOTIFICACIONES PUSH
════════════════════════════════════════════ */
async function regSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('./sw.js');
    console.log('[SW] Registrado:', reg.scope);
    // Escuchar mensajes del SW
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data?.type === 'SYNC_DONE') toast('🔄 Datos sincronizados');
    });
  } catch (err) {
    console.warn('[SW] Error:', err);
  }
}

async function solicitarPermisoNotifs() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  const perm = await Notification.requestPermission();
  return perm === 'granted';
}

function dispararNotifNativa(titulo, cuerpo, icono = '🔔') {
  if (Notification.permission !== 'granted') return;
  try {
    // Intentar con SW (para móvil/background)
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then(reg => {
        reg.showNotification(titulo, {
          body: cuerpo,
          icon: './icon-192.png',
          badge: './icon-192.png',
          vibrate: [200, 100, 200, 100, 200],
          tag: 'cleankaupa-' + Date.now(),
          renotify: true
        });
      });
    } else {
      // Fallback directo
      new Notification(titulo, { body: cuerpo, icon: './icon-192.png', vibrate: [200, 100, 200] });
    }
  } catch (e) {
    console.warn('Notif error:', e);
  }
  // También mostrar banner in-app
  showPushBanner(icono + ' ' + titulo, cuerpo);
}

/* ════════════════════════════════════════════
   PANTALLAS
════════════════════════════════════════════ */
function showScr(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('show'));
  document.getElementById(id).classList.add('show');
}
function showLogin() { showScr('sLogin'); clI(['liU', 'liP']); clE(['liUE', 'liPE', 'liGE']); }
function showReg() { showScr('sReg'); fillGrReg(); clE(['rNE', 'rEE', 'rPE', 'rP2E', 'rRE', 'rGE']); }

/* ════════════════════════════════════════════
   LOGIN
════════════════════════════════════════════ */
function doLogin() {
  const usr = v('liU'), pas = v('liP');
  clE(['liUE', 'liPE', 'liGE']);
  if (!usr) { se('liUE', 'Ingresa tu usuario o correo'); return; }
  if (!pas) { se('liPE', 'Ingresa tu contraseña'); return; }
  const users = S.get('users', []);
  const u = users.find(u => (u.email === usr || u.nombre.toLowerCase() === usr.toLowerCase()) && u.pass === pas);
  if (!u) { se('liGE', 'Usuario o contraseña incorrectos ❌'); return; }
  CU = u; S.set('session', { id: u.id });
  launch();
}

/* ════════════════════════════════════════════
   REGISTRO
════════════════════════════════════════════ */
function onRC() {
  const rol = v('rRol');
  document.getElementById('rGW').style.display = rol === 'alumno' ? 'block' : 'none';
  // Hint de correo
  const hint = document.getElementById('emailHint');
  if (rol === 'alumno' || rol === 'maestro') {
    hint.textContent = '⚠️ Debes usar correo institucional: ' + DOMAIN_ESCOLAR;
    hint.style.display = 'block';
  } else {
    hint.style.display = 'none';
  }
}

function fillGrReg() {
  const sel = document.getElementById('rG');
  sel.innerHTML = '<option value="">-- Selecciona grupo --</option>';
  S.get('salones', []).forEach(s => {
    const o = document.createElement('option');
    o.value = s.grupo; o.textContent = s.grupo + ' (' + s.nombre + ')';
    sel.appendChild(o);
  });
}

function doReg() {
  const nom = v('rN'), em = v('rE'), pas = v('rP'), pas2 = v('rP2'), rol = v('rRol'), grp = v('rG');
  clE(['rNE', 'rEE', 'rPE', 'rP2E', 'rRE', 'rGE']);
  let ok = true;
  if (!nom) { se('rNE', 'Ingresa tu nombre completo'); ok = false; }
  if (!em || !em.includes('@')) { se('rEE', 'Correo inválido'); ok = false; }
  else if ((rol === 'alumno' || rol === 'maestro') && !em.endsWith(DOMAIN_ESCOLAR)) {
    se('rEE', 'Maestros y alumnos deben usar ' + DOMAIN_ESCOLAR); ok = false;
  }
  if (pas.length < 6) { se('rPE', 'Mínimo 6 caracteres'); ok = false; }
  if (pas !== pas2) { se('rP2E', 'Las contraseñas no coinciden'); ok = false; }
  if (!rol) { se('rRE', 'Selecciona tu rol'); ok = false; }
  if (rol === 'alumno' && !grp) { se('rGE', 'Selecciona tu grupo'); ok = false; }
  if (!ok) return;
  const users = S.get('users', []);
  if (users.find(u => u.email === em)) { se('rEE', 'Este correo ya está registrado'); return; }
  const nu = { id: 'u' + Date.now(), nombre: nom, email: em, pass: pas, rol, grupo: rol === 'alumno' ? grp : null, horarios: [] };
  users.push(nu); S.set('users', users);
  CU = nu; S.set('session', { id: nu.id });
  showAlert({ tipo: 'success', titulo: '¡Bienvenido/a!', msg: 'Tu cuenta fue creada correctamente.\nYa puedes usar Clean-Ka UPA.', btnOk: 'Comenzar', onOk: launch });
}

/* ════════════════════════════════════════════
   LAUNCH APP
════════════════════════════════════════════ */
function launch() {
  showScr('screenApp');
  document.getElementById('tbU').textContent = CU.nombre + ' · ' + RL[CU.rol];
  if (['admin', 'maestro', 'intendencia'].includes(CU.rol)) {
    document.getElementById('tT').style.display = 'flex';
  }
  loadLogo(); updNdot();
  // Solicitar permisos de notificación al entrar
  solicitarPermisoNotifs().then(granted => {
    if (granted) toast('🔔 Notificaciones activadas');
  });
  goP('home');
}

/* ════════════════════════════════════════════
   NAVEGACIÓN
════════════════════════════════════════════ */
const PGS = { home: 'pH', reportes: 'pR', notifs: 'pN', perfil: 'pP' };
const BNS = { home: 'bn0', reportes: 'bn1', notifs: 'bn2', perfil: 'bn3' };

function goP(p) {
  Object.values(PGS).forEach(id => { const e = document.getElementById(id); if (e) e.classList.remove('show'); });
  Object.values(BNS).forEach(id => { const e = document.getElementById(id); if (e) e.classList.remove('act'); });
  const pg = document.getElementById(PGS[p]); if (pg) { pg.classList.add('show'); pg.scrollTop = 0; }
  const bn = document.getElementById(BNS[p]); if (bn) bn.classList.add('act');
  if (p === 'home') rndS();
  if (p === 'reportes') rndR();
  if (p === 'notifs') rndN();
  if (p === 'perfil') { rndP(); loadLogo(); }
}

/* ════════════════════════════════════════════
   SALONES
════════════════════════════════════════════ */
function rndS() {
  let sal = S.get('salones', []);
  document.getElementById('hN').textContent = CU.nombre.split(' ')[0];
  document.getElementById('hR').textContent = RL[CU.rol];

  if (CU.rol === 'alumno') {
    sal = sal.filter(s => s.grupo === CU.grupo);
    document.getElementById('sSub').textContent = 'Tu salón: ' + (CU.grupo || '—');
  } else if (CU.rol === 'maestro') {
    // Maestro: mostrar todos, resaltar los de hoy
    const hoy = getSalonesHoy();
    document.getElementById('sSub').textContent = 'Hoy te toca: ' + (hoy.length ? hoy.map(h => h.nombre).join(', ') : 'ningún salón');
  } else {
    document.getElementById('sSub').textContent = 'Estado actual · ' + sal.length + ' salones';
  }

  const g = document.getElementById('sG');
  if (!sal.length) {
    g.innerHTML = '<div class="empty" style="grid-column:1/-1"><svg width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg><p>' + (CU.rol === 'alumno' ? 'Tu grupo no tiene salón asignado' : 'Sin salones registrados') + '</p></div>';
    return;
  }
  const salonesHoyIds = getSalonesHoy().map(h => h.salonId);
  g.innerHTML = sal.map(s => {
    const d = new Date(s.at);
    const h = d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    const f = d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
    const esHoy = CU.rol === 'maestro' && salonesHoyIds.includes(s.id);
    return `<div class="sc ${ESC[s.estado]}" onclick="openS('${s.id}')" style="${esHoy ? 'box-shadow:0 0 0 3px #2563eb,0 4px 20px rgba(37,99,235,.2);' : ''}">
      ${esHoy ? '<div style="font-size:.65rem;font-weight:900;color:var(--g2);margin-bottom:4px;">📅 HOY</div>' : ''}
      <div class="sc-n">${s.nombre}</div>
      <div class="sc-g">${s.grupo}</div>
      <span class="sb ${ESB[s.estado]}">${EL[s.estado]}</span>
      <div class="sc-m">🕐 ${h} · ${f}<br>👤 ${s.by || '—'}</div>
    </div>`;
  }).join('');
}

function getSalonesHoy() {
  if (!CU || CU.rol !== 'maestro') return [];
  const sal = S.get('salones', []);
  return (CU.horarios || [])
    .filter(h => h.dias.includes(HOY_IDX))
    .map(h => { const s = sal.find(s => s.id === h.salonId); return s ? { ...h, nombre: s.nombre } : null; })
    .filter(Boolean);
}

/* ════════════════════════════════════════════
   MODAL SALON — CAMBIO ESTADO
════════════════════════════════════════════ */
function openS(id) {
  const salones = S.get('salones', []);
  const s = salones.find(s => s.id === id);
  if (!s) return;
  if (CU.rol === 'alumno' && s.grupo !== CU.grupo) {
    showAlert({ tipo: 'warn', titulo: 'Sin permiso', msg: 'Solo puedes modificar el estado del salón de tu propio grupo.' });
    return;
  }
  // Maestro: solo sus salones
  if (CU.rol === 'maestro') {
    const misSalones = (CU.horarios || []).map(h => h.salonId);
    if (!misSalones.includes(id)) {
      showAlert({ tipo: 'warn', titulo: 'Sin permiso', msg: 'Solo puedes modificar los salones que tienes asignados en tu horario.' });
      return;
    }
  }
  selSId = id; selE = s.estado;
  document.getElementById('mST').textContent = '🏫 ' + s.nombre;
  document.getElementById('mSS').textContent = s.grupo + ' · ' + s.edificio;
  document.getElementById('mSA').innerHTML = 'Estado actual: <span class="sb ' + ESB[s.estado] + '" style="font-size:.73rem;">' + EL[s.estado] + '</span>';
  document.querySelectorAll('.eb').forEach(b => b.classList.remove('sel'));
  document.querySelector('.' + EBCL[s.estado])?.classList.add('sel');
  openM('mS');
}

function pickE(e) {
  selE = e;
  document.querySelectorAll('.eb').forEach(b => b.classList.remove('sel'));
  document.querySelector('.' + EBCL[e])?.classList.add('sel');
}

function saveE() {
  if (!selE || !selSId) return;
  const sal = S.get('salones', []);
  const idx = sal.findIndex(s => s.id === selSId);
  if (idx < 0) return;
  const prev = sal[idx].estado;
  sal[idx].estado = selE; sal[idx].at = new Date().toISOString(); sal[idx].by = CU.nombre;
  S.set('salones', sal);
  if (prev !== selE) pushN(sal[idx], prev, selE);
  closeM('mS'); rndS();
  toast('✅ Estado: ' + EL[selE]);
}

/* ════════════════════════════════════════════
   NOTIFICACIONES
════════════════════════════════════════════ */
function pushN(salon, prev, nuevo) {
  const notifs = S.get('notifs', []);
  const entry = { id: 'n' + Date.now(), salon: salon.nombre, salonId: salon.id, grupo: salon.grupo, prev, nuevo, by: CU.nombre, at: new Date().toISOString() };
  notifs.unshift(entry);
  if (notifs.length > 100) notifs.pop();
  S.set('notifs', notifs);
  updNdot();

  // Disparar notificación nativa a usuarios relevantes
  enviarNotifARelevantes(salon, prev, nuevo);
}

function enviarNotifARelevantes(salon, prev, nuevo) {
  const titulo = '🏫 ' + salon.nombre + ' — ' + EL[nuevo];
  const cuerpo = EL[prev] + ' → ' + EL[nuevo] + '\nActualizado por: ' + CU.nombre;

  // Todos los usuarios que deben recibir
  const users = S.get('users', []);
  const relevantes = users.filter(u => {
    if (u.id === CU.id) return false; // No notificar al que hizo el cambio
    if (u.rol === 'intendencia') return true; // Intendencia recibe todo
    if (u.rol === 'admin') return true;
    if (u.rol === 'maestro') {
      // Solo si el salón está en sus horarios Y es hoy
      return (u.horarios || []).some(h => h.salonId === salon.id && h.dias.includes(HOY_IDX));
    }
    if (u.rol === 'alumno') {
      return u.grupo === salon.grupo; // Solo alumnos del grupo
    }
    return false;
  });

  // Como es cliente-side, disparamos la notificación si el usuario actual es relevante
  // (en producción real se haría desde un servidor)
  const yoSoyRelevante = relevantes.find(u => u.id === CU.id);
  // Disparar siempre la notificación in-app (banner) para el usuario actual si no fue él
  // y para simular notificaciones a otros, guardamos en sus "bandejas"
  dispararNotifNativa(titulo, cuerpo);

  // Guardar en bandeja individual de cada usuario relevante
  relevantes.forEach(u => {
    const key = 'notifs_' + u.id;
    const userNotifs = S.get(key, []);
    userNotifs.unshift({ id: 'n' + Date.now() + u.id, salon: salon.nombre, grupo: salon.grupo, prev, nuevo, by: CU.nombre, at: new Date().toISOString() });
    if (userNotifs.length > 50) userNotifs.pop();
    S.set(key, userNotifs);
  });
}

function updNdot() {
  const key = 'notifs_' + (CU?.id || '');
  const n = S.get('notifs', []).length;
  const personal = S.get(key, []).length;
  const total = Math.max(n, personal);
  document.getElementById('ndot').style.display = total > 0 ? 'block' : 'none';
}

function clrN() {
  showAlert({
    tipo: 'warn', titulo: 'Limpiar notificaciones',
    msg: '¿Estás seguro de eliminar todas las notificaciones?',
    btnOk: 'Sí, limpiar', btnCancel: 'No',
    onOk: () => {
      S.set('notifs', []);
      S.set('notifs_' + CU.id, []);
      updNdot(); rndN(); toast('🗑 Notificaciones eliminadas');
    }
  });
}

function rndN() {
  // Combinar notificaciones globales + personales
  const global = S.get('notifs', []);
  const personal = S.get('notifs_' + CU.id, []);
  // Merge sin duplicados por id
  const all = [...global, ...personal].filter((v, i, a) => a.findIndex(t => t.id === v.id) === i);
  all.sort((a, b) => new Date(b.at) - new Date(a.at));

  const list = document.getElementById('nL');
  if (!all.length) { list.innerHTML = '<div class="empty"><svg width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg><p>Sin notificaciones</p></div>'; return; }
  const NC = { limpio: '', sucio: 'ns', 'en-proceso': 'np', revisar: 'nr' };
  list.innerHTML = all.map(ni => {
    const d = new Date(ni.at);
    const str = d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    return `<div class="ncard ${NC[ni.nuevo] || ''}">
      <div style="font-weight:900;font-size:.9rem;">🏫 ${ni.salon}</div>
      <div style="font-size:.8rem;color:#475569;margin:4px 0;">${ni.grupo}<br>${EL[ni.prev]} → ${EL[ni.nuevo]}</div>
      <div style="font-size:.7rem;color:var(--gm);font-weight:700;">👤 ${ni.by} · 🕐 ${str}</div>
    </div>`;
  }).join('');
}

/* ════════════════════════════════════════════
   REPORTES
════════════════════════════════════════════ */
function swRT(t) {
  rtab = t;
  document.getElementById('tM').classList.toggle('act', t === 'mis');
  document.getElementById('tT').classList.toggle('act', t === 'todos');
  rndR();
}

function rndR() {
  let rps = S.get('reportes', []);
  const pvt = ['admin', 'maestro', 'intendencia'].includes(CU.rol);
  if (rtab === 'mis') rps = rps.filter(r => r.uid === CU.id);
  const list = document.getElementById('rL');
  if (!rps.length) { list.innerHTML = '<div class="empty"><svg width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.2" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg><p>Sin reportes aún</p></div>'; return; }
  list.innerHTML = rps.map(r => {
    const d = new Date(r.at);
    const ds = d.toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' });
    const ts = d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
    const mio = r.uid === CU.id;
    const pv = pvt || mio;
    const bc = mio ? '#f59e0b' : '#2563eb';
    return `<div class="rcard" style="border-left-color:${bc}">
      <div class="rh"><div class="rs">🏫 ${r.sN}</div><div class="rd">${ds}<br>${ts}</div></div>
      ${pv
        ? `<div class="rdesc">${r.desc}</div>${r.foto ? `<img src="${r.foto}" class="rfoto" onclick="openImg('${r.foto}')" alt="">` : ''}
           <div class="rfooter"><div class="rautor">👤 ${r.aN}</div><span class="rc ${RCH[r.rol]}">${RL[r.rol]}</span>${r.grp ? `<span style="font-size:.7rem;color:var(--gm);font-weight:700;">· ${r.grp}</span>` : ''}</div>`
        : `<div class="pvbox">👁 Reporte enviado el ${ds} a las ${ts}</div>`
      }</div>`;
  }).join('');
}

function openRM() {
  const sal = S.get('salones', []);
  const sel = document.getElementById('rpS');
  sel.innerHTML = '<option value="">-- Selecciona salón --</option>';
  const lista = CU.rol === 'alumno' ? sal.filter(s => s.grupo === CU.grupo) : sal;
  if (!lista.length) { showAlert({ tipo: 'warn', titulo: 'Sin salones', msg: CU.rol === 'alumno' ? 'No tienes un salón asignado.' : 'No hay salones registrados.' }); return; }
  lista.forEach(s => { const o = document.createElement('option'); o.value = s.id; o.textContent = s.nombre + ' · ' + s.grupo; sel.appendChild(o); });
  document.getElementById('rpD').value = '';
  document.getElementById('rpFP').style.display = 'none';
  rpFoto = null; clE(['rpSE', 'rpDE']); openM('mRP');
}

function hFoto(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = ev => { rpFoto = ev.target.result; const p = document.getElementById('rpFP'); p.src = rpFoto; p.style.display = 'block'; };
  r.readAsDataURL(f);
}

function saveRP() {
  const sid = v('rpS'), desc = v('rpD'); clE(['rpSE', 'rpDE']);
  let ok = true;
  if (!sid) { se('rpSE', 'Selecciona un salón'); ok = false; }
  if (!desc) { se('rpDE', 'Escribe una descripción'); ok = false; }
  if (!ok) return;
  const s = S.get('salones', []).find(s => s.id === sid);
  const rps = S.get('reportes', []);
  rps.unshift({ id: 'r' + Date.now(), sid, sN: s.nombre, grp: s.grupo, desc, foto: rpFoto || null, uid: CU.id, aN: CU.nombre, rol: CU.rol, at: new Date().toISOString() });
  S.set('reportes', rps);
  closeM('mRP');
  showAlert({ tipo: 'success', titulo: 'Reporte enviado', msg: 'Tu reporte fue registrado correctamente con fecha y hora.', btnOk: 'OK' });
  rndR();
}

/* ════════════════════════════════════════════
   PERFIL
════════════════════════════════════════════ */
function rndP() {
  const av = CU.nombre.charAt(0).toUpperCase();
  document.getElementById('pAv').textContent = av;
  document.getElementById('pNm').textContent = CU.nombre;
  document.getElementById('pRl').textContent = RL[CU.rol];
  document.getElementById('piN').textContent = CU.nombre;
  document.getElementById('piE').textContent = CU.email;
  document.getElementById('piR').textContent = RL[CU.rol];
  if (CU.grupo) { document.getElementById('piGR').style.display = 'flex'; document.getElementById('piG').textContent = CU.grupo; }
  if (CU.rol === 'admin') { document.getElementById('adS').style.display = 'block'; rndAdS(); rndAdU(); }
  if (CU.rol === 'maestro') { document.getElementById('horarioSection').style.display = 'block'; rndHorarios(); }
}

/* ════════════════════════════════════════════
   HORARIOS DOCENTE
════════════════════════════════════════════ */
let horEditing = null; // { salonId, dias, horaInicio, horaFin } o null (nuevo)
let horDiasSel = [];

function rndHorarios() {
  const salones = S.get('salones', []);
  const list = document.getElementById('horarioList');
  const horarios = CU.horarios || [];
  if (!horarios.length) {
    list.innerHTML = '<div class="empty" style="padding:24px 16px;"><p>Aún no tienes salones en tu horario</p></div>';
    return;
  }
  list.innerHTML = horarios.map((h, idx) => {
    const s = salones.find(s => s.id === h.salonId);
    if (!s) return '';
    const diasStr = h.dias.map(d => DIAS[d]).join(', ');
    return `<div class="horario-card">
      <div class="horario-head">
        <div>
          <div class="horario-salon">${s.nombre}</div>
          <div class="horario-dia">${s.grupo}</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button onclick="editHorario(${idx})" style="background:rgba(255,255,255,.2);color:white;padding:5px 10px;border-radius:10px;font-size:.72rem;font-weight:800;cursor:pointer;">Editar</button>
          <button onclick="delHorario(${idx})" style="background:rgba(239,68,68,.3);color:white;padding:5px 10px;border-radius:10px;font-size:.72rem;font-weight:800;cursor:pointer;">✕</button>
        </div>
      </div>
      <div class="horario-body">
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
          ${h.dias.map(d => `<span class="dia-chip ${d === HOY_IDX ? 'hoy' : ''}">${DIAS_FULL[d]}</span>`).join('')}
        </div>
        <div style="font-size:.82rem;color:var(--gm);font-weight:700;">🕐 ${h.horaInicio} – ${h.horaFin}</div>
      </div>
    </div>`;
  }).join('');
}

function openAddHorario() {
  horEditing = null; horDiasSel = [];
  const salones = S.get('salones', []);
  if (!salones.length) { showAlert({ tipo: 'warn', titulo: 'Sin salones', msg: 'El administrador aún no ha registrado salones.' }); return; }
  const sel = document.getElementById('hSalonSel');
  sel.innerHTML = '<option value="">-- Selecciona salón --</option>';
  salones.forEach(s => { const o = document.createElement('option'); o.value = s.id; o.textContent = s.nombre + ' · ' + s.grupo; sel.appendChild(o); });
  document.getElementById('hInicio').value = '07:00';
  document.getElementById('hFin').value = '09:00';
  renderDiasBtns();
  clE(['hSalonE', 'hDiasE']);
  openM('mHorario');
}

function editHorario(idx) {
  horEditing = idx;
  const h = CU.horarios[idx];
  horDiasSel = [...h.dias];
  const salones = S.get('salones', []);
  const sel = document.getElementById('hSalonSel');
  sel.innerHTML = '<option value="">-- Selecciona salón --</option>';
  salones.forEach(s => { const o = document.createElement('option'); o.value = s.id; o.textContent = s.nombre + ' · ' + s.grupo; sel.appendChild(o); });
  sel.value = h.salonId;
  document.getElementById('hInicio').value = h.horaInicio;
  document.getElementById('hFin').value = h.horaFin;
  renderDiasBtns();
  openM('mHorario');
}

function toggleDia(d) {
  const i = horDiasSel.indexOf(d);
  if (i >= 0) horDiasSel.splice(i, 1); else horDiasSel.push(d);
  renderDiasBtns();
}

function renderDiasBtns() {
  document.getElementById('diasBtns').innerHTML = DIAS.map((d, i) =>
    `<button class="dia-sel ${horDiasSel.includes(i) ? 'act' : ''}" onclick="toggleDia(${i})">${d}</button>`
  ).join('');
}

function saveHorario() {
  const salonId = v('hSalonSel');
  const horaInicio = v('hInicio');
  const horaFin = v('hFin');
  clE(['hSalonE', 'hDiasE']);
  let ok = true;
  if (!salonId) { se('hSalonE', 'Selecciona un salón'); ok = false; }
  if (!horDiasSel.length) { se('hDiasE', 'Selecciona al menos un día'); ok = false; }
  if (!ok) return;

  const users = S.get('users', []);
  const idx = users.findIndex(u => u.id === CU.id);
  if (!users[idx].horarios) users[idx].horarios = [];

  const entry = { salonId, dias: [...horDiasSel].sort(), horaInicio, horaFin };
  if (horEditing !== null) {
    users[idx].horarios[horEditing] = entry;
  } else {
    users[idx].horarios.push(entry);
  }
  S.set('users', users);
  CU = users[idx];
  S.set('session', { id: CU.id });
  closeM('mHorario');
  rndHorarios();
  toast('✅ Horario guardado');
}

function delHorario(idx) {
  showAlert({
    tipo: 'warn', titulo: 'Eliminar horario', msg: '¿Quitar este salón de tu horario?',
    btnOk: 'Sí, quitar', btnCancel: 'No',
    onOk: () => {
      const users = S.get('users', []);
      const ui = users.findIndex(u => u.id === CU.id);
      users[ui].horarios.splice(idx, 1);
      S.set('users', users); CU = users[ui];
      rndHorarios(); toast('🗑 Salón eliminado del horario');
    }
  });
}

/* ════════════════════════════════════════════
   LOGO
════════════════════════════════════════════ */
function upLogo(e) {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = ev => { S.set('logo', ev.target.result); loadLogo(); toast('✅ Logo actualizado'); };
  r.readAsDataURL(f);
}

function loadLogo() {
  const lg = S.get('logo'); if (!lg) return;
  const i = document.getElementById('lI'); i.src = lg; i.style.display = 'block'; document.getElementById('lD').style.display = 'none';
  const ti = document.getElementById('tbLI'); ti.src = lg; ti.style.display = 'block'; document.getElementById('tbLD').style.display = 'none';
  document.getElementById('hLW').innerHTML = `<img src="${lg}" style="width:100%;height:100%;border-radius:12px;object-fit:contain;background:rgba(255,255,255,.9);padding:3px;">`;
}

/* ════════════════════════════════════════════
   ADMIN — SALONES
════════════════════════════════════════════ */
function rndAdS() {
  const sal = S.get('salones', []);
  document.getElementById('adSL').innerHTML = sal.length ? sal.map(s =>
    `<div class="srow">
      <div style="width:34px;height:34px;border-radius:9px;background:var(--gl);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
        <svg width="17" height="17" fill="none" stroke="var(--g2)" stroke-width="2" viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
      </div>
      <div class="srin">
        <div class="srn">${s.nombre}</div>
        <div class="srs">${s.grupo} · ${s.edificio} · <b style="color:${EC[s.estado]}">${EL[s.estado]}</b></div>
      </div>
      <div class="dbtn" onclick="askDel('${s.id}','${s.nombre}')">
        <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
      </div>
    </div>`).join('') : '<div style="padding:14px 16px;color:var(--gm);font-size:.84rem;font-weight:700;">No hay salones.</div>';
}

function openAS() { clI(['asN', 'asGr', 'asEd']); clE(['asNE', 'asGrE']); openM('mAS'); }

function svAS() {
  const n = v('asN'), g = v('asGr'), ed = v('asEd') || 'Sin especificar';
  clE(['asNE', 'asGrE']); let ok = true;
  if (!n) { se('asNE', 'Ingresa el nombre'); ok = false; }
  if (!g) { se('asGrE', 'Ingresa el grupo'); ok = false; }
  if (!ok) return;
  const sal = S.get('salones', []);
  sal.push({ id: 's' + Date.now(), nombre: n, grupo: g, edificio: ed, estado: 'limpio', at: new Date().toISOString(), by: CU.nombre });
  S.set('salones', sal); closeM('mAS');
  showAlert({ tipo: 'success', titulo: 'Salón agregado', msg: '"' + n + '" fue agregado con estado Limpio.', btnOk: 'OK', onOk: () => { rndAdS(); rndS(); } });
}

function askDel(id, nom) {
  showAlert({
    tipo: 'danger', titulo: 'Eliminar salón',
    msg: '¿Eliminar "' + nom + '"?\nEsta acción no se puede deshacer.',
    btnOk: 'Sí, eliminar', btnCancel: 'Cancelar',
    onOk: () => {
      S.set('salones', S.get('salones', []).filter(s => s.id !== id));
      toast('🗑 Salón eliminado'); rndAdS(); rndS();
    }
  });
}

function rndAdU() {
  document.getElementById('adUL').innerHTML = S.get('users', []).map(u =>
    `<div class="urow">
      <div class="uav u${u.rol === 'admin' ? 'a' : u.rol === 'maestro' ? 'm' : u.rol === 'alumno' ? 'al' : 'i'}">${u.nombre.charAt(0)}</div>
      <div style="flex:1;min-width:0;">
        <div style="font-weight:900;font-size:.86rem;">${u.nombre}</div>
        <div style="font-size:.7rem;color:var(--gm);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
          ${u.email} <span class="rc ${RCH[u.rol]}">${RL[u.rol]}</span>${u.grupo ? ' · ' + u.grupo : ''}
        </div>
      </div>
    </div>`).join('');
}

/* ════════════════════════════════════════════
   IMAGEN
════════════════════════════════════════════ */
function openImg(src) { document.getElementById('mIMS').src = src; openM('mIM'); }

/* ════════════════════════════════════════════
   LOGOUT
════════════════════════════════════════════ */
function doLogout() {
  showAlert({
    tipo: 'warn', titulo: 'Cerrar sesión',
    msg: '¿Seguro que deseas cerrar sesión?',
    btnOk: 'Sí, salir', btnCancel: 'Cancelar',
    onOk: () => { CU = null; S.del('session'); showLogin(); }
  });
}

/* ════════════════════════════════════════════
   SISTEMA DE ALERTAS PERSONALIZADAS
════════════════════════════════════════════ */
let _alertCb = null;

function showAlert({ tipo = 'info', titulo, msg, btnOk = 'Aceptar', btnCancel = null, onOk = null }) {
  const iconos = { success: '✅', warn: '⚠️', danger: '🗑', info: 'ℹ️', error: '❌' };
  document.getElementById('alertIcon').textContent = iconos[tipo] || 'ℹ️';
  document.getElementById('alertTitle').textContent = titulo;
  document.getElementById('alertMsg').textContent = msg;
  document.getElementById('alertOk').textContent = btnOk;
  const box = document.getElementById('alertBox');
  box.className = 'alert-box ' + tipo;
  const cancelBtn = document.getElementById('alertCancel');
  if (btnCancel) { cancelBtn.textContent = btnCancel; cancelBtn.style.display = 'block'; }
  else cancelBtn.style.display = 'none';
  _alertCb = onOk;
  document.getElementById('alertOv').classList.add('show');
}

function alertOk() {
  document.getElementById('alertOv').classList.remove('show');
  if (_alertCb) { const cb = _alertCb; _alertCb = null; cb(); }
}
function alertCancel() { document.getElementById('alertOv').classList.remove('show'); _alertCb = null; }

/* ════════════════════════════════════════════
   PUSH BANNER IN-APP
════════════════════════════════════════════ */
function showPushBanner(titulo, cuerpo) {
  const b = document.getElementById('pushBanner');
  document.getElementById('pbTitle').textContent = titulo;
  document.getElementById('pbBody').textContent = cuerpo;
  b.classList.add('show');
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => b.classList.remove('show'), 4000);
}
function closePushBanner() { document.getElementById('pushBanner').classList.remove('show'); }

/* ════════════════════════════════════════════
   UTILS
════════════════════════════════════════════ */
function v(id) { return document.getElementById(id)?.value.trim() || ''; }
function se(id, m) { const e = document.getElementById(id); if (e) e.textContent = m; }
function clE(ids) { ids.forEach(id => { const e = document.getElementById(id); if (e) e.textContent = ''; }); }
function clI(ids) { ids.forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; }); }
function openM(id) { document.getElementById(id).classList.add('show'); }
function closeM(id) { document.getElementById(id).classList.remove('show'); }
function cM(id, e) { if (e.target === document.getElementById(id)) closeM(id); }
function sp(e) { e.stopPropagation(); }

let _tt = null;
function toast(m) {
  const el = document.getElementById('toast');
  el.textContent = m; el.classList.add('on');
  clearTimeout(_tt); _tt = setTimeout(() => el.classList.remove('on'), 2800);
}
