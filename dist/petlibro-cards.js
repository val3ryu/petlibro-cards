/*!
 * Petlibro Cards for Home Assistant
 * Friendly, app-style Lovelace cards for the jjjonesjr33/petlibro integration.
 *
 *   type: custom:petlibro-feeder-card     (Granary Smart Camera Feeder PLAF203)
 *   type: custom:petlibro-fountain-card   (Dockstream Smart Fountain PLWF106)
 *
 * No dependencies. Drop into /config/www/ and add as a dashboard resource.
 */

const PL_VERSION = "2.5.0";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Accepts a CSS colour (hex, rgb()/hsl(), name, var(--x)); returns "" for empty or unsafe values. */
const cssColor = (v) => {
  const x = String(v ?? "").trim();
  return x && /^[#a-zA-Z0-9(),.%\s\-]+$/.test(x) ? x : "";
};
const isNum = (v) => v !== null && v !== "" && !isNaN(parseFloat(v)) && isFinite(v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const UNAVAILABLE = ["unavailable", "unknown", "none", ""];

function wifiBars(dbm) {
  if (!isNum(dbm)) return 0;
  const v = parseFloat(dbm);
  if (v > 0) return clamp(Math.ceil(v / 25), 0, 4); // percentage style
  if (v >= -55) return 4;
  if (v >= -67) return 3;
  if (v >= -75) return 2;
  return 1;
}

function batteryIcon(pct, charging) {
  if (!isNum(pct)) return "mdi:battery-unknown";
  const p = clamp(Math.round(parseFloat(pct) / 10) * 10, 0, 100);
  if (charging) return p >= 100 ? "mdi:battery-charging-100" : `mdi:battery-charging-${Math.max(10, p)}`;
  if (p <= 10) return "mdi:battery-alert-variant-outline";
  if (p >= 100) return "mdi:battery";
  return `mdi:battery-${p}`;
}

function toMl(value, unit) {
  if (!isNum(value)) return null;
  const v = parseFloat(value);
  const u = String(unit || "ml").toLowerCase().replace(/\s|\./g, "");
  if (u === "l") return v * 1000;
  if (u === "floz" || u === "oz") return v * 29.5735;
  if (u === "cup" || u === "cups") return v * 236.588;
  if (u === "gal") return v * 3785.41;
  return v; // ml / mL
}

function fmtDuration(seconds) {
  if (!isNum(seconds)) return "—";
  let s = Math.round(parseFloat(seconds));
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  if (h) return `${h} h ${m} min`;
  return s ? `${m} min ${s} s` : `${m} min`;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

/* ------------------------------------------------------------------ */
/* Shared styles                                                       */
/* ------------------------------------------------------------------ */

const BASE_CSS = `
  :host {
    --pl-ok: #22c55e;
    --pl-warn: #f59e0b;
    --pl-bad: #ef4444;
    --pl-bg: var(--pl-card-bg, var(--ha-card-background, var(--card-background-color, #fff)));
    --pl-accent-2: color-mix(in srgb, var(--pl-accent) 72%, #fff);
    --pl-icon: var(--pl-icon-c, var(--pl-accent));
    --pl-switch: var(--pl-switch-c, var(--pl-accent));
    --pl-title: var(--pl-title-c, var(--primary-text-color, #1f2937));
    --pl-text: var(--primary-text-color, #1f2937);
    --pl-muted: var(--secondary-text-color, #6b7280);
    --pl-tile: var(--pl-tile-c, var(--pl-bg));
    --pl-soft: var(--pl-section-bg, var(--pl-section-default, #f5f7f8));
    --pl-soft-2: color-mix(in srgb, var(--pl-accent) 16%, var(--pl-bg));
    --pl-line: color-mix(in srgb, var(--pl-text) 8%, transparent);
    display: block;
  }
  ha-card {
    background: var(--pl-bg);
    border-radius: var(--ha-card-border-radius, 24px);
    overflow: hidden;
    color: var(--pl-text);
    font-feature-settings: "tnum";
  }
  * { box-sizing: border-box; }
  button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; -webkit-tap-highlight-color: transparent; }
  ha-icon { --mdc-icon-size: 20px; display: inline-flex; }

  .body { padding: 16px; display: grid; gap: 14px; }

  /* Hero */
  .hero { position: relative; color: #fff; overflow: hidden; }
  .hero .bar {
    position: absolute; inset: 0 0 auto 0; display: flex; justify-content: space-between; align-items: flex-start;
    padding: 14px 16px; gap: 8px; z-index: 2;
  }
  .hero h2 { margin: 0; font-size: 1.25rem; font-weight: 700; letter-spacing: -0.01em; line-height: 1.2; }
  .hero .sub { font-size: .85rem; opacity: .92; margin-top: 2px; }
  .chips { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
  .chip {
    display: inline-flex; align-items: center; gap: 4px; padding: 4px 9px; border-radius: 999px;
    font-size: .78rem; font-weight: 600; white-space: nowrap;
    background: rgba(255,255,255,.22); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  }
  .chip ha-icon { --mdc-icon-size: 16px; }
  .chip.dot::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--pl-ok); box-shadow: 0 0 0 3px rgba(34,197,94,.25); }
  .chip.dot.off::before { background: var(--pl-bad); box-shadow: 0 0 0 3px rgba(239,68,68,.25); }
  .wifi { display: inline-flex; align-items: flex-end; gap: 2px; height: 12px; }
  .wifi i { width: 3px; border-radius: 1px; background: currentColor; opacity: .35; }
  .wifi i.on { opacity: 1; }
  .wifi i:nth-child(1){height:4px} .wifi i:nth-child(2){height:7px} .wifi i:nth-child(3){height:10px} .wifi i:nth-child(4){height:12px}

  /* Alerts */
  .alerts { display: grid; gap: 8px; }
  .alert {
    display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px;
    font-size: .9rem; font-weight: 500;
    background: color-mix(in srgb, var(--tone) 12%, var(--pl-bg)); color: var(--pl-text);
  }
  .alert ha-icon { color: var(--tone); flex: none; }
  .alert b { font-weight: 700; }
  .alert .grow { flex: 1; }

  /* Panels */
  .panel { background: var(--pl-soft); border-radius: 20px; padding: 14px; }
  .panel-h { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
  .panel-h h3 { margin: 0; color: var(--pl-title); font-size: .95rem; font-weight: 700; display: flex; align-items: center; gap: 6px; }
  .panel-h h3 ha-icon { color: var(--pl-icon); }
  .muted { color: var(--pl-muted); }
  .small { font-size: .8rem; }

  .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }

  .stat { background: var(--pl-tile); border-radius: 16px; padding: 12px; cursor: pointer; min-width: 0; }
  .stat .lbl { display: flex; align-items: center; gap: 5px; font-size: .78rem; color: var(--pl-muted); font-weight: 500; }
  .stat .lbl ha-icon { --mdc-icon-size: 16px; color: var(--pl-icon); }
  .stat .val { font-size: 1.35rem; font-weight: 750; margin-top: 4px; line-height: 1.15; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stat .val small { font-size: .8rem; font-weight: 600; color: var(--pl-muted); margin-left: 2px; }
  .stat .hint { font-size: .78rem; color: var(--pl-muted); margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* Buttons */
  .btn-primary {
    width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px;
    padding: 14px 18px; border-radius: 999px; font-weight: 700; font-size: 1rem; color: #fff;
    background: linear-gradient(135deg, var(--pl-accent), var(--pl-accent-2));
    box-shadow: 0 6px 18px -6px color-mix(in srgb, var(--pl-accent) 70%, transparent);
    transition: transform .12s ease, filter .2s;
  }
  .btn-primary:active { transform: scale(.98); }
  .btn-primary.armed { background: linear-gradient(135deg, #f97316, #ef4444); }
  .btn-primary[disabled] { filter: grayscale(.6) opacity(.6); cursor: default; }

  .pill {
    display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border-radius: 999px;
    background: var(--pl-tile); font-weight: 600; font-size: .85rem; transition: background .2s, color .2s;
  }
  .pill ha-icon { --mdc-icon-size: 18px; color: var(--pl-accent); }
  .pill.armed { background: var(--pl-bad); color: #fff; }
  .pill.armed ha-icon { color: #fff; }
  .pill.danger ha-icon { color: var(--pl-bad); }

  .action { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 4px; border-radius: 16px; background: var(--pl-tile); font-size: .75rem; font-weight: 600; text-align: center; }
  .action .ic { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--pl-soft-2); color: var(--pl-icon); }
  .action.danger .ic { background: color-mix(in srgb, var(--pl-bad) 14%, var(--pl-bg)); color: var(--pl-bad); }
  .action.armed { background: var(--pl-bad); color: #fff; }
  .action.armed .ic { background: rgba(255,255,255,.25); color: #fff; }

  /* Stepper */
  .stepper { display: inline-flex; align-items: center; gap: 4px; background: var(--pl-tile); border-radius: 999px; padding: 4px; }
  .stepper button { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: var(--pl-soft-2); color: var(--pl-accent); }
  .stepper button:active { transform: scale(.94); }
  .stepper button[disabled] { opacity: .35; cursor: default; }
  .stepper .v { min-width: 64px; text-align: center; font-weight: 700; font-size: .95rem; }
  .stepper .v small { font-weight: 500; color: var(--pl-muted); font-size: .75rem; margin-left: 2px; }
  .stepper.pending .v { color: var(--pl-accent); }

  /* Switch */
  .switch { position: relative; width: 46px; height: 28px; border-radius: 999px; background: color-mix(in srgb, var(--pl-text) 18%, transparent); transition: background .2s; flex: none; }
  .switch::after { content: ""; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.25); transition: transform .2s; }
  .switch.on { background: var(--pl-switch); }
  .switch.on::after { transform: translateX(18px); }

  /* Rows */
  .rows { display: grid; gap: 2px; }
  .row { display: flex; align-items: center; gap: 12px; padding: 10px 2px; min-height: 48px; }
  .row + .row { border-top: 1px solid var(--pl-line); }
  .row .ri { width: 34px; height: 34px; border-radius: 12px; display: grid; place-items: center; background: var(--pl-tile); color: var(--pl-icon); flex: none; }
  .row .rt { flex: 1; min-width: 0; }
  .row .rt .t { font-weight: 600; font-size: .92rem; }
  .row .rt .s { font-size: .8rem; color: var(--pl-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .row.click { cursor: pointer; }
  .tag { padding: 3px 8px; border-radius: 999px; font-size: .75rem; font-weight: 700; background: var(--pl-tile); color: var(--pl-muted); white-space: nowrap; }
  .tag.ok { color: var(--pl-ok); background: color-mix(in srgb, var(--pl-ok) 14%, var(--pl-bg)); }
  .tag.warn { color: var(--pl-warn); background: color-mix(in srgb, var(--pl-warn) 16%, var(--pl-bg)); }
  .tag.bad { color: var(--pl-bad); background: color-mix(in srgb, var(--pl-bad) 14%, var(--pl-bg)); }
  .tag.accent { color: #fff; background: var(--pl-accent); }

  /* Progress */
  .progress { height: 8px; border-radius: 999px; background: color-mix(in srgb, var(--pl-text) 10%, transparent); overflow: hidden; }
  .progress > i { display: block; height: 100%; border-radius: inherit; background: var(--tone, var(--pl-accent)); transition: width .6s ease; }

  /* Chips select */
  .options { display: flex; flex-wrap: wrap; gap: 8px; }
  .opt { padding: 8px 14px; border-radius: 999px; background: var(--pl-tile); font-weight: 600; font-size: .85rem; display: inline-flex; align-items: center; gap: 6px; border: 2px solid transparent; transition: all .2s; }
  .opt ha-icon { --mdc-icon-size: 18px; color: var(--pl-muted); }
  .opt.sel { border-color: var(--pl-accent); color: var(--pl-accent); background: var(--pl-soft-2); }
  .opt.sel ha-icon { color: var(--pl-accent); }

  /* Collapsible */
  .collapse-h { color: var(--pl-title); width: 100%; display: flex; align-items: center; justify-content: space-between; padding: 4px 2px; font-weight: 700; font-size: .95rem; }
  .collapse-h ha-icon.chev { transition: transform .25s; color: var(--pl-muted); }
  .collapse-h.open ha-icon.chev { transform: rotate(180deg); }
  .collapse-h span { display: flex; align-items: center; gap: 6px; }
  .collapse-h span ha-icon { color: var(--pl-icon); }
  .collapse-h .collapse-r { gap: 8px; }
  .collapse-h .collapse-r ha-icon.chev { color: var(--pl-muted); }

  @supports not (color: color-mix(in srgb, red 50%, blue)) {
    :host { --pl-accent-2: var(--pl-accent); --pl-soft: var(--pl-section-bg, var(--pl-section-default, #f5f7f8)); --pl-soft-2: rgba(127,127,127,.15); --pl-line: rgba(127,127,127,.2); }
    .alert { background: rgba(127,127,127,.12); }
    .tag.ok { background: rgba(34,197,94,.15); } .tag.warn { background: rgba(245,158,11,.16); } .tag.bad { background: rgba(239,68,68,.15); }
    .action.danger .ic { background: rgba(239,68,68,.14); }
    .switch { background: rgba(127,127,127,.35); }
    .progress { background: rgba(127,127,127,.18); }
  }
  .empty { padding: 24px; text-align: center; color: var(--pl-muted); }
  @media (max-width: 380px) { .grid3 { grid-template-columns: repeat(2, 1fr); } }
`;

/* ------------------------------------------------------------------ */
/* Base card                                                           */
/* ------------------------------------------------------------------ */

class PetlibroBaseCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._armed = null;
    this._armTimer = null;
    this._pending = {};
    this._pendingTimers = {};
    this._open = {};
    this._sig = "";
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
  }

  /* ---- config / entities ---- */
  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._raw = { ...config };
    this._config = { ...this.constructor.defaults, ...config };
    this._map = null;
    this._camPref = undefined;
    this._open = {};
    this._sig = "";
    if (this._hass) { this._ensureMap(); this._render(); }
  }

  /** Builds the entity map; resolves prefixes from a picked device (device_id) when available. */
  _ensureMap() {
    if (this._map) return;
    const c = { ...this._config, entities: { ...(this._config.entities || {}) } };
    let deviceEntries = [];
    if (c.device_id && this._hass?.entities) {
      deviceEntries = Object.values(this._hass.entities)
        .filter((e) => e.device_id === c.device_id)
        .sort((a, b) => a.entity_id.length - b.entity_id.length || a.entity_id.localeCompare(b.entity_id));
      Object.assign(c, this.constructor.resolvePrefixes(deviceEntries.map((e) => e.entity_id)));
    }
    if (c.camera) c.entities.camera = c.camera;
    const map = this._buildEntityMap(c);

    // Prefer the registry's translation_key over guessed entity IDs, so renamed entities keep working.
    const tk = this.constructor.translationKeys || {};
    const found = new Set();
    for (const e of deviceEntries) {
      if (!e.translation_key) continue;
      let key = tk[`${e.entity_id.split(".")[0]}.${e.translation_key}`];
      if (!key) continue;
      if (found.has(key)) {
        if (!this.constructor.secondaryKeys?.[key]) continue;
        key = this.constructor.secondaryKeys[key]; // e.g. remaining water in a second unit
        if (found.has(key)) continue;
      }
      found.add(key);
      if (!(key in c.entities)) map[key] = e.entity_id; // explicit overrides always win
    }
    this._map = map;
  }

  /** Card grid size in the sections view (12-column grid). Height follows the content. */
  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }

  /** Pick a Petlibro device for the card picker, preferring one not yet on the dashboard. */
  static _stubDevice(hass, domain, translationKey, entities = [], regex) {
    const reg = Object.values(hass?.entities || {});
    const hits = reg.filter((e) => e.entity_id.startsWith(`${domain}.`) && e.translation_key === translationKey && (!e.platform || e.platform === "petlibro"));
    const fresh = hits.find((e) => entities.includes(e.entity_id)) || hits[0];
    if (fresh?.device_id) return { device_id: fresh.device_id };
    const any = PetlibroBaseCard._findEntity(hass, regex);
    if (any?.device_id) return { device_id: any.device_id };
    return null;
  }

  /** Find the first entity in hass matching regex (optionally only from the petlibro platform). */
  static _findEntity(hass, regex) {
    const reg = Object.values(hass?.entities || {});
    const hit = reg.find((e) => regex.test(e.entity_id) && (!e.platform || e.platform === "petlibro"));
    if (hit) return hit;
    const id = Object.keys(hass?.states || {}).find((k) => regex.test(k));
    return id ? { entity_id: id } : null;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    this._ensureMap();
    const sig = Object.values(this._map || {})
      .map((id) => {
        const s = hass.states[id];
        return s ? `${s.state}|${s.last_updated}` : "-";
      })
      .join(",") + (hass.themes?.darkMode ? "|d" : "|l");
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }
  get hass() { return this._hass; }

  _id(key) { return this._map[key]; }
  _s(key) { const id = this._map[key]; return id ? this._hass?.states[id] : undefined; }
  _has(key) { const s = this._s(key); return !!s; }
  _state(key) { return this._s(key)?.state; }
  _ok(key) { const st = this._state(key); return st !== undefined && !UNAVAILABLE.includes(String(st).toLowerCase()); }
  _on(key) { return this._state(key) === "on"; }
  _num(key) { const st = this._state(key); return isNum(st) ? parseFloat(st) : null; }
  _unit(key) { return this._s(key)?.attributes?.unit_of_measurement || ""; }
  _attr(key, a) { return this._s(key)?.attributes?.[a]; }

  _fmt(key, fallback = "—") {
    const s = this._s(key);
    if (!s || !this._ok(key)) return fallback;
    try {
      if (this._hass.formatEntityState) return this._hass.formatEntityState(s);
    } catch (e) { /* ignore */ }
    const u = s.attributes.unit_of_measurement;
    return u ? `${s.state} ${u}` : s.state;
  }

  /** returns [value, unit] split for big-number display */
  _valUnit(key) {
    if (!this._ok(key)) return ["—", ""];
    const s = this._s(key);
    if (isNum(s.state)) {
      const n = parseFloat(s.state);
      const lang = this._hass?.locale?.language || navigator.language;
      const out = n.toLocaleString(lang, { maximumFractionDigits: Math.abs(n) < 10 ? 1 : 0 });
      return [out, s.attributes.unit_of_measurement || ""];
    }
    return [this._fmt(key), ""];
  }

  _time(key) {
    if (!this._ok(key)) return null;
    const d = new Date(this._state(key));
    return isNaN(d) ? null : d;
  }

  _relTime(date) {
    if (!date) return "—";
    const lang = this._hass?.locale?.language || navigator.language;
    const diff = (date.getTime() - Date.now()) / 1000;
    const abs = Math.abs(diff);
    const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
    if (abs < 60) return rtf.format(Math.round(diff), "second");
    if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
    if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
    return rtf.format(Math.round(diff / 86400), "day");
  }

  _clock(date) {
    if (!date) return "";
    const lang = this._hass?.locale?.language || navigator.language;
    const today = new Date();
    const sameDay = date.toDateString() === today.toDateString();
    const t = date.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
    if (sameDay) return t;
    const tomorrow = new Date(); tomorrow.setDate(today.getDate() + 1);
    const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === tomorrow.toDateString()) return `Tomorrow ${t}`;
    if (date.toDateString() === yesterday.toDateString()) return `Yesterday ${t}`;
    return date.toLocaleDateString(lang, { weekday: "short", day: "numeric", month: "short" }) + ` ${t}`;
  }

  /* ---- services ---- */
  _call(domain, service, data) {
    return this._hass.callService(domain, service, data).catch((err) => {
      this._toast(this._friendlyError(err?.message || String(err)));
      throw err;
    });
  }
  _friendlyError(msg) {
    if (/HAS_EXPIRED/i.test(msg)) return "That meal time has already passed today – it can't be skipped or un-skipped anymore.";
    if (/offline/i.test(msg)) return "The device seems to be offline. Try again in a moment.";
    return `Petlibro: ${msg}`;
  }
  _press(key) { if (this._id(key)) return this._call("button", "press", { entity_id: this._id(key) }); }
  _select(key, option) { return this._call("select", "select_option", { entity_id: this._id(key), option }); }
  _setNumber(key, value) { return this._call("number", "set_value", { entity_id: this._id(key), value }); }

  _moreInfo(key) {
    const entityId = this._id(key) || key;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message }, bubbles: true, composed: true }));
  }
  _haptic(type = "light") {
    this.dispatchEvent(new CustomEvent("haptic", { detail: type, bubbles: true, composed: true }));
  }

  /* ---- number helpers (debounced) ---- */
  _numberValue(key) { return this._pending[key] ?? this._num(key); }
  _stepNumber(key, dir, stepOverride) {
    const s = this._s(key);
    if (!s) return;
    const min = isNum(s.attributes.min) ? +s.attributes.min : 0;
    const max = isNum(s.attributes.max) ? +s.attributes.max : 100;
    const step = stepOverride || (isNum(s.attributes.step) ? +s.attributes.step : 1);
    const cur = this._numberValue(key) ?? min;
    const next = clamp(Math.round((cur + dir * step) / step) * step, min, max);
    if (next === cur) return;
    this._pending[key] = +next.toFixed(4);
    this._haptic("selection");
    this._render();
    // debounce: send 0.7 s after the last tap; never let an older cleanup wipe a newer value
    this._pendingClear = this._pendingClear || {};
    clearTimeout(this._pendingTimers[key]);
    clearTimeout(this._pendingClear[key]);
    this._pendingTimers[key] = setTimeout(async () => {
      const value = this._pending[key];
      if (!Number.isFinite(value)) { delete this._pending[key]; this._render(); return; }
      try { await this._setNumber(key, value); } catch (e) { /* error toast already shown */ }
      finally {
        clearTimeout(this._pendingClear[key]);
        this._pendingClear[key] = setTimeout(() => {
          if (this._pending[key] === value) { delete this._pending[key]; this._render(); }
        }, 2500);
      }
    }, 700);
  }

  _stepper(key, { local = false, value = null, unit: unitFallback = "", step = 0 } = {}) {
    const s = this._s(key);
    if (!s) return `<span class="tag">n/a</span>`;
    const min = isNum(s.attributes.min) ? +s.attributes.min : 0;
    const max = isNum(s.attributes.max) ? +s.attributes.max : 100;
    const v = value ?? this._numberValue(key);
    const unit = s.attributes.unit_of_measurement || unitFallback;
    const act = local ? "lstep" : "step";
    const pending = !local && this._pending[key] !== undefined;
    return `
      <div class="stepper ${pending ? "pending" : ""}">
        <button data-act="${act}" data-key="${key}" data-dir="-1" ${step ? `data-step="${step}"` : ""} ${v !== null && v <= min ? "disabled" : ""} aria-label="decrease"><ha-icon icon="mdi:minus"></ha-icon></button>
        <span class="v">${v === null || v === undefined ? "—" : (+v).toLocaleString(this._hass?.locale?.language || navigator.language)}${unit ? `<small>${esc(unit)}</small>` : ""}</span>
        <button data-act="${act}" data-key="${key}" data-dir="1" ${step ? `data-step="${step}"` : ""} ${v !== null && v >= max ? "disabled" : ""} aria-label="increase"><ha-icon icon="mdi:plus"></ha-icon></button>
      </div>`;
  }

  /* ---- confirm (tap twice) ---- */
  _arm(id) {
    this._armed = id;
    clearTimeout(this._armTimer);
    this._armTimer = setTimeout(() => { this._armed = null; this._render(); }, 3500);
    this._haptic("warning");
    this._render();
  }
  _isArmed(id) { return this._armed === id; }
  _disarm() { this._armed = null; clearTimeout(this._armTimer); }

  /* ---- click delegation ---- */
  async _onClick(ev) {
    const el = ev.composedPath().find((n) => n instanceof HTMLElement && n.dataset && n.dataset.act);
    if (!el || el.hasAttribute("disabled")) return;
    const { act, key } = el.dataset;
    const confirmId = el.dataset.confirm ? `${act}:${key}:${el.dataset.opt || ""}` : null;
    if (confirmId && !this._isArmed(confirmId)) { this._arm(confirmId); return; }
    if (confirmId) this._disarm();

    try { await this._dispatch(act, key, el); } catch (e) { /* error toast already shown */ }
    if (confirmId) this._render();
  }

  async _dispatch(act, key, el) {
    switch (act) {
      case "more": this._moreInfo(key); break;
      case "press":
        this._haptic("success");
        await this._press(key);
        if (el.dataset.toast) this._toast(el.dataset.toast);
        break;
      case "toggle": {
        const on = this._on(el.dataset.state);
        this._haptic("light");
        await this._press(on ? el.dataset.off : el.dataset.on);
        break;
      }
      case "select":
        this._haptic("selection");
        await this._select(key, el.dataset.opt);
        break;
      case "step": this._stepNumber(key, +el.dataset.dir, +el.dataset.step || undefined); break;
      case "section": this._open[key] = !this._isOpen(key); this._render(); break;
      default: this._customAction?.(act, el); break;
    }
  }

  /* ---- shared fragments ---- */
  _wifiChip() {
    const online = this._on("online");
    const bars = wifiBars(this._state("wifi_signal"));
    return `
      <span class="chip dot ${online ? "" : "off"}" data-act="more" data-key="online">${online ? "Online" : "Offline"}</span>
      <span class="chip" data-act="more" data-key="wifi_signal" title="${esc(this._fmt("wifi_signal"))}">
        <span class="wifi">${[1, 2, 3, 4].map((i) => `<i class="${i <= bars ? "on" : ""}"></i>`).join("")}</span>
      </span>`;
  }

  _alertsHtml(alerts) {
    if (!alerts.length) return "";
    return `<div class="alerts">${alerts
      .map((a) => `<div class="alert" style="--tone:${a.tone}" ${a.key ? `data-act="more" data-key="${a.key}"` : ""}>
          <ha-icon icon="${a.icon}"></ha-icon><span class="grow">${a.html}</span></div>`)
      .join("")}</div>`;
  }

  _firmwareRow(key = "firmware") {
    if (!this._has(key)) return "";
    const s = this._s(key);
    const avail = s.state === "on";
    const ver = s.attributes.installed_version || "";
    return `
      <div class="row click" data-act="more" data-key="${key}">
        <div class="ri"><ha-icon icon="mdi:chip"></ha-icon></div>
        <div class="rt"><div class="t">Firmware</div><div class="s">${esc(ver ? `v${ver}` : this._fmt(key))}</div></div>
        ${avail ? `<span class="tag accent">Update ${esc(s.attributes.latest_version || "")}</span>` : `<span class="tag ok">Up to date</span>`}
      </div>`;
  }

  _indicatorRow() {
    if (!this._has("indicator")) return "";
    const on = this._on("indicator");
    return `
      <div class="row click" data-act="toggle" data-state="indicator" data-on="indicator_on" data-off="indicator_off">
        <div class="ri"><ha-icon icon="${on ? "mdi:lightbulb-on" : "mdi:lightbulb-outline"}"></ha-icon></div>
        <div class="rt"><div class="t">Indicator light</div><div class="s">${on ? "On" : "Off"}</div></div>
        <div class="switch ${on ? "on" : ""}"></div>
      </div>`;
  }

  _infoRow(icon, title, key, opts = {}) {
    if (!this._has(key)) return "";
    return `
      <div class="row click" data-act="more" data-key="${key}">
        <div class="ri"><ha-icon icon="${icon}"></ha-icon></div>
        <div class="rt"><div class="t">${esc(title)}</div>${opts.sub ? `<div class="s">${esc(opts.sub)}</div>` : ""}</div>
        <span class="tag ${opts.tone || ""}">${esc(opts.value ?? this._fmt(key))}</span>
      </div>`;
  }

  /** Section open state: user's tap wins, otherwise the card settings. */
  _isOpen(id) {
    if (id in this._open) return this._open[id];
    const c = this._config;
    if (id === "settings") return c.expand_settings ?? (c.collapse_settings === false); // collapsed by default; collapse_settings = legacy
    return !c[`collapse_${id}`];
  }

  _collapse(id, icon, title, inner, { wrap = "rows", extra = "" } = {}) {
    const open = this._isOpen(id);
    return `
      <div class="panel">
        <button class="collapse-h ${open ? "open" : ""}" data-act="section" data-key="${id}" aria-expanded="${open}">
          <span><ha-icon icon="${icon}"></ha-icon>${esc(title)}</span>
          <span class="collapse-r">${!open && extra ? extra : ""}<ha-icon class="chev" icon="mdi:chevron-down"></ha-icon></span>
        </button>
        ${open ? `<div class="${wrap}" style="margin-top:8px">${inner}</div>` : ""}
      </div>`;
  }

  /** Colour config → CSS variables. Empty options fall back to the theme / card defaults. */
  _colorVars() {
    const c = this._raw || {}, d = this.constructor.defaults;
    const hero = cssColor(c.accent);
    const v = {
      "--pl-hero": hero || d.accent,
      "--pl-hero-2": cssColor(c.accent_2) || (hero ? `color-mix(in srgb, ${hero} 65%, #fff)` : d.accent_2),
      "--pl-accent": cssColor(c.button_color) || d.button_color,
      "--pl-icon-c": cssColor(c.icon_color),
      "--pl-switch-c": cssColor(c.switch_color),
      "--pl-title-c": cssColor(c.title_color),
      "--pl-card-bg": cssColor(c.card_background),
      "--pl-section-bg": cssColor(c.section_background),
      "--pl-tile-c": cssColor(c.tile_color),
      "--pl-section-default": this._hass?.themes?.darkMode ? "rgba(255,255,255,0.05)" : "#f5f7f8",
    };
    return Object.entries(v).filter(([, x]) => x).map(([k, x]) => `${k}:${x};`).join("");
  }

  _shell() {
    const vars = this._colorVars();
    const key = vars;
    if (this._shellBuilt && this._shellKey === key) return;
    this._shellKey = key;
    this._heroMode = null;
    this._heroBuilt = false;
    this.shadowRoot.innerHTML = `
      <style>${BASE_CSS}${this.constructor.css || ""}:host{${vars}}</style>
      <ha-card><div id="hero"></div><div class="body" id="body"></div></ha-card>`;
    this._heroEl = this.shadowRoot.getElementById("hero");
    this._bodyEl = this.shadowRoot.getElementById("body");
    this._shellBuilt = true;
  }

  connectedCallback() {
    this._tick = setInterval(() => this._render(), 60000);
  }
  disconnectedCallback() {
    clearInterval(this._tick);
    clearTimeout(this._armTimer);
    Object.values(this._pendingTimers).forEach(clearTimeout);
    Object.values(this._pendingClear || {}).forEach(clearTimeout);
  }

  getCardSize() { return 10; }
}

