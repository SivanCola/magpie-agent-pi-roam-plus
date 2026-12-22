// Test the installed Pi Roam provider and Pi AI request builder without a real key or a network call.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { pathToFileURL } from "node:url";
import { connect } from "../pi-roam-plus.agent.js";

const root = process.env.PI_ROAM_RUNTIME || "/Applications/Pi Roam.app/Contents/Resources/runtime/pi-roam";
const packages = pathToFileURL(root + "/node_modules/@earendil-works/");
const plugins = new URL("pi-roam/plugins/", packages);
// Pi ships its provider as TypeScript under node_modules, where Node skips type stripping.
registerHooks({
  load(url, context, next) {
    if (!url.startsWith(plugins.href) || !url.endsWith(".ts")) return next(url, context);
    const source = stripTypeScriptTypes(readFileSync(new URL(url), "utf8"));
    return { format: "module", shortCircuit: true, source };
  },
});
const { composeModels } = await import(new URL("providers/compose.ts", plugins));
const { checkConfig } = await import(new URL("providers/check-config.ts", plugins));
const { getSupportedThinkingLevels } = await import(new URL("pi-ai/dist/models.js", packages));
const { streamSimple } = await import(new URL("pi-ai/dist/api/openai-completions.js", packages));
const id = "ollama-cloud/deepseek-v4.1-flash:1214";
const gateway = { v1: "http://127.0.0.1:1/v1", key: "fixture-only" };
const models = [
  { id, context: 1048576, output: 384000, efforts: ["low", "high", "max"], images: true,
    pricing: { prompt: "0.00000015", completion: "0.0000006" } },
  { id: "fixture/unknown" },
];
const provider = connect({ gateway, models }).providers.magpie;
const checked = checkConfig({ kind: "compatible" }, provider, { kind: "file", layer: "pi", key: "magpie" });
assert.equal(checked.kind, "ok");
const [model, unknown] = composeModels("magpie", [], checked.config).models;
assert.equal(model.contextWindow, 1048576);
assert.equal(model.maxTokens, 384000);
assert.deepEqual(model.input, ["text", "image"]);
assert.deepEqual(getSupportedThinkingLevels(model), ["low", "high", "max"]);
assert.deepEqual(getSupportedThinkingLevels(unknown), ["off"]);
assert.deepEqual(unknown.input, ["text"]);
assert.equal(unknown.contextWindow, 128000);

let payload;
const stream = streamSimple(model, { messages: [{ role: "user", content: "test", timestamp: 1 }] }, {
  apiKey: gateway.key, reasoning: "medium", maxRetries: 0,
  async fetch(_url, init) {
    payload = JSON.parse(init.body);
    const chunk = { choices: [{ index: 0, delta: { role: "assistant", content: "ok" }, finish_reason: "stop" }] };
    return new Response("data: " + JSON.stringify(chunk) + "\n\ndata: [DONE]\n\n", {
      headers: { "content-type": "text/event-stream" },
    });
  },
});
const response = await stream.result();
assert.equal(response.stopReason, "stop", response.errorMessage);
assert.equal(payload.model, id);
assert.equal(payload.max_completion_tokens ?? payload.max_tokens, 384000);
assert.equal(payload.reasoning_effort, "high");
console.log("Pi accepted the provider, composed the model and sent the expected limits and effort to a mock stream.");
