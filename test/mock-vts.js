// VTube Studio Public API のモックサーバー（テスト用）
// 公式仕様（github.com/DenchiSoft/VTubeStudio）のうち、このツールが使う部分だけを再現する。
"use strict";
const { WebSocketServer } = require("ws");

const ERR = {
  RequestRequiresAuthentication: 8,
  TokenRequestDenied: 50,
  TokenRequestCurrentlyOngoing: 51,
  PluginNameInvalid: 52,
  PluginDeveloperInvalid: 53,
  PluginIconInvalid: 54,
  ParameterNotFound: 300,
  CustomParamNameInvalid: 352,
  CustomParamValuesInvalid: 353,
  CustomParamAlreadyCreatedByOtherPlugin: 354,
  InjectDataNoDataProvided: 450,
  InjectDataParamNameNotFound: 453,
  UnknownMessageType: 4,
};

const DEFAULT_PARAMS = [
  // name, min, max, default
  ["FacePositionX", -15, 15, 0],
  ["FaceAngleX", -30, 30, 0],
  ["MouthSmile", 0, 1, 0],
  ["MouthOpen", 0, 1, 0],
  ["Brows", 0, 1, 0.5],
  ["BrowLeftY", 0, 1, 0.5],
  ["BrowRightY", 0, 1, 0.5],
  ["EyeOpenLeft", 0, 1, 1],
  ["EyeOpenRight", 0, 1, 1],
];