/* ------------------------------------------------------------------ */
/* Granary feeder (PLAF203)                                            */
/* ------------------------------------------------------------------ */

class PetlibroFeederCard extends PetlibroBaseCard {
  static defaults = {
    device: "granary_feeder",
    camera_device: "kitchen_granary_feeder",
    name: "Granary Feeder",
    pet_name: "",
    camera_refresh: 10,
    accent: "#ff8a3d",
    accent_2: "#ffb547",
    button_color: "#ff8a3d",
  };

  static getStubConfig(hass, entities) {
    return PetlibroBaseCard._stubDevice(hass, "button", "manual_feed", entities, /^button\..+_manual_feed$/) || { device: "granary_feeder" };
  }

  static getConfigForm() {
    return configForm([
      { name: "device_id", selector: { device: { filter: { integration: "petlibro" } } } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "name", selector: { text: {} } },
        { name: "pet_name", selector: { text: {} } },
      ] },
      { type: "expandable", name: "", flatten: true, title: "Camera", icon: "mdi:cctv", schema: [
        { name: "hide_camera", selector: { boolean: {} } },
        { name: "camera", selector: { entity: { filter: { domain: "camera" } } } },
        { name: "camera_refresh", selector: { number: { min: 3, max: 120, step: 1, mode: "box", unit_of_measurement: "s" } } },
      ] },
      { type: "expandable", name: "", flatten: true, title: "Sections", icon: "mdi:arrow-collapse-vertical", schema: [
        { name: "hide_plans", selector: { boolean: {} } },
        { name: "collapse_plans", selector: { boolean: {} } },
        { name: "hide_care", selector: { boolean: {} } },
        { name: "collapse_care", selector: { boolean: {} } },
        { name: "hide_settings", selector: { boolean: {} } },
        { name: "expand_settings", selector: { boolean: {} } },
      ] },
      ...APPEARANCE_AND_ADVANCED(["device", "camera_device"]),
    ]);
  }

  /** registry `domain.translation_key` → card slot */
  static translationKeys = {
    "sensor.wifi_ssid": "wifi_ssid",
    "sensor.wifi_rssi": "wifi_signal",
    "sensor.remaining_desiccant": "desiccant_days",
    "sensor.battery_state": "battery_state",
    "sensor.electric_quantity": "battery_percent",
    "sensor.today_feeding_quantity_weight": "today_weight",
    "sensor.today_feeding_quantity_volume": "today_volume",
    "sensor.today_feeding_times": "today_times",
    "sensor.last_feed_time": "last_time",
    "sensor.last_feed_quantity_weight": "last_weight",
    "sensor.last_feed_quantity_volume": "last_volume",
    "sensor.next_feed_time": "next_time",
    "sensor.next_feed_quantity_weight": "next_weight",
    "sensor.next_feed_quantity_volume": "next_volume",
    "sensor.child_lock_switch": "buttons_lock",
    "sensor.resolution": "camera_resolution",
    "sensor.night_vision": "night_vision",
    "sensor.enable_video_record": "rec_enabled",
    "sensor.video_record_switch": "rec_switch",
    "sensor.video_record_mode": "rec_mode",
    "button.manual_feed": "manual_feed",
    "button.enable_feeding_plan": "schedule_on",
    "button.disable_feeding_plan": "schedule_off",
    "button.light_on": "indicator_on",
    "button.light_off": "indicator_off",
    "button.desiccant_reset": "desiccant_reset",
    "button.feeding_plan_enable": "plan_enable",
    "button.feeding_plan_disable": "plan_disable",
    "button.feeding_plan_delete": "plan_delete",
    "button.feeding_plan_skip_today": "plan_skip",
    "button.feeding_plan_unskip_today": "plan_unskip",
    "button.feeding_plan_today_enable_all": "today_on",
    "button.feeding_plan_today_disable_all": "today_off",
    "binary_sensor.food_dispenser_state": "food_dispenser",
    "binary_sensor.food_low": "food_low",
    "binary_sensor.online": "online",
    "binary_sensor.whether_in_sleep_mode": "sleep_mode",
    "binary_sensor.enable_low_battery_notice": "battery_status",
    "binary_sensor.light_switch": "indicator",
    "binary_sensor.today_feeding_schedule": "today_schedule",
    "binary_sensor.feeding_schedule": "schedule",
    "binary_sensor.motion_detected": "motion",
    "binary_sensor.sound_detected": "sound",
    "number.desiccant_frequency": "desiccant_frequency",
    "number.manual_feed_quantity": "portion",
    "select.feeding_plan_select": "plan_select",
    "select.feeding_plan_today_select": "today_plan_select",
    "update.firmware": "firmware",
    "camera.camera": "camera",
  };

  static resolvePrefixes(ids) {
    const out = {};
    for (const id of ids) {
      let m;
      if ((m = id.match(/^button\.(.+)_manual_feed$/))) out.device = m[1];
      else if ((m = id.match(/^camera\.(.+)$/))) out.camera_device = m[1];
      else if (!out.camera_device && (m = id.match(/^binary_sensor\.(.+)_motion_detected$/))) out.camera_device = m[1];
    }
    return out;
  }

  _buildEntityMap(c) {
    const p = c.device, k = c.camera_device;
    const map = {
      wifi_ssid: `sensor.${p}_wi_fi_ssid`,
      wifi_signal: `sensor.${p}_wi_fi_signal_strength`,
      desiccant_days: `sensor.${p}_desiccant_remaining_days`,
      battery_state: `sensor.${p}_battery_level`,
      battery_percent: `sensor.${p}_battery_ac`,
      today_weight: `sensor.${p}_today_s_feeding_quantity_weight`,
      today_volume: `sensor.${p}_today_s_feeding_quantity_volume`,
      today_times: `sensor.${p}_today_s_feeding_times`,
      last_time: `sensor.${p}_last_feed_time`,
      last_weight: `sensor.${p}_last_feed_quantity_weight`,
      last_volume: `sensor.${p}_last_feed_quantity_volume`,
      next_time: `sensor.${p}_next_feed_time`,
      next_weight: `sensor.${p}_next_feed_quantity_weight`,
      next_volume: `sensor.${p}_next_feed_quantity_volume`,
      buttons_lock: `sensor.${p}_buttons_lock`,
      camera_resolution: `sensor.${p}_camera_resolution`,
      night_vision: `sensor.${p}_night_vision_mode`,
      rec_enabled: `sensor.${p}_video_recording_enabled`,
      rec_switch: `sensor.${p}_video_recording_switch`,
      rec_mode: `sensor.${p}_video_recording_mode`,
      battery_type: `sensor.${p}_battery_type`,
      battery_last_replaced: `sensor.${p}_battery_last_replaced`,

      manual_feed: `button.${p}_manual_feed`,
      schedule_on: `button.${p}_enable_feeding_schedule`,
      schedule_off: `button.${p}_disable_feeding_schedule`,
      indicator_on: `button.${p}_turn_on_indicator`,
      indicator_off: `button.${p}_turn_off_indicator`,
      desiccant_reset: `button.${p}_desiccant_reset`,
      plan_enable: `button.${p}_enable_selected_plan`,
      plan_disable: `button.${p}_disable_selected_plan`,
      plan_delete: `button.${p}_delete_selected_plan`,
      plan_skip: `button.${p}_skip_selected_plan_today`,
      plan_unskip: `button.${p}_un_skip_selected_plan_today`,
      today_on: `button.${p}_enable_today_s_feeding_schedule`,
      today_off: `button.${p}_disable_today_s_feeding_schedule`,
      battery_replaced: `button.${p}_battery_replaced`,

      food_dispenser: `binary_sensor.${p}_food_dispenser`,
      food_low: `binary_sensor.${p}_food_status`,
      online: `binary_sensor.${p}_wi_fi`,
      sleep_mode: `binary_sensor.${p}_sleep_mode`,
      battery_status: `binary_sensor.${p}_battery_status`,
      indicator: `binary_sensor.${p}_indicator`,
      today_schedule: `binary_sensor.${p}_today_s_feeding_schedule_2`,
      schedule: `binary_sensor.${p}_feeding_schedule`,
      battery_low: `binary_sensor.${p}_battery_plus_low`,
      motion: `binary_sensor.${k}_motion_detected`,
      sound: `binary_sensor.${k}_sound_detected`,

      desiccant_frequency: `number.${p}_desiccant_frequency`,
      portion: `number.${p}_manual_feed_quantity`,
      plan_select: `select.${p}_feeding_schedule`,
      today_plan_select: `select.${p}_today_s_feeding_schedule`,
      firmware: `update.${p}_firmware`,
      camera: `camera.${k}`,
    };
    return { ...map, ...(c.entities || {}) };
  }

  connectedCallback() {
    super.connectedCallback();
    this._camTimer = setInterval(() => this._updateCamera(), Math.max(3, +this._config?.camera_refresh || 10) * 1000);
  }
  disconnectedCallback() { super.disconnectedCallback(); clearInterval(this._camTimer); }

  _customAction(act, el) {
    if (act === "lstep") {
      const s = this._s("portion");
      if (!s) return;
      const min = isNum(s.attributes.min) ? +s.attributes.min : 1;
      const max = isNum(s.attributes.max) ? +s.attributes.max : 48;
      const step = isNum(s.attributes.step) ? +s.attributes.step : 1;
      const cur = this._portion ?? this._num("portion") ?? min;
      this._portion = clamp(cur + +el.dataset.dir * step, min, max);
      this._haptic("selection");
      this._render();
    } else if (act === "feed") {
      this._feed();
    } else if (act === "camtoggle") {
      this._toggleCamera();
    } else if (act === "plan") {
      this._planAction(el.dataset.op, el.dataset.opt);
    }
  }

  /* ---- camera view toggle (remembered per browser) ---- */
  _camStoreKey() { return `petlibro-card:camera:${this._id("camera")}`; }
  _cameraOn() {
    if (this._camPref === undefined) {
      let v = null;
      try { v = window.localStorage.getItem(this._camStoreKey()); } catch (e) { /* storage blocked */ }
      const hidden = this._config.hide_camera ?? this._config.show_camera === false; // show_camera = legacy
      this._camPref = v === null ? !hidden : v === "1";
    }
    return this._camPref;
  }
  _toggleCamera() {
    if (!this._s("camera")) {
      this._toast("No camera entity found – pick one under Camera in the card editor.");
      return;
    }
    this._camPref = !this._cameraOn();
    try { window.localStorage.setItem(this._camStoreKey(), this._camPref ? "1" : "0"); } catch (e) { /* storage blocked */ }
    this._haptic("light");
    this._render();
  }

  async _feed() {
    this._feeding = true;
    this._render();
    try {
      if (this._portion !== undefined && this._portion !== this._num("portion")) {
        await this._setNumber("portion", this._portion);
      }
      await this._press("manual_feed");
      this._haptic("success");
      const who = this._config.pet_name ? ` for ${this._config.pet_name}` : "";
      this._toast(`Dispensing ${this._portion ?? this._num("portion") ?? ""} portion(s)${who} 🍽️`);
    } finally {
      setTimeout(() => { this._feeding = false; this._render(); }, 2500);
    }
  }

  /* ---- hero ---- */
  _updateCamera() {
    if (!this._camImg || !this._hass) return;
    const s = this._s("camera");
    const pic = s?.attributes?.entity_picture;
    if (!pic) return;
    const url = (this._hass.hassUrl ? this._hass.hassUrl(pic) : pic) + `${pic.includes("?") ? "&" : "?"}_t=${Date.now()}`;
    const pre = new Image();
    pre.onload = () => { if (this._camImg) this._camImg.src = url; };
    pre.src = url;
  }

  _feederSvg(low) {
    // friendly illustrated granary feeder; kibble level reflects food status
    const level = low ? 78 : 30;
    return `
    <svg viewBox="0 0 120 120" width="112" height="112" aria-hidden="true">
      <defs>
        <clipPath id="hopper"><rect x="34" y="14" width="52" height="70" rx="14"/></clipPath>
        <linearGradient id="kib" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c47a3a"/><stop offset="1" stop-color="#8a4f22"/></linearGradient>
      </defs>
      <ellipse cx="60" cy="110" rx="40" ry="5" fill="rgba(0,0,0,.15)"/>
      <rect x="30" y="10" width="60" height="80" rx="18" fill="#fff"/>
      <rect x="34" y="14" width="52" height="70" rx="14" fill="#f3f4f6"/>
      <g clip-path="url(#hopper)">
        <rect x="34" y="${level}" width="52" height="${90 - level}" fill="url(#kib)"/>
        ${Array.from({ length: 14 }, (_, i) => `<circle cx="${38 + (i % 7) * 7.5}" cy="${level + 2 + Math.floor(i / 7) * 5}" r="3" fill="#d79352"/>`).join("")}
      </g>
      <rect x="30" y="10" width="60" height="12" rx="6" fill="#e5e7eb"/>
      <rect x="22" y="86" width="76" height="20" rx="10" fill="#fff"/>
      <path d="M36 92 h48 a4 4 0 0 1 -4 8 h-40 a4 4 0 0 1 -4 -8z" fill="#e5e7eb"/>
      <circle cx="60" cy="96" r="2.5" fill="${low ? "#ef4444" : "#22c55e"}"/>
    </svg>`;
  }

  _renderHero() {
    const c = this._config;
    const camAvail = !!this._s("camera");
    const cam = this._cameraOn() && camAvail;
    const batt = this._num("battery_percent");
    const battState = this._ok("battery_state") ? this._fmt("battery_state") : "";
    const motion = this._on("motion"), sound = this._on("sound");
    const pet = c.pet_name ? `${greeting()}, ${esc(c.pet_name)}!` : greeting();

    const chips = `
      ${this._wifiChip()}
      ${batt !== null ? `<span class="chip" data-act="more" data-key="battery_percent" title="${esc(battState)}"><ha-icon icon="${batteryIcon(batt)}"></ha-icon>${Math.round(batt)}%</span>` : ""}`;

    const key = cam ? "cam" : "art";
    if (this._heroMode !== key) {
      this._heroMode = key;
      this._heroEl.innerHTML = cam
        ? `<div class="cam" data-act="more" data-key="camera">
             <img alt="Feeder camera" />
             <div class="cam-shade"></div>
             <div class="bar"><div><h2 id="h-name"></h2><div class="sub" id="h-sub"></div></div><div class="chips" id="h-chips"></div></div>
             <div class="cam-bottom" id="h-bottom"></div>
           </div>`
        : `<div class="art">
             <div class="bar"><div><h2 id="h-name"></h2><div class="sub" id="h-sub"></div></div><div class="chips" id="h-chips"></div></div>
             <div class="art-ill" id="h-ill"></div>
             <div class="cam-bottom" id="h-bottom"></div>
           </div>`;
      this._camImg = this._heroEl.querySelector("img");
      this._heroEl.className = "hero";
      if (this._camImg) this._updateCamera();
    }
    this._heroEl.querySelector("#h-name").textContent = c.name;
    this._heroEl.querySelector("#h-sub").innerHTML = pet;
    this._heroEl.querySelector("#h-chips").innerHTML = chips;
    const ill = this._heroEl.querySelector("#h-ill");
    if (ill) ill.innerHTML = this._feederSvg(this._on("food_low"));
    this._heroEl.querySelector("#h-bottom").innerHTML = `
      <button class="chip cam-toggle ${cam ? "on" : ""}" data-act="camtoggle" aria-pressed="${cam}" title="${cam ? "Hide camera" : "Show camera"}">
        <ha-icon icon="${cam ? "mdi:video-off-outline" : "mdi:video-outline"}"></ha-icon>${cam ? "Hide camera" : "Show camera"}
      </button>
      ${motion ? `<span class="chip live"><ha-icon icon="mdi:paw"></ha-icon>Someone's here</span>` : ""}
      ${sound ? `<span class="chip live"><ha-icon icon="mdi:volume-high"></ha-icon>Sound</span>` : ""}
      ${cam ? `<span class="chip rec" style="margin-left:auto">Live</span>` : ""}`;
    if (cam && !this._camImg?.src) this._updateCamera();
  }

  /* ---- body ---- */
  _render() {
    if (!this._hass || !this._config) return;
    this._shell();
    if (!this._has("manual_feed") && !this._has("food_low")) {
      this._heroEl.innerHTML = "";
      this._heroMode = null;
      this._bodyEl.innerHTML = `<div class="empty">No Petlibro feeder entities found for <b>${esc(this._config.device)}</b>.<br/>Set <code>device:</code> to your entity prefix.</div>`;
      return;
    }
    this._renderHero();

    const pet = this._config.pet_name || "your pet";
    const alerts = [];
    if (this._on("food_low")) alerts.push({ tone: "var(--pl-warn)", icon: "mdi:food-drumstick-off", html: `<b>Food is running low.</b> Time for a top-up!`, key: "food_low" });
    if (this._on("food_dispenser")) alerts.push({ tone: "var(--pl-bad)", icon: "mdi:alert-octagon", html: `<b>Dispenser problem.</b> Check for a kibble jam.`, key: "food_dispenser" });
    if (this._on("battery_low")) alerts.push({ tone: "var(--pl-bad)", icon: "mdi:battery-alert", html: `<b>Backup battery low.</b> Replace soon.`, key: "battery_low" });
    const dd = this._num("desiccant_days");
    if (dd !== null && dd <= 3) alerts.push({ tone: "var(--pl-warn)", icon: "mdi:water-off", html: dd <= 0 ? `<b>Desiccant expired.</b> Swap it to keep food fresh.` : `Desiccant expires in <b>${dd} day${dd === 1 ? "" : "s"}</b>.`, key: "desiccant_days" });
    if (!this._on("online") && this._has("online")) alerts.push({ tone: "var(--pl-bad)", icon: "mdi:wifi-off", html: `<b>Feeder is offline.</b> Schedules still run locally.`, key: "online" });

    this._bodyEl.innerHTML = `
      ${this._alertsHtml(alerts)}
      ${this._todayPanel(pet)}
      ${this._feedPanel()}
      ${this._config.hide_plans ? "" : this._schedulePanel()}
      ${this._config.hide_care ? "" : this._carePanel()}
      ${this._config.hide_settings ? "" : this._detailsPanel()}
    `;
  }

  _todayPanel(pet) {
    const [tw, tu] = this._valUnit("today_weight");
    const meals = this._num("today_times");
    const last = this._time("last_time"), next = this._time("next_time");
    const [lw, lu] = this._valUnit("last_weight");
    const [nw, nu] = this._valUnit("next_weight");
    const mealsTxt = meals === null ? "" : meals === 0 ? `${esc(pet)} hasn't eaten yet today` : `${esc(pet)} has had ${meals} meal${meals === 1 ? "" : "s"} today`;
    return `
      <div class="panel today">
        <div class="today-top">
          <div class="today-ring" data-act="more" data-key="today_weight">
            ${this._ring(meals, next && next.toDateString() === new Date().toDateString() ? (meals ?? 0) + 1 : Math.max(meals ?? 0, 1))}
            <div class="today-num"><b>${esc(tw)}</b><small>${esc(tu)}</small></div>
          </div>
          <div>
            <div class="muted small">Today</div>
            <div class="today-title">${mealsTxt || "Feeding today"}</div>
            <div class="muted small" data-act="more" data-key="today_volume">${this._ok("today_volume") ? `≈ ${esc(this._fmt("today_volume"))}` : ""}</div>
          </div>
        </div>
        <div class="timeline">
          <div class="tl" data-act="more" data-key="last_time">
            <div class="tl-dot done"><ha-icon icon="mdi:check"></ha-icon></div>
            <div><div class="muted small">Last meal</div>
              <div class="tl-v">${last ? esc(this._clock(last)) : "—"}</div>
              <div class="muted small">${last ? esc(this._relTime(last)) : ""}${lw !== "—" ? ` · ${esc(lw)} ${esc(lu)}` : ""}</div></div>
          </div>
          <div class="tl" data-act="more" data-key="next_time">
            <div class="tl-dot next"><ha-icon icon="mdi:clock-outline"></ha-icon></div>
            <div><div class="muted small">Next meal</div>
              <div class="tl-v">${next ? esc(this._clock(next)) : "Not scheduled"}</div>
              <div class="muted small">${next ? esc(this._relTime(next)) : ""}${next && nw !== "—" ? ` · ${esc(nw)} ${esc(nu)}` : ""}</div></div>
          </div>
        </div>
      </div>`;
  }

  _ring(value, max) {
    const r = 34, c = 2 * Math.PI * r;
    const pct = max ? clamp((value ?? 0) / max, 0, 1) : 0;
    return `<svg viewBox="0 0 80 80" width="80" height="80" class="ring">
      <circle cx="40" cy="40" r="${r}" fill="none" stroke="var(--pl-soft-2)" stroke-width="8"/>
      <circle cx="40" cy="40" r="${r}" fill="none" stroke="url(#rg)" stroke-width="8" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" transform="rotate(-90 40 40)" style="transition:stroke-dashoffset .8s ease"/>
      <defs><linearGradient id="rg"><stop offset="0" stop-color="var(--pl-accent)"/><stop offset="1" stop-color="var(--pl-accent-2)"/></linearGradient></defs>
    </svg>`;
  }

  _feedPanel() {
    if (!this._has("manual_feed")) return "";
    const s = this._s("portion");
    if (this._portion === undefined && s && isNum(s.state)) this._portion = +s.state;
    const armed = this._isArmed("feed:manual_feed:");
    const offline = this._has("online") && !this._on("online");
    return `
      <div class="panel">
        <div class="panel-h">
          <h3><ha-icon icon="mdi:hand-heart-outline"></ha-icon>Treat time</h3>
          ${s ? this._stepper("portion", { local: true, value: this._portion }) : ""}
        </div>
        <button class="btn-primary ${armed ? "armed" : ""}" data-act="feed" data-key="manual_feed" data-confirm="1" ${this._feeding || offline ? "disabled" : ""}>
          <ha-icon icon="${this._feeding ? "mdi:loading" : "mdi:food-drumstick"}" class="${this._feeding ? "spin" : ""}"></ha-icon>
          ${this._feeding ? "Dispensing…" : armed ? `Tap again to feed ${this._portion ?? ""} portion${this._portion === 1 ? "" : "s"}` : "Feed now"}
        </button>
      </div>`;
  }

  /* ---- meal plans (uses the `schedule` attribute of binary_sensor.*_feeding_schedule) ---- */
  _plans() {
    const sched = this._attr("schedule", "schedule");
    return Array.isArray(sched) ? sched : null;
  }

  _planAmount(p) {
    const keys = Object.keys(p).filter((k) => k.startsWith("amount_") && k !== "amount_raw");
    const k = keys.find((x) => x === "amount_g") || keys[0];
    if (!k || !isNum(p[k])) return "";
    const unit = { g: "g", ml: "ml", oz: "oz", cups: "cups", cup: "cups" }[k.slice(7)] || k.slice(7);
    return `${+(+p[k]).toFixed(2)} ${unit}`;
  }

  _planMinutes(p) {
    const m = String(p.time || "").match(/^(\d{1,2}):(\d{2})/);
    return m ? +m[1] * 60 + +m[2] : null;
  }

  _planTime(p) {
    const mins = this._planMinutes(p);
    if (mins === null) return p.time || "—";
    const d = new Date(); d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
    const lang = this._hass?.locale?.language || navigator.language;
    return d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
  }

  _repeatText(days) {
    if (!Array.isArray(days) || !days.length) return "One-time";
    const set = [...new Set(days.map(Number))].sort();
    if (set.length === 7) return "Every day";
    if (set.join() === "1,2,3,4,5") return "Weekdays";
    if (set.join() === "6,7") return "Weekends";
    const lang = this._hass?.locale?.language || navigator.language;
    const base = new Date(2024, 0, 1); // a Monday
    return set.map((d) => { const x = new Date(base); x.setDate(1 + d - 1); return x.toLocaleDateString(lang, { weekday: "short" }); }).join(", ");
  }

  async _planAction(op, pid) {
    const today = op === "skip" || op === "unskip";
    const selKey = today ? "today_plan_select" : "plan_select";
    const btnKey = { skip: "plan_skip", unskip: "plan_unskip", enable: "plan_enable", disable: "plan_disable", delete: "plan_delete" }[op];
    const opts = this._attr(selKey, "options") || [];
    const opt = opts.find((o) => o.endsWith(` - ${pid}`));
    if (!opt) { this._toast(today ? "This meal isn't in today's list." : "Plan not found."); return; }
    this._busy = `${op}:${pid}`;
    this._render();
    try {
      if (this._state(selKey) !== opt) await this._select(selKey, opt);
      await this._press(btnKey);
      this._haptic("success");
      this._toast({ skip: "Meal skipped for today ✓", unskip: "Meal back on for today ✓", enable: "Plan enabled ✓", disable: "Plan disabled ✓", delete: "Plan deleted ✓" }[op]);
    } catch (e) { /* toast already shown */ }
    finally { this._busy = null; this._render(); }
  }

  _schedulePanel() {
    const hasSched = this._has("schedule") || this._has("plan_select");
    if (!hasSched) return "";
    const schedOn = this._on("schedule");
    const todayOn = this._on("today_schedule");
    const plans = this._plans();
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const sortT = (x, y) => (this._planMinutes(x) ?? 9999) - (this._planMinutes(y) ?? 9999);

    const btn = (op, pid, icon, label, cls = "") => {
      const busy = this._busy === `${op}:${pid}`;
      const confirm = op === "delete";
      const armed = this._isArmed(`plan:plan_delete:${pid}`);
      return `<button class="pill sm ${cls} ${armed && confirm ? "armed" : ""}" data-act="plan" data-op="${op}" data-key="plan_${op}" data-opt="${pid}" ${confirm ? 'data-confirm="1"' : ""} ${busy ? "disabled" : ""}>
        <ha-icon icon="${busy ? "mdi:loading" : icon}" class="${busy ? "spin" : ""}"></ha-icon>${armed && confirm ? "Confirm" : label}</button>`;
    };

    let todayHtml = "", allHtml = "";
    if (plans) {
      const today = plans.filter((p) => p.today && p.enabled !== false).sort(sortT);
      const STATE = {
        dispensed: { tag: "ok", txt: "Served", icon: "mdi:check-circle" },
        skipped: { tag: "", txt: "Skipped", icon: "mdi:cancel" },
        to_be_skipped: { tag: "warn", txt: "Will skip", icon: "mdi:skip-next-circle" },
        pending: { tag: "accent", txt: "Upcoming", icon: "mdi:clock-outline" },
      };
      todayHtml = today.length ? `
        <div class="muted small" style="margin:12px 2px 4px">Today's meals</div>
        <div class="meals">
          ${today.map((p) => {
            const m = this._planMinutes(p);
            const passed = m !== null && m <= nowMin;
            let st = STATE[p.state] || STATE.pending;
            if (p.state === "pending" && passed) st = { tag: "", txt: "Passed", icon: "mdi:clock-alert-outline" };
            let action = "";
            if (todayOn && !passed && p.state === "pending" && this._has("plan_skip")) action = btn("skip", p.id, "mdi:skip-next", "Skip");
            else if (todayOn && !passed && p.state === "to_be_skipped" && this._has("plan_unskip")) action = btn("unskip", p.id, "mdi:undo-variant", "Un-skip");
            return `
              <div class="meal ${passed || p.state === "skipped" || p.state === "to_be_skipped" ? "dim" : ""}">
                <div class="meal-t">${esc(this._planTime(p))}</div>
                <div class="meal-b">
                  <div class="t">${esc(p.label || "Meal")}</div>
                  <div class="s">${esc(this._planAmount(p))}</div>
                </div>
                ${action || `<span class="tag ${st.tag}">${st.txt}</span>`}
              </div>`;
          }).join("")}
        </div>` : `<div class="muted small" style="margin:12px 2px 0">No meals planned for today.</div>`;

      const all = [...plans].filter((p) => p.label !== "" || p.recurring).sort(sortT);
      allHtml = all.length ? `
        <div class="muted small" style="margin:14px 2px 4px">All plans</div>
        <div class="rows">
          ${all.map((p) => `
            <div class="row plan">
              <div class="ri"><ha-icon icon="${p.sound ? "mdi:bell-ring-outline" : "mdi:clock-outline"}"></ha-icon></div>
              <div class="rt">
                <div class="t">${esc(this._planTime(p))} · ${esc(p.label || "Meal")}</div>
                <div class="s">${esc([this._planAmount(p), this._repeatText(p.repeat_days)].filter(Boolean).join(" · "))}</div>
              </div>
              ${this._has("plan_enable") ? `<div class="switch ${p.enabled ? "on" : ""}" data-act="plan" data-op="${p.enabled ? "disable" : "enable"}" data-key="plan_toggle" data-opt="${p.id}" role="switch" aria-checked="${!!p.enabled}"></div>` : ""}
            </div>`).join("")}
        </div>` : "";
    } else if (this._has("plan_select")) {
      // fallback: integration version without schedule attribute
      allHtml = `<div class="muted small" style="margin:10px 2px 0">Update the Petlibro integration to see and manage individual meals here.</div>
        <button class="pill" style="margin-top:8px" data-act="more" data-key="today_plan_select"><ha-icon icon="mdi:calendar-edit"></ha-icon>Today's plan</button>`;
    }

    const summary = this._has("schedule") ? `<span class="tag ${schedOn ? "ok" : ""}">${schedOn ? "On" : "Paused"}</span>` : "";
    return this._collapse("plans", "mdi:calendar-heart", "Meal plans", `
        <div class="rows">
          ${this._has("schedule") ? `
          <div class="row click" data-act="toggle" data-state="schedule" data-on="schedule_on" data-off="schedule_off">
            <div class="ri"><ha-icon icon="mdi:calendar-sync"></ha-icon></div>
            <div class="rt"><div class="t">Feeding schedule</div><div class="s">${schedOn ? "Meals will be served automatically" : "Paused – only manual feeding"}</div></div>
            <div class="switch ${schedOn ? "on" : ""}"></div>
          </div>` : ""}
          ${this._has("today_schedule") ? `
          <div class="row click" data-act="toggle" data-state="today_schedule" data-on="today_on" data-off="today_off">
            <div class="ri"><ha-icon icon="mdi:calendar-today"></ha-icon></div>
            <div class="rt"><div class="t">Today's meals</div><div class="s">${todayOn ? "Running as planned" : "All of today's meals are skipped"}</div></div>
            <div class="switch ${todayOn ? "on" : ""}"></div>
          </div>` : ""}
        </div>
        ${todayHtml}
        ${allHtml}`, { wrap: "", extra: summary });
  }

  _carePanel() {
    const rows = [];
    // desiccant
    if (this._has("desiccant_days")) {
      const left = this._num("desiccant_days");
      const freq = this._num("desiccant_frequency") || 30;
      const pct = left === null ? 0 : clamp((left / freq) * 100, 0, 100);
      const tone = left !== null && left <= 3 ? "var(--pl-bad)" : left !== null && left <= 7 ? "var(--pl-warn)" : "var(--pl-ok)";
      const armed = this._isArmed("press:desiccant_reset:");
      rows.push(`
        <div class="care">
          <div class="care-h">
            <div class="ri"><ha-icon icon="mdi:shield-sun-outline"></ha-icon></div>
            <div class="rt"><div class="t">Desiccant</div><div class="s">${left === null ? "—" : `${left} of ${freq} days left`}</div></div>
            ${this._has("desiccant_reset") ? `<button class="pill ${armed ? "armed" : ""}" data-act="press" data-key="desiccant_reset" data-confirm="1" data-toast="Desiccant timer reset ✓"><ha-icon icon="mdi:refresh"></ha-icon>${armed ? "Confirm" : "Replaced"}</button>` : ""}
          </div>
          <div class="progress" style="--tone:${tone}"><i style="width:${pct}%"></i></div>
        </div>`);
    }
    // battery
    if (this._has("battery_percent") || this._has("battery_type")) {
      const pct = this._num("battery_percent");
      const tone = this._on("battery_low") || (pct !== null && pct <= 20) ? "var(--pl-bad)" : pct !== null && pct <= 40 ? "var(--pl-warn)" : "var(--pl-ok)";
      const armed = this._isArmed("press:battery_replaced:");
      const lastRep = this._time("battery_last_replaced");
      const sub = [this._ok("battery_type") ? this._fmt("battery_type") : null, lastRep ? `replaced ${this._relTime(lastRep)}` : this._ok("battery_last_replaced") ? this._fmt("battery_last_replaced") : null].filter(Boolean).join(" · ");
      rows.push(`
        <div class="care">
          <div class="care-h">
            <div class="ri" data-act="more" data-key="battery_percent"><ha-icon icon="${batteryIcon(pct)}"></ha-icon></div>
            <div class="rt" data-act="more" data-key="battery_state"><div class="t">Backup battery ${pct !== null ? `· ${Math.round(pct)}%` : ""}</div><div class="s">${esc(sub || this._fmt("battery_state"))}</div></div>
            ${this._has("battery_replaced") ? `<button class="pill ${armed ? "armed" : ""}" data-act="press" data-key="battery_replaced" data-confirm="1" data-toast="Battery marked as replaced ✓"><ha-icon icon="mdi:battery-sync"></ha-icon>${armed ? "Confirm" : "Replaced"}</button>` : ""}
          </div>
          ${pct !== null ? `<div class="progress" style="--tone:${tone}"><i style="width:${clamp(pct, 0, 100)}%"></i></div>` : ""}
        </div>`);
    }
    if (!rows.length) return "";
    return this._collapse("care", "mdi:heart-pulse", "Care", rows.join(""), { wrap: "care-list" });
  }

  _detailsPanel() {
    const freqRow = this._has("desiccant_frequency") ? `
      <div class="row">
        <div class="ri"><ha-icon icon="mdi:calendar-refresh"></ha-icon></div>
        <div class="rt"><div class="t">Desiccant cycle</div><div class="s">Remind me every…</div></div>
        ${this._stepper("desiccant_frequency")}
      </div>` : "";
    const inner = `
      ${this._indicatorRow()}
      ${freqRow}
      ${this._infoRow("mdi:lock-outline", "Buttons lock", "buttons_lock")}
      ${this._infoRow("mdi:sleep", "Sleep mode", "sleep_mode", { tone: this._on("sleep_mode") ? "accent" : "" })}
      ${this._infoRow("mdi:power-plug-battery-outline", "Battery status", "battery_status")}
      ${this._infoRow("mdi:video-outline", "Camera resolution", "camera_resolution")}
      ${this._infoRow("mdi:weather-night", "Night vision", "night_vision")}
      ${this._infoRow("mdi:record-rec", "Recording", "rec_enabled", { sub: [this._ok("rec_mode") ? this._fmt("rec_mode") : "", this._ok("rec_switch") ? this._fmt("rec_switch") : ""].filter(Boolean).join(" · ") })}
      ${this._infoRow("mdi:wifi", "Wi-Fi", "wifi_ssid", { sub: this._fmt("wifi_signal") })}
      ${this._firmwareRow()}`;
    return this._collapse("settings", "mdi:cog-outline", "Settings", inner);
  }

  static css = `
    .hero .cam { position: relative; height: 200px; background: #111; cursor: pointer; }
    .hero .cam img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .cam-shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,.55) 0%, rgba(0,0,0,0) 38%, rgba(0,0,0,0) 65%, rgba(0,0,0,.45) 100%); }
    .cam-bottom { position: absolute; left: 0; right: 0; bottom: 0; display: flex; gap: 6px; padding: 12px 16px; z-index: 2; }
    .chip.live { background: var(--pl-hero); }
    .cam-toggle { color: #fff; cursor: pointer; transition: background .2s, transform .12s; }
    .cam-toggle:hover { background: rgba(255,255,255,.32); }
    .cam-toggle:active { transform: scale(.96); }
    .cam-toggle.on { background: rgba(0,0,0,.35); }
    .chip.rec { background: rgba(0,0,0,.35); }
    .chip.rec::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #ef4444; animation: blink 1.6s ease-in-out infinite; }
    @keyframes blink { 50% { opacity: .25; } }
    .hero .art { position: relative; height: 200px; background: radial-gradient(120% 90% at 85% 100%, var(--pl-hero-2) 0%, var(--pl-hero) 55%, color-mix(in srgb, var(--pl-hero) 80%, #000) 100%); }
    .art-ill { position: absolute; right: 18px; bottom: 6px; filter: drop-shadow(0 8px 14px rgba(0,0,0,.18)); }
    .art .cam-bottom { right: 140px; }

    .today-top { display: flex; align-items: center; gap: 14px; }
    .today-ring { position: relative; width: 80px; height: 80px; flex: none; cursor: pointer; }
    .today-num { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; line-height: 1; }
    .today-num b { font-size: 1.3rem; font-weight: 800; }
    .today-num small { font-size: .7rem; color: var(--pl-muted); font-weight: 600; margin-top: 2px; }
    .today-title { font-weight: 700; font-size: 1.02rem; margin: 2px 0; }

    .timeline { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }
    .tl { display: flex; gap: 10px; align-items: flex-start; background: var(--pl-tile); border-radius: 16px; padding: 12px; cursor: pointer; min-width: 0; }
    .tl > div:last-child { min-width: 0; }
    .tl-dot { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; flex: none; }
    .tl-dot ha-icon { --mdc-icon-size: 16px; }
    .tl-dot.done { background: color-mix(in srgb, var(--pl-ok) 16%, var(--pl-bg)); color: var(--pl-ok); }
    .tl-dot.next { background: var(--pl-soft-2); color: var(--pl-icon); }
    .tl-v { font-weight: 750; font-size: 1.05rem; margin: 1px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .care-list { display: grid; gap: 14px; }
    .care { display: grid; gap: 8px; }
    .care-h { display: flex; align-items: center; gap: 12px; }
    .care-h .ri { width: 34px; height: 34px; border-radius: 12px; display: grid; place-items: center; background: var(--pl-tile); color: var(--pl-icon); flex: none; cursor: pointer; }
    .care-h .rt { flex: 1; min-width: 0; cursor: pointer; }
    .care-h .t { font-weight: 600; font-size: .92rem; }
    .care-h .s { font-size: .8rem; color: var(--pl-muted); }

    .meals { display: grid; gap: 6px; }
    .meal { display: flex; align-items: center; gap: 12px; background: var(--pl-tile); border-radius: 14px; padding: 10px 12px; }
    .meal.dim .meal-t, .meal.dim .meal-b { opacity: .55; }
    .meal-t { font-weight: 800; font-size: 1rem; min-width: 56px; }
    .meal-b { flex: 1; min-width: 0; }
    .meal-b .t { font-weight: 600; font-size: .9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .meal-b .s { font-size: .78rem; color: var(--pl-muted); }
    .pill.sm { padding: 6px 10px; font-size: .8rem; background: var(--pl-soft-2); }
    .pill.icon { padding: 6px; background: transparent; }
    .pill.icon.armed { padding: 6px 10px; }
    .pill[disabled] { opacity: .6; cursor: default; }
    .row.plan .switch { cursor: pointer; }
    .spin { animation: spin 1s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `;
}

