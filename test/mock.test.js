// モックサーバー自体が仕様どおりに振る舞うかの確認（Node標準のWebSocketクライアントで）
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { MockVTS, ERR } = require("./mock-vts");

function client(port) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket("ws://localhost:" + port);
    let seq = 0;
    const pending = new Map();
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); const p = pending.get(m.requestID); if (p) { pending.delete(m.requestID); p(m); } };
    ws.onopen = () => resolve({
      ws,
      req: (messageType, data) => new Promise((r) => {
        const requestID = "t" + (++seq);
        pending.set(requestID, r);
        ws.send(JSON.stringify({ apiName: "VTubeStudioPublicAPI", apiVersion: "1.0", requestID, messageType, data }));
      }),
    });
    ws.onerror = reject;
  });
}
const P = { pluginName: "Komari Brow Fix", pluginDeveloper: "Benimaru Expression Lab" };

test("モック：認証2段階・一覧・作成・注入・エラー", async () => {
  const m = await new MockVTS({ port: 0 }).start();
  try {
    const c = await client(m.port);
    let r = await c.req("InputParameterListRequest");
    assert.equal(r.messageType, "APIError");
    assert.equal(r.data.errorID, ERR.RequestRequiresAuthentication);

    r = await c.req("AuthenticationRequest", { ...P, authenticationToken: "bogus" });
    assert.equal(r.data.authenticated, false);
    r = await c.req("AuthenticationTokenRequest", P);
    const token = r.data.authenticationToken;
    assert.ok(token);
    r = await c.req("AuthenticationRequest", { ...P, authenticationToken: token });
    assert.equal(r.data.authenticated, true);
    // 名前が違うと同じトークンでも通らない
    const c2 = await client(m.port);
    r = await c2.req("AuthenticationRequest", { pluginName: "Other", pluginDeveloper: P.pluginDeveloper, authenticationToken: token });
    assert.equal(r.data.authenticated, false);

    r = await c.req("InputParameterListRequest");
    assert.ok(r.data.defaultParameters.some((p) => p.name === "MouthSmile"));

    r = await c.req("ParameterCreationRequest", { parameterName: "bad name!", min: 0, max: 1, defaultValue: 0 });
    assert.equal(r.data.errorID, ERR.CustomParamNameInvalid);
    r = await c.req("ParameterCreationRequest", { parameterName: "KomariBrowFixL", min: 0, max: 1, defaultValue: 0.5 });
    assert.equal(r.messageType, "ParameterCreationResponse");

    r = await c.req("InjectParameterDataRequest", { mode: "set", faceFound: false, parameterValues: [{ id: "Nope", value: 1 }] });
    assert.equal(r.data.errorID, ERR.InjectDataParamNameNotFound);
    r = await c.req("InjectParameterDataRequest", { mode: "set", faceFound: false, parameterValues: [{ id: "KomariBrowFixL", value: 0.3 }] });
    assert.equal(r.messageType, "InjectParameterDataResponse");
    r = await c.req("ParameterValueRequest", { name: "KomariBrowFixL" });
    assert.equal(r.data.value, 0.3);
    c.ws.close(); c2.ws.close();
  } finally { await m.stop(); }
});

test("モック：拒否モードでは errorID 50", async () => {
  const m = await new MockVTS({ port: 0, tokenMode: "deny" }).start();
  try {
    const c = await client(m.port);
    const r = await c.req("AuthenticationTokenRequest", P);
    assert.equal(r.data.errorID, ERR.TokenRequestDenied);
    c.ws.close();
  } finally { await m.stop(); }
});
