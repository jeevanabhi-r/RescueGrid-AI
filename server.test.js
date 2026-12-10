const assert = require("node:assert/strict");
const { test } = require("node:test");

process.env.AI_PROVIDER = "gemini";
process.env.GEMINI_API_KEY = "mock-test-key";
process.env.GROQ_API_KEY = "mock-test-key";

const server = require("./server");
const realFetch = global.fetch;

const mission = {
  stock: [{ id: "A", water: 100, food: 50, medicine: 20 }],
  vehicles: [{ id: "V1", home: "A", capacity: 50 }],
  requests: [{ id: "R1", zone: "B", item: "water", qty: 40, priority: 3 }],
  edges: [{ a: "A", b: "B", km: 5 }],
};

test("Backend API integration", async (t) => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  const base = `http://127.0.0.1:${server.address().port}`;

  const analyze = (body) =>
    realFetch(base + "/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });

  try {
    await t.test("Dashboard returns HTTP 200", async () => {
      const response = await realFetch(base);
      assert.equal(response.status, 200);
    });

    await t.test("Status endpoint", async () => {
      const response = await realFetch(base + "/api/status");
      assert.equal(response.status, 200);
      assert.equal((await response.json()).provider, "gemini");
    });

    await t.test("Unknown endpoint returns 404", async () => {
      const response = await realFetch(base + "/unknown");
      assert.equal(response.status, 404);
    });

    await t.test("Malformed JSON returns 400", async () => {
      const response = await analyze("{invalid");
      assert.equal(response.status, 400);
    });

    await t.test("Invalid mission returns 400", async () => {
      const response = await analyze("{}");
      assert.equal(response.status, 400);
    });

    await t.test("Gemini analysis succeeds", async () => {
      global.fetch = async () =>
        Response.json({
          choices: [{ message: { content: "Mock analysis" } }],
        });

      const response = await analyze(JSON.stringify(mission));
      assert.equal(response.status, 200);

      const data = await response.json();
      assert.equal(data.provider, "gemini");
      assert.ok(data.risk && data.logistics && data.coordinator);
    });

    await t.test("Automatic Groq fallback", async () => {
      global.fetch = async (url) => {
        if (String(url).includes("googleapis.com")) {
          return new Response("", { status: 503 });
        }

        return Response.json({
          choices: [{ message: { content: "Mock fallback" } }],
        });
      };

      const response = await analyze(JSON.stringify(mission));
      assert.equal(response.status, 200);
      assert.equal((await response.json()).provider, "groq");
    });

    await t.test("Both providers unavailable", async () => {
      global.fetch = async () => new Response("", { status: 503 });

      const response = await analyze(JSON.stringify(mission));
      assert.equal(response.status, 503);
    });
    await t.test("Oversized request returns 413", async () => {
      const response = await analyze("x".repeat(100001));
      assert.equal(response.status, 413);
    });

    await t.test("Rate limit returns 429", async () => {
      global.fetch = async () =>
        Response.json({
          choices: [{ message: { content: "Mock analysis" } }],
        });

      for (let i = 0; i < 7; i++) {
        const response = await analyze(JSON.stringify(mission));
        assert.equal(response.status, 200);
      }

      const response = await analyze(JSON.stringify(mission));
      assert.equal(response.status, 429);
      assert.equal(response.headers.get("retry-after"), "60");
    });
  } finally {
    global.fetch = realFetch;
    await new Promise((resolve) => server.close(resolve));
  }
});