/* ------------------------------------------------------------------ */
/* Fountain (PLWF106)                                                  */
/* ------------------------------------------------------------------ */

class PetlibroFountainCard extends PetlibroBaseCard {
  static defaults = {
    device: "fountain",
    name: "Water Fountain",
    pet_name: "",
    tank_capacity: 2500, // ml – adjust to your tank size
    accent: "#1fa9e6",
    accent_2: "#38d1c8",
    button_color: "#1fa9e6",
  };

  static getStubConfig(hass, entities) {
    const dev = PetlibroBaseCard._stubDevice(hass, "select", "water_dispensing_mode", entities, /^select\..+_water_dispensing_mode$/);
    return { ...(dev || { device: "fountain" }), tank_capacity: 2500 };
  }

  static getConfigForm() {
    return configForm([
      { name: "device_id", selector: { device: { filter: { integration: "petlibro" } } } },
      { type: "grid", name: "", flatten: true, schema: [
        { name: "name", selector: { text: {} } },
        { name: "pet_name", selector: { text: {} } },
      ] },
      { name: "tank_capacity", selector: { number: { min: 500, max: 10000, step: 100, mode: "box", unit_of_measurement: "ml" } } },
      { type: "expandable", name: "", flatten: true, title: "Sections", icon: "mdi:arrow-collapse-vertical", schema: [
        { name: "hide_flow", selector: { boolean: {} } },
        { name: "collapse_flow", selector: { boolean: {} } },
        { name: "hide_care", selector: { boolean: {} } },
        { name: "collapse_care", selector: { boolean: {} } },
        { name: "hide_settings", selector: { boolean: {} } },
        { name: "expand_settings", selector: { boolean: {} } },
      ] },
      ...APPEARANCE_AND_ADVANCED(["device"]),
    ]);
  }

