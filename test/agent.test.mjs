import assert from "node:assert/strict";
import test from "node:test";
import { agent, connect } from "../pi-roam-plus.agent.js";

const gateway = { v1: "http://127.0.0.1:1234/v1", key: "test-only" };
const entries = (...models) => connect({ gateway, models }).providers.magpie.models;

test("manages only the default Pi's Magpie provider, without pinning a session model", () => {
  assert.equal(agent.id, "pi-roam");
  assert.equal(agent.config, "~/.config/pi/server/default/models.json");
  assert.deepEqual(agent.merge, ["providers"]);
  assert.equal(agent.model, undefined);
  const models = [{ id: "a/b" }];
  assert.deepEqual(connect({ gateway, models, decisionModels: [{ id: "hidden" }] }), {
    providers: { magpie: { baseUrl: gateway.v1, api: "openai-completions", apiKey: gateway.key, models } },
  });
});

test("DeepSeek 1214 retains its full window, output, vision, thinking and base prices", () => {
  const id = "ollama-cloud/deepseek-v4.1-flash:1214";
  const [model] = entries({
    id, name: " Flash 1214 ", context: 1048576, output: 384000, images: true,
    efforts: ["low", "high", "max"],
    pricing: { prompt: "0.00000015", completion: "0.0000006", input_cache_read: "0.000000003" },
  });
  assert.deepEqual(model, {
    id, name: "Flash 1214", contextWindow: 1048576, maxTokens: 384000,
    input: ["text", "image"], reasoning: true,
    thinkingLevelMap: { off: null, minimal: null, low: "low", medium: null, high: "high", xhigh: null, max: "max" },
    cost: { input: 0.15, output: 0.6, cacheRead: 0.003, cacheWrite: 0 },
  });
});

test("keeps independent limits and bounds output by a known window", () => {
  assert.deepEqual(entries(
    { id: "a", context: 8192, output: 9000 },
    { id: "b", output: 2048 },
    { id: "c", context: 200000 },
  ), [
    { id: "a", contextWindow: 8192, maxTokens: 8192 },
    { id: "b", maxTokens: 2048 },
    { id: "c", contextWindow: 200000 },
  ]);
});

test("unknown and malformed facts leave Pi defaults intact", () => {
  for (const value of [0, null, -1, 0.1, "128", true, Infinity, NaN, 2 ** 53]) {
    assert.deepEqual(entries({
      id: "plain", name: " ", context: value, output: value, images: "false",
      efforts: ["none", "unavailable", null], pricing: { prompt: "-1", completion: "0" },
    }), [{ id: "plain" }]);
  }
});

test("represents Magpie aliases and prefers exact levels", () => {
  const [one, two] = entries(
    { id: "a", efforts: ["none", "light", "extra_high", "ultra"] },
    { id: "b", efforts: ["low", "light", "extra_high", "xhigh", "persistent"] },
  );
  assert.deepEqual(one.thinkingLevelMap, {
    off: "none", minimal: null, low: "light", medium: null, high: null, xhigh: "extra_high", max: null,
  });
  assert.equal(two.thinkingLevelMap.low, "low");
  assert.equal(two.thinkingLevelMap.xhigh, "xhigh");
});

test("distinguishes zero price from no price and converts cache writes", () => {
  const [model] = entries({ id: "free", pricing: { prompt: "0", completion: "0", input_cache_write: "0.0000025" } });
  assert.deepEqual(model.cost, { input: 0, output: 0, cacheRead: 0, cacheWrite: 2.5 });
});

test("preserves catalog order, skips invalid and repeated IDs, and stops an invalid empty write", () => {
  assert.deepEqual(entries(null, {}, { id: " " }, { id: "b" }, { id: "a" }, { id: "b" }), [{ id: "b" }, { id: "a" }]);
  for (const models of [[], null, {}, [null, { id: 123 }]]) {
    assert.throws(() => connect({ gateway, models }), /No models visible/);
  }
});