/** Base64 の PNG なら幅と高さを返す（JPGは使わないので見ない） */
function iconSize(b64) {
  if (typeof b64 !== "string" || /^data:/.test(b64)) return null;
  const buf = Buffer.from(b64, "base64");
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

class MockVTS {
  constructor(opts = {}) {
    this.port = opts.port || 0;
    this.tokenMode = opts.tokenMode || "approve"; // approve | deny | manual
    this.tokenDelayMs = opts.tokenDelayMs ?? 50;
    this.validTokens = new Set();
    this.tokenRequests = 0;
    this.authRequests = [];
    this.params = new Map();
    for (const [name, min, max, def] of DEFAULT_PARAMS) {
      this.params.set(name, { name, addedBy: "VTube Studio", value: def, min, max, defaultValue: def, custom: false });
    }
    this.log = [];            // {t, type, data}
    this.injects = [];        // {t, id, value, conn}
    this.created = [];        // ParameterCreationRequest data
    this.pendingManual = [];
    this.connections = new Set();
    this.connectCount = 0;
    this.wss = null;
  }

  start() {
    return new Promise((resolve, reject) => {
      this.wss = new WebSocketServer({ port: this.port });
      this.wss.once("listening", () => { this.port = this.wss.address().port; resolve(this); });
      this.wss.once("error", reject);
      this.wss.on("connection", (ws, req) => this._onConnection(ws, req));
    });
  }

  async stop() {
    for (const ws of this.connections) ws.terminate();
    this.connections.clear();
    if (this.wss) await new Promise((r) => this.wss.close(() => r()));
    this.wss = null;
  }

  /** VTSが落ちた／APIをOFFにした状態をまねる（接続だけ切る） */
  dropAll() { for (const ws of this.connections) ws.terminate(); }

  setValue(name, value) { this.params.get(name).value = value; }

  _onConnection(ws, req) {
    this.connectCount++;
    const conn = { id: this.connectCount, ws, authed: false, origin: req.headers.origin || null };
    this.lastOrigin = conn.origin;
    this.connections.add(ws);
    ws.on("close", () => this.connections.delete(ws));
    ws.on("message", (raw) => this._onMessage(conn, raw));
  }

  _send(conn, req, messageType, data) {
    if (conn.ws.readyState !== 1) return;
    conn.ws.send(JSON.stringify({
      apiName: "VTubeStudioPublicAPI", apiVersion: "1.0",
      timestamp: Date.now(), requestID: req.requestID, messageType, data,
    }));
  }
  _error(conn, req, errorID, message) { this._send(conn, req, "APIError", { errorID, message }); }

  _onMessage(conn, raw) {
    let req;
    try { req = JSON.parse(raw); } catch (e) { return; }
    const t = Date.now();
    this.log.push({ t, type: req.messageType, data: req.data, conn: conn.id });
    if (req.apiName !== "VTubeStudioPublicAPI" || req.apiVersion !== "1.0") {
      return this._error(conn, req, 1, "API name or version invalid");
    }
    const d = req.data || {};
    const nameOk = (s) => typeof s === "string" && s.length >= 3 && s.length <= 32;
    switch (req.messageType) {
      case "APIStateRequest":
        return this._send(conn, req, "APIStateResponse", { active: true, vTubeStudioVersion: "mock", currentSessionAuthenticated: conn.authed });

      case "AuthenticationTokenRequest": {
        if (!nameOk(d.pluginName)) return this._error(conn, req, ERR.PluginNameInvalid, "pluginName invalid");
        if (!nameOk(d.pluginDeveloper)) return this._error(conn, req, ERR.PluginDeveloperInvalid, "pluginDeveloper invalid");
        // pluginIcon は任意。送るなら Base64 の PNG か JPG で、ちょうど 128×128
        if (d.pluginIcon !== undefined) {
          const size = iconSize(d.pluginIcon);
          if (!size || size.w !== 128 || size.h !== 128) return this._error(conn, req, ERR.PluginIconInvalid, "pluginIcon invalid");
          this.lastIcon = d.pluginIcon;
        }
        this.tokenRequests++;
        conn.tokenPlugin = d.pluginName + "|" + d.pluginDeveloper;
        const respond = (approve) => {
          if (approve) {
            const token = "tok-" + Math.random().toString(36).slice(2);
            this.validTokens.add(conn.tokenPlugin + "|" + token);
            this._send(conn, req, "AuthenticationTokenResponse", { authenticationToken: token });
          } else {
            this._error(conn, req, ERR.TokenRequestDenied, "User has denied API access for your plugin.");
          }
        };
        if (this.tokenMode === "manual") { this.pendingManual.push(respond); return; }
        setTimeout(() => respond(this.tokenMode === "approve"), this.tokenDelayMs);
        return;
      }

      case "AuthenticationRequest": {
        this.authRequests.push(d);
        if (!nameOk(d.pluginName) || !nameOk(d.pluginDeveloper)) return this._error(conn, req, ERR.PluginNameInvalid, "names invalid");
        const ok = this.validTokens.has(d.pluginName + "|" + d.pluginDeveloper + "|" + d.authenticationToken);
        conn.authed = ok;
        if (ok) conn.plugin = d.pluginName;
        return this._send(conn, req, "AuthenticationResponse", { authenticated: ok, reason: ok ? "Token valid. The plugin is authenticated." : "Token invalid." });
      }
    }

    if (!conn.authed) return this._error(conn, req, ERR.RequestRequiresAuthentication, "Request requires authentication");

    switch (req.messageType) {
      case "InputParameterListRequest": {
        const ser = (p) => ({ name: p.name, addedBy: p.addedBy, value: p.value, min: p.min, max: p.max, defaultValue: p.defaultValue });
        const all = [...this.params.values()];
        return this._send(conn, req, "InputParameterListResponse", {
          modelLoaded: true, modelName: "MockModel", modelID: "mock",
          customParameters: all.filter((p) => p.custom).map(ser),
          defaultParameters: all.filter((p) => !p.custom).map(ser),
        });
      }
      case "ParameterValueRequest": {
        const p = this.params.get(d.name);
        if (!p) return this._error(conn, req, ERR.ParameterNotFound, "Parameter not found: " + d.name);
        return this._send(conn, req, "ParameterValueResponse",
          { name: p.name, addedBy: p.addedBy, value: p.value, min: p.min, max: p.max, defaultValue: p.defaultValue });
      }
      case "ParameterCreationRequest": {
        if (typeof d.parameterName !== "string" || !/^[A-Za-z0-9]{4,32}$/.test(d.parameterName)) {
          return this._error(conn, req, ERR.CustomParamNameInvalid, "Parameter name invalid");
        }
        const min = d.min, max = d.max, def = d.defaultValue;
        if (![min, max, def].every((v) => typeof v === "number" && isFinite(v)) || min >= max || def < min || def > max ||
            Math.abs(min) > 1000000 || Math.abs(max) > 1000000) {
          return this._error(conn, req, ERR.CustomParamValuesInvalid, "min/max/default invalid");
        }
        const ex = this.params.get(d.parameterName);
        if (ex && (!ex.custom || ex.addedBy !== conn.plugin)) {
          return this._error(conn, req, ERR.CustomParamAlreadyCreatedByOtherPlugin, "Parameter already exists");
        }
        this.created.push({ ...d, t: Date.now() });
        this.params.set(d.parameterName, {
          name: d.parameterName, addedBy: conn.plugin, value: ex ? ex.value : def, min, max, defaultValue: def, custom: true,
        });
        return this._send(conn, req, "ParameterCreationResponse", { parameterName: d.parameterName });
      }
      case "InjectParameterDataRequest": {
        const vals = d.parameterValues;
        if (!Array.isArray(vals) || !vals.length) return this._error(conn, req, ERR.InjectDataNoDataProvided, "No data");
        for (const v of vals) {
          if (!this.params.has(v.id)) return this._error(conn, req, ERR.InjectDataParamNameNotFound, "Parameter not found: " + v.id);
        }
        for (const v of vals) {
          this.injects.push({ t: Date.now(), id: v.id, value: v.value, conn: conn.id, mode: d.mode, faceFound: d.faceFound });
          this.params.get(v.id).value = v.value;
        }
        return this._send(conn, req, "InjectParameterDataResponse", {});
      }
      default:
        return this._error(conn, req, ERR.UnknownMessageType, "Unknown message type");
    }
  }

  /** 指定パラメータへの注入の最大間隔（ms）を区間ごとに返す */
  maxGap(id, from, to) {
    const ts = this.injects.filter((x) => x.id === id && x.t >= from && x.t <= to).map((x) => x.t);
    if (!ts.length) return Infinity;
    let gap = ts[0] - from;
    for (let i = 1; i < ts.length; i++) gap = Math.max(gap, ts[i] - ts[i - 1]);
    return Math.max(gap, to - ts[ts.length - 1]);
  }
  rate(id, from, to) {
    return this.injects.filter((x) => x.id === id && x.t >= from && x.t <= to).length / ((to - from) / 1000);
  }
}

module.exports = { MockVTS, ERR };

if (require.main === module) {
  // 手動確認用: node test/mock-vts.js [port]  … 笑顔と眉がゆっくり動く
  const m = new MockVTS({ port: +process.argv[2] || 8001 });
  m.start().then(() => {
    console.log("Mock VTS listening on ws://localhost:" + m.port);
    const t0 = Date.now();
    setInterval(() => {
      const s = (Math.sin((Date.now() - t0) / 1500) + 1) / 2;
      m.setValue("MouthSmile", s);
      m.setValue("BrowLeftY", 0.5 - 0.4 * s); // 笑うと困り眉方向へ下がる
      m.setValue("BrowRightY", 0.5 - 0.3 * s);
    }, 33);
  });
}