  static translationKeys = {
    "sensor.wifi_ssid": "wifi_ssid",
    "sensor.wifi_rssi": "wifi_signal",
    "sensor.remaining_cleaning_days": "cleaning_days",
    "sensor.remaining_water": "water",
    "sensor.today_drinking_amount": "today_ml",
    "sensor.yesterday_drinking_amount": "yesterday_ml",
    "sensor.remaining_filter_days": "filter_days",
    "sensor.today_drinking_time": "today_time",
    "sensor.today_avg_time": "avg_time",
    "sensor.today_drinking_count": "today_count",
    "sensor.yesterday_drinking_count": "yesterday_count",
    "button.light_on": "indicator_on",
    "button.light_off": "indicator_off",
    "button.cleaning_reset": "cleaning_reset",
    "button.filter_reset": "filter_reset",
    "binary_sensor.online": "online",
    "binary_sensor.light_switch": "indicator",
    "binary_sensor.water_state": "dispensing",
    "number.water_low_threshold": "low_threshold",
    "number.cleaning_cycle": "cleaning_cycle",
    "number.filter_cycle": "filter_cycle",
    "number.water_interval": "interval",
    "number.water_dispensing_duration": "duration",
    "select.water_dispensing_mode": "mode",
    "update.firmware": "firmware",
  };
  static secondaryKeys = { water: "water_2" };

