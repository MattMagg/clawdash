import test from "node:test";
import assert from "node:assert/strict";
import { __testables } from "./use-session-stream";

const { initialState, streamReducer, extractDeltaText } = __testables;

test("CHAT_ERROR updates completion sequence so history refetch can trigger", () => {
  const next = streamReducer(initialState, {
    type: "CHAT_ERROR",
    runId: "run-1",
    seq: 7,
    errorMessage: "boom",
  });

  assert.equal(next.lastCompletedSeq, 7);
  assert.equal(next.isStreaming, false);
  assert.equal(next.streamingContent, "");
  assert.equal(next.error, "boom");
});

test("CHAT_ABORTED updates completion sequence so history refetch can trigger", () => {
  const next = streamReducer(initialState, {
    type: "CHAT_ABORTED",
    runId: "run-1",
    seq: 8,
  });

  assert.equal(next.lastCompletedSeq, 8);
  assert.equal(next.isStreaming, false);
  assert.equal(next.streamingContent, "");
});

test("extractDeltaText strips leading routing tags from string and object payloads", () => {
  assert.equal(extractDeltaText("[[reply_to_current]] hello"), "hello");
  assert.equal(extractDeltaText({ text: "[[routing:direct]] world" }), "world");
  assert.equal(
    extractDeltaText({
      content: [{ type: "text", text: "[[agent:main]] one" }, { type: "text", text: " two" }],
    }),
    "one two"
  );
});
