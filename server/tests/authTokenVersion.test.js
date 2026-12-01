const assert = require("node:assert/strict");
const { test } = require("node:test");
const { isTokenVersionCurrent } = require("../utils/tokenVersion");

test("legacy JWTs work for version-zero accounts until password reset", () => {
  assert.equal(isTokenVersionCurrent({ id: "user-1" }, { authTokenVersion: 0 }), true);
  assert.equal(isTokenVersionCurrent({ id: "user-1" }, { authTokenVersion: 1 }), false);
});

test("only JWTs issued for the current token version remain valid", () => {
  assert.equal(
    isTokenVersionCurrent({ id: "user-1", tokenVersion: 2 }, { authTokenVersion: 2 }),
    true
  );
  assert.equal(
    isTokenVersionCurrent({ id: "user-1", tokenVersion: 1 }, { authTokenVersion: 2 }),
    false
  );
});