  static resolvePrefixes(ids) {
    const out = {};
    for (const id of ids) {
      let m;
      if ((m = id.match(/^select\.(.+)_water_dispensing_mode$/))) out.device = m[1];
      else if (!out.device && (m = id.match(/^sensor\.(.+)_remaining_water$/))) out.device = m[1];
    }
    return out;
  }

  _buildEntityMap(c) {
    const p = c.device;
    const map = {
      wifi_ssid: `sensor.${p}_wi_fi_ssid`,
      wifi_signal: `sensor.${p}_wi_fi_signal_strength`,
      cleaning_days: `sensor.${p}_remaining_cleaning_days`,
      water: `sensor.${p}_remaining_water`,
      water_2: `sensor.${p}_remaining_water_2`,
      today_ml: `sensor.${p}_today_s_water_consumption`,
      yesterday_ml: `sensor.${p}_yesterday_s_water_consumption`,
      filter_days: `sensor.${p}_remaining_filter_day`,
      today_time: `sensor.${p}_today_s_total_drinking_time`,
      avg_time: `sensor.${p}_today_s_average_drinking_time`,
      today_count: `sensor.${p}_today_s_total_drinking_times`,
      yesterday_count: `sensor.${p}_yesterday_s_total_drinking_times`,
      indicator_on: `button.${p}_turn_on_indicator`,
      indicator_off: `button.${p}_turn_off_indicator`,
      cleaning_reset: `button.${p}_cleaning_reset`,
      filter_reset: `button.${p}_filter_reset`,
      online: `binary_sensor.${p}_wi_fi`,
      indicator: `binary_sensor.${p}_indicator`,
      dispensing: `binary_sensor.${p}_water_dispensing_state`,
      low_threshold: `number.${p}_water_low_threshold`,
      cleaning_cycle: `number.${p}_cleaning_cycle`,
      filter_cycle: `number.${p}_filter_cycle`,
      interval: `number.${p}_water_interval`,
      duration: `number.${p}_water_dispensing_duration`,
      mode: `select.${p}_water_dispensing_mode`,
      firmware: `update.${p}_firmware`,
    };
    return { ...map, ...(c.entities || {}) };
  }

