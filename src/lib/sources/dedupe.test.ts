import assert from "node:assert/strict";
import { describe, it } from "node:test";

function dedupeKey(sourceId: string, externalId: string) {
  return `${sourceId}::${externalId}`;
}

describe("dedupe key", () => {
  it("joins source and external id", () => {
    assert.equal(dedupeKey("hn", "123"), "hn::123");
  });
});