  /** returns { pct, ml, label } */
  _water() {
    const keys = ["water", "water_2"].filter((k) => this._ok(k));
    let pct = null, ml = null, label = "—";
    for (const k of keys) {
      const u = this._unit(k);
      if (u === "%") pct = this._num(k);
      else if (ml === null) { ml = toMl(this._state(k), u); label = this._fmt(k); }
    }
    if (pct === null && ml !== null) pct = clamp((ml / (+this._config.tank_capacity || 2500)) * 100, 0, 100);
    if (label === "—" && pct !== null) label = `${Math.round(pct)}%`;
    return { pct, ml, label };
  }

  _modeMeta(opt) {
    const o = String(opt).toLowerCase();
    if (o.includes("off")) return { icon: "mdi:power", label: "Off", hint: "Pump is off" };
    if (o.includes("near")) return { icon: "mdi:motion-sensor", label: "Sensor · near", hint: "Flows when your pet comes close" };
    if (o.includes("far")) return { icon: "mdi:radar", label: "Sensor · far", hint: "Flows when your pet is nearby" };
    if (o.includes("intermittent") || o.includes("schedul")) return { icon: "mdi:timer-sync-outline", label: "Intermittent", hint: "Runs, then rests – saves energy" };
    if (o.includes("flow") || o.includes("constant")) return { icon: "mdi:waves", label: "Always flowing", hint: "Fresh water around the clock" };
    return { icon: "mdi:water", label: opt.replace(/\s*\(.*\)/, ""), hint: "" };
  }

  _fountainSvg(pct) {
    const p = pct === null ? 0.5 : clamp(pct / 100, 0, 1);
    const top = 22, bottom = 98; // inner tank area
    const y = bottom - (bottom - top) * p;
    const wave = (yy, amp) => `M0 ${yy} Q 15 ${yy - amp} 30 ${yy} T 60 ${yy} T 90 ${yy} T 120 ${yy} T 150 ${yy} T 180 ${yy} T 210 ${yy} T 240 ${yy} V 130 H 0 Z`;
    return `
    <svg viewBox="0 0 120 120" width="118" height="118" aria-hidden="true">
      <defs>
        <clipPath id="tank"><rect x="24" y="18" width="72" height="84" rx="22"/></clipPath>
        <linearGradient id="wg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7fe3ff"/><stop offset="1" stop-color="#1b8fd6"/></linearGradient>
      </defs>
      <ellipse cx="60" cy="112" rx="40" ry="5" fill="rgba(0,0,0,.15)"/>
      <rect x="20" y="14" width="80" height="92" rx="26" fill="rgba(255,255,255,.95)"/>
      <rect x="24" y="18" width="72" height="84" rx="22" fill="rgba(255,255,255,.55)"/>
      <g clip-path="url(#tank)">
        <path class="wave w2" d="${wave(y + 1, 4)}" fill="#9be8ff" opacity=".7"/>
        <path class="wave w1" d="${wave(y, 5)}" fill="url(#wg)"/>
        <circle class="bub b1" cx="48" cy="92" r="2.4" fill="rgba(255,255,255,.75)"/>
        <circle class="bub b2" cx="68" cy="96" r="1.8" fill="rgba(255,255,255,.75)"/>
        <circle class="bub b3" cx="58" cy="94" r="1.4" fill="rgba(255,255,255,.75)"/>
      </g>
      <rect x="40" y="8" width="40" height="10" rx="5" fill="#fff"/>
      <rect x="24" y="18" width="72" height="84" rx="22" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="2"/>
      <path d="M34 34 q0 -8 8 -10" stroke="rgba(255,255,255,.9)" stroke-width="4" stroke-linecap="round" fill="none"/>
    </svg>`;
  }

  _renderHero(w) {
    const c = this._config;
    const disp = this._on("dispensing");
    const pet = c.pet_name ? `${greeting()}, ${esc(c.pet_name)}!` : greeting();
    if (!this._heroBuilt) {
      this._heroEl.className = "hero";
      this._heroEl.innerHTML = `
        <div class="art">
          <div class="bar"><div><h2 id="h-name"></h2><div class="sub" id="h-sub"></div></div><div class="chips" id="h-chips"></div></div>
          <div class="level" id="h-level"></div>
          <div class="art-ill" id="h-ill" data-act="more" data-key="water"></div>
        </div>`;
      this._heroBuilt = true;
    }
    this._heroEl.querySelector("#h-name").textContent = c.name;
    this._heroEl.querySelector("#h-sub").innerHTML = pet;
    this._heroEl.querySelector("#h-chips").innerHTML = this._wifiChip();
    this._heroEl.querySelector("#h-level").innerHTML = `
      <div class="lvl-pct">${w.pct === null ? "—" : Math.round(w.pct)}<small>%</small></div>
      <div class="lvl-sub">${esc(w.label)} left</div>
      <span class="chip ${disp ? "flow" : ""}" data-act="more" data-key="dispensing"><ha-icon icon="${disp ? "mdi:water-sync" : "mdi:water-off-outline"}"></ha-icon>${disp ? "Flowing" : "Resting"}</span>`;
    const ill = this._heroEl.querySelector("#h-ill");
    ill.innerHTML = this._fountainSvg(w.pct);
    ill.classList.toggle("still", !disp);
  }

  _render() {
    if (!this._hass || !this._config) return;
    this._shell();
    if (!this._has("water") && !this._has("today_ml") && !this._has("mode")) {
      this._heroEl.innerHTML = "";
      this._heroBuilt = false;
      this._bodyEl.innerHTML = `<div class="empty">No Petlibro fountain entities found for <b>${esc(this._config.device)}</b>.<br/>Set <code>device:</code> to your entity prefix.</div>`;
      return;
    }
    const w = this._water();
    this._renderHero(w);

    const alerts = [];
    // Low water: uses the fountain's own "Water Low Threshold" (Settings → Low water alert).
    // Petlibro stores it as a % of the tank (no unit in HA); a volume unit is handled too. 0 = alert off.
    const thr = this._ok("low_threshold") ? this._numberValue("low_threshold") : null; // follows the stepper instantly
    const thrUnit = this._unit("low_threshold");
    const thrIsVolume = thr !== null && thrUnit && thrUnit !== "%" && toMl(thr, thrUnit) !== null;
    let low = false, thrLabel = "";
    if (thr === null) {
      low = w.pct !== null && w.pct <= 20; // setting unavailable → sensible default
    } else if (thr > 0) {
      if (thrIsVolume) {
        low = w.ml !== null && w.ml <= toMl(thr, thrUnit);
        thrLabel = `${thr.toLocaleString(this._hass?.locale?.language || navigator.language)} ${thrUnit}`;
      }
      else { low = w.pct !== null && w.pct <= thr; thrLabel = `${thr}%`; }
    }
    if (low) alerts.push({ tone: "var(--pl-warn)", icon: "mdi:water-alert", html: `<b>Water is getting low.</b> Time for a refill!`, key: "low_threshold" });
    const fd = this._num("filter_days");
    if (fd !== null && fd <= 3) alerts.push({ tone: fd <= 0 ? "var(--pl-bad)" : "var(--pl-warn)", icon: "mdi:air-filter", html: fd <= 0 ? `<b>Filter is due.</b> Swap it for fresh-tasting water.` : `Filter change due in <b>${fd} day${fd === 1 ? "" : "s"}</b>.`, key: "filter_days" });
    const cd = this._num("cleaning_days");
    if (cd !== null && cd <= 2) alerts.push({ tone: cd <= 0 ? "var(--pl-bad)" : "var(--pl-warn)", icon: "mdi:spray-bottle", html: cd <= 0 ? `<b>Cleaning day!</b> Give the fountain a rinse.` : `Cleaning due in <b>${cd} day${cd === 1 ? "" : "s"}</b>.`, key: "cleaning_days" });
    if (this._has("online") && !this._on("online")) alerts.push({ tone: "var(--pl-bad)", icon: "mdi:wifi-off", html: `<b>Fountain is offline.</b>`, key: "online" });

    this._bodyEl.innerHTML = `
      ${this._alertsHtml(alerts)}
      ${this._drinkPanel()}
      ${this._config.hide_flow ? "" : this._modePanel()}
      ${this._config.hide_care ? "" : this._carePanel()}
      ${this._config.hide_settings ? "" : this._settingsPanel()}
    `;
  }

  _drinkPanel() {
    const pet = this._config.pet_name || "Your pet";
    const t = toMl(this._state("today_ml"), this._unit("today_ml"));
    const y = toMl(this._state("yesterday_ml"), this._unit("yesterday_ml"));
    const [tv, tu] = this._valUnit("today_ml");
    const tc = this._num("today_count"), yc = this._num("yesterday_count");
    const ratio = t !== null && y ? clamp((t / y) * 100, 0, 100) : null;
    const timeVal = (k) => (this._unit(k) && this._unit(k) !== "s" ? this._fmt(k) : fmtDuration(this._state(k)));
    let mood = "";
    if (tc === 0) mood = `${esc(pet)} hasn't had a drink yet today`;
    else if (tc !== null) mood = `${esc(pet)} visited ${tc} time${tc === 1 ? "" : "s"} today`;
    return `
      <div class="panel">
        <div class="panel-h"><h3><ha-icon icon="mdi:cup-water"></ha-icon>Hydration</h3><span class="muted small">${mood}</span></div>
        <div class="big" data-act="more" data-key="today_ml">
          <div><span class="big-v">${esc(tv)}</span><span class="big-u">${esc(tu)}</span></div>
          <div class="muted small">drunk today${this._ok("yesterday_ml") ? ` · yesterday ${esc(this._fmt("yesterday_ml"))}` : ""}</div>
          ${ratio !== null ? `<div class="progress" style="margin-top:8px"><i style="width:${ratio}%"></i></div>
            <div class="muted small" style="margin-top:4px">${Math.round((t / y) * 100)}% of yesterday so far</div>` : ""}
        </div>
        <div class="grid3" style="margin-top:10px">
          <div class="stat" data-act="more" data-key="today_count"><div class="lbl"><ha-icon icon="mdi:paw"></ha-icon>Visits</div><div class="val">${tc ?? "—"}</div><div class="hint">${yc !== null ? `yday ${yc}` : ""}</div></div>
          <div class="stat" data-act="more" data-key="today_time"><div class="lbl"><ha-icon icon="mdi:timer-outline"></ha-icon>Total</div><div class="val sm">${esc(timeVal("today_time"))}</div><div class="hint">drinking</div></div>
          <div class="stat" data-act="more" data-key="avg_time"><div class="lbl"><ha-icon icon="mdi:timer-sand"></ha-icon>Average</div><div class="val sm">${esc(timeVal("avg_time"))}</div><div class="hint">per visit</div></div>
        </div>
      </div>`;
  }

  _careRing(daysKey, cycleKey, resetKey, icon, title, toast) {
    if (!this._has(daysKey)) return "";
    const left = this._num(daysKey);
    const cycle = this._num(cycleKey) || Math.max(left ?? 30, 30);
    const pct = left === null ? 0 : clamp(left / cycle, 0, 1);
    const tone = left !== null && left <= 2 ? "var(--pl-bad)" : left !== null && left <= 5 ? "var(--pl-warn)" : "var(--pl-accent)";
    const r = 30, c = 2 * Math.PI * r;
    const armed = this._isArmed(`press:${resetKey}:`);
    return `
      <div class="care-card">
        <div class="cring" data-act="more" data-key="${daysKey}">
          <svg viewBox="0 0 72 72" width="72" height="72">
            <circle cx="36" cy="36" r="${r}" fill="none" stroke="var(--pl-soft-2)" stroke-width="7"/>
            <circle cx="36" cy="36" r="${r}" fill="none" stroke="${tone}" stroke-width="7" stroke-linecap="round"
              stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" transform="rotate(-90 36 36)" style="transition:stroke-dashoffset .8s"/>
          </svg>
          <div class="cring-in"><ha-icon icon="${icon}"></ha-icon></div>
        </div>
        <div class="care-t">${esc(title)}</div>
        <div class="muted small">${left === null ? "—" : left <= 0 ? "Due now" : `${left} day${left === 1 ? "" : "s"} left`}</div>
        ${this._has(resetKey) ? `<button class="pill ${armed ? "armed" : ""}" data-act="press" data-key="${resetKey}" data-confirm="1" data-toast="${esc(toast)}"><ha-icon icon="mdi:check"></ha-icon>${armed ? "Confirm" : "Done"}</button>` : ""}
      </div>`;
  }

  _carePanel() {
    const f = this._careRing("filter_days", "filter_cycle", "filter_reset", "mdi:air-filter", "Filter", "Filter timer reset ✓");
    const c = this._careRing("cleaning_days", "cleaning_cycle", "cleaning_reset", "mdi:spray-bottle", "Cleaning", "Cleaning timer reset ✓");
    if (!f && !c) return "";
    return this._collapse("care", "mdi:heart-pulse", "Care", `${f}${c}`, { wrap: "grid2" });
  }

  _modePanel() {
    const s = this._s("mode");
    if (!s) return "";
    const opts = s.attributes.options || [];
    const cur = this._modeMeta(s.state);
    const intermittent = /intermittent|schedul/i.test(s.state);
    const summary = `<span class="tag accent">${esc(cur.label)}</span>`;
    return this._collapse("flow", "mdi:water-pump", "Water flow", `
        ${cur.hint ? `<div class="muted small" style="margin:-2px 2px 10px">${esc(cur.hint)}</div>` : ""}
        <div class="modes">
          ${opts.map((o) => {
            const m = this._modeMeta(o);
            return `<button class="mode ${o === s.state ? "sel" : ""}" data-act="select" data-key="mode" data-opt="${esc(o)}">
              <ha-icon icon="${m.icon}"></ha-icon><span>${esc(m.label)}</span></button>`;
          }).join("")}
        </div>
        ${intermittent && (this._has("duration") || this._has("interval")) ? `
          <div class="rows" style="margin-top:8px">
            ${this._has("duration") ? `<div class="row"><div class="ri"><ha-icon icon="mdi:play-circle-outline"></ha-icon></div><div class="rt"><div class="t">Run for</div><div class="s">Pump on time</div></div>${this._stepper("duration")}</div>` : ""}
            ${this._has("interval") ? `<div class="row"><div class="ri"><ha-icon icon="mdi:pause-circle-outline"></ha-icon></div><div class="rt"><div class="t">Rest for</div><div class="s">Pause between runs</div></div>${this._stepper("interval")}</div>` : ""}
          </div>` : ""}`, { wrap: "", extra: summary });
  }

  /** Volume thresholds (e.g. 1,100 mL) move in 50 mL steps; unit-less ones are shown as %. */
  _lowThresholdStepOpts() {
    const s = this._s("low_threshold");
    const u = s?.attributes?.unit_of_measurement;
    if (!u) return { unit: "%" };
    const step = isNum(s.attributes.step) ? +s.attributes.step : 1;
    if (u === "%") return {};
    const big = /l$/i.test(u) && !/^ml$/i.test(u) ? 0.1 : /oz/i.test(u) ? 2 : 50; // L / fl oz / mL
    return step < big ? { step: big } : {};
  }

  _settingsPanel() {
    const stepRow = (key, icon, title, sub, opts) => this._has(key) ? `
      <div class="row"><div class="ri"><ha-icon icon="${icon}"></ha-icon></div>
        <div class="rt"><div class="t">${esc(title)}</div><div class="s">${esc(sub)}</div></div>${this._stepper(key, opts)}</div>` : "";
    const mode = this._state("mode") || "";
    const showFlowTimes = !/intermittent|schedul/i.test(mode);
    const inner = `
      ${this._indicatorRow()}
      ${stepRow("low_threshold", "mdi:water-alert-outline", "Low water alert", this._num("low_threshold") === 0 ? "Off – set above 0 to get warned" : "Warn when drops...", this._lowThresholdStepOpts())}
      ${stepRow("filter_cycle", "mdi:air-filter", "Filter cycle", "Replace every")}
      ${stepRow("cleaning_cycle", "mdi:spray-bottle", "Cleaning cycle", "Clean every")}
      ${showFlowTimes ? stepRow("duration", "mdi:play-circle-outline", "Dispensing duration", "Intermittent: run for") : ""}
      ${showFlowTimes ? stepRow("interval", "mdi:pause-circle-outline", "Water interval", "Intermittent: rest for") : ""}
      ${this._infoRow("mdi:wifi", "Wi-Fi", "wifi_ssid", { sub: this._fmt("wifi_signal") })}
      ${this._firmwareRow()}`;
    return this._collapse("settings", "mdi:cog-outline", "Settings", inner);
  }

  static css = `
    .hero .art { position: relative; height: 200px; background:
      radial-gradient(90% 120% at 100% 100%, var(--pl-hero-2) 0%, transparent 60%),
      linear-gradient(160deg, var(--pl-hero) 0%, color-mix(in srgb, var(--pl-hero) 70%, #0b3a66) 100%); }
    .art-ill { position: absolute; right: 18px; bottom: 6px; filter: drop-shadow(0 8px 14px rgba(0,0,0,.2)); cursor: pointer; }
    .level { position: absolute; left: 16px; bottom: 16px; z-index: 2; }
    .lvl-pct { font-size: 2.6rem; font-weight: 800; line-height: 1; letter-spacing: -0.03em; }
    .lvl-pct small { font-size: 1.1rem; font-weight: 700; margin-left: 2px; opacity: .9; }
    .lvl-sub { font-size: .85rem; opacity: .92; margin: 2px 0 8px; }
    .chip.flow { background: rgba(255,255,255,.32); }

    .wave { animation: wave 4s linear infinite; }
    .wave.w2 { animation-duration: 6s; animation-direction: reverse; }
    .bub { animation: bub 3s ease-in infinite; opacity: 0; }
    .bub.b2 { animation-delay: 1s; } .bub.b3 { animation-delay: 2s; }
    .still .wave { animation-duration: 14s; } .still .bub { animation: none; }
    @keyframes wave { from { transform: translateX(0); } to { transform: translateX(-60px); } }
    @keyframes bub { 0% { transform: translateY(0); opacity: 0; } 20% { opacity: 1; } 100% { transform: translateY(-50px); opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .wave, .bub { animation: none; } }

    .big { background: var(--pl-tile); border-radius: 16px; padding: 14px; cursor: pointer; }
    .big-v { font-size: 2rem; font-weight: 800; letter-spacing: -0.02em; }
    .big-u { font-size: .95rem; font-weight: 600; color: var(--pl-muted); margin-left: 4px; }
    .stat .val.sm { font-size: 1rem; }

    .care-card { background: var(--pl-tile); border-radius: 18px; padding: 14px 10px; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; }
    .care-card .pill { margin-top: 6px; background: var(--pl-soft); }
    .care-card .pill.armed { background: var(--pl-bad); }
    .cring { position: relative; width: 72px; height: 72px; cursor: pointer; }
    .cring-in { position: absolute; inset: 0; display: grid; place-items: center; color: var(--pl-icon); }
    .cring-in ha-icon { --mdc-icon-size: 26px; }
    .care-t { font-weight: 700; margin-top: 4px; }

    .modes { display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 8px; }
    .mode { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 12px 6px; border-radius: 16px; background: var(--pl-tile); font-size: .78rem; font-weight: 600; border: 2px solid transparent; transition: all .2s; text-align: center; }
    .mode ha-icon { --mdc-icon-size: 24px; color: var(--pl-muted); }
    .mode.sel { border-color: var(--pl-accent); background: var(--pl-soft-2); color: var(--pl-accent); }
    .mode.sel ha-icon { color: var(--pl-accent); }
  `;
}

/* ------------------------------------------------------------------ */
/* Visual editor (rendered by Home Assistant via getConfigForm)        */
/* ------------------------------------------------------------------ */

const LABELS = {
  device_id: "Petlibro device",
  name: "Card title",
  pet_name: "Pet's name",
  hide_camera: "Start with camera hidden",
  camera: "Camera entity",
  camera_refresh: "Camera snapshot refresh",
  tank_capacity: "Tank capacity",
  collapse_plans: "Collapse “Meal plans”",
  collapse_flow: "Collapse “Water flow”",
  collapse_care: "Collapse “Care”",
  hide_plans: "Hide “Meal plans” section",
  hide_flow: "Hide “Water flow” section",
  hide_care: "Hide “Care” section",
  hide_settings: "Hide “Settings” section",
  expand_settings: "Expand “Settings”",
  accent: "Header colour",
  accent_2: "Header colour 2",
  title_color: "Titles colour",
  card_background: "Card background",
  section_background: "Sections background",
  tile_color: "Tiles colour",
  button_color: "Buttons colour",
  icon_color: "Icons colour",
  switch_color: "Switches colour",
  device: "Entity prefix",
  camera_device: "Camera entity prefix",
};
const HELPERS = {
  device_id: "Pick your device – its entities are found automatically, even if you renamed them.",
  pet_name: "Used for friendly messages, e.g. “Good morning, Mochi!”",
  hide_settings: "Turn on to remove the section from the card completely.",
  hide_camera: "You can always switch with the camera button on the card.",
  camera: "Leave empty to use the feeder's own camera.",
  camera_refresh: "Default 10 s",
  tank_capacity: "Used to calculate the water level %. Default 2500 ml.",
  accent: "Header gradient. Any CSS colour, e.g. #ff8a3d",
  accent_2: "Second gradient colour (optional)",
  title_color: "Empty = follows your theme",
  card_background: "The card itself. Empty = follows your theme",
  section_background: "Meal plans, Care, Settings… boxes. Empty = light grey in light mode, subtle tint in dark mode",
  tile_color: "Small tiles inside the sections (stats, meals, chips). Empty = same as the card background",
  button_color: "Feed now, Done, −/+ and selected chips. Empty = card default",
  icon_color: "Icons in the details rows. Empty = buttons colour",
  switch_color: "Switches when on. Empty = buttons colour",
  device: "Only needed if you don't pick a device. E.g. granary_feeder for sensor.granary_feeder_…",
  camera_device: "E.g. kitchen_granary_feeder for camera.kitchen_granary_feeder",
};

const APPEARANCE_AND_ADVANCED = (advanced) => [
  { type: "expandable", name: "", flatten: true, title: "Header", icon: "mdi:image-filter-hdr", schema: [
    { type: "grid", name: "", flatten: true, schema: [
      { name: "accent", selector: { text: {} } },
      { name: "accent_2", selector: { text: {} } },
    ] },
  ] },
  { type: "expandable", name: "", flatten: true, title: "Colours", icon: "mdi:palette-outline", schema: [
    { type: "grid", name: "", flatten: true, schema: [
      { name: "title_color", selector: { text: {} } },
      { name: "card_background", selector: { text: {} } },
      { name: "section_background", selector: { text: {} } },
      { name: "tile_color", selector: { text: {} } },
      { name: "button_color", selector: { text: {} } },
      { name: "icon_color", selector: { text: {} } },
      { name: "switch_color", selector: { text: {} } },
    ] },
  ] },
  { type: "expandable", name: "", flatten: true, title: "Advanced", icon: "mdi:cog-outline", schema:
    advanced.map((name) => ({ name, selector: { text: {} } })) },
];

function configForm(schema) {
  return {
    schema,
    computeLabel: (s) => LABELS[s.name],
    computeHelper: (s) => HELPERS[s.name],
    assertConfig: (config) => {
      if (config.entities !== undefined && (typeof config.entities !== "object" || Array.isArray(config.entities))) {
        throw new Error("`entities` must be a mapping of slot: entity_id");
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Register                                                            */
/* ------------------------------------------------------------------ */

if (!customElements.get("petlibro-feeder-card")) customElements.define("petlibro-feeder-card", PetlibroFeederCard);
if (!customElements.get("petlibro-fountain-card")) customElements.define("petlibro-fountain-card", PetlibroFountainCard);

window.customCards = window.customCards || [];
window.customCards.push(
  { type: "petlibro-feeder-card", name: "Petlibro Feeder", description: "Friendly app-style card for Petlibro Granary feeders (PLAF203).", preview: true, documentationURL: "https://github.com/jjjonesjr33/petlibro" },
  { type: "petlibro-fountain-card", name: "Petlibro Fountain", description: "Friendly app-style card for Petlibro Dockstream fountains (PLWF106).", preview: true, documentationURL: "https://github.com/jjjonesjr33/petlibro" },
);

console.info(`%c PETLIBRO-CARDS %c v${PL_VERSION} `, "background:#ff8a3d;color:#fff;font-weight:700;border-radius:4px 0 0 4px;padding:2px 6px", "background:#1fa9e6;color:#fff;border-radius:0 4px 4px 0;padding:2px 6px");
