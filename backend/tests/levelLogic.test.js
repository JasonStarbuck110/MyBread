const assert = require("node:assert/strict");
const test = require("node:test");
const { levelFromXp, MAX_LEVEL } = require("../services/levelLogic");

test("levels increase by one for every 100 XP", () => {
    assert.equal(levelFromXp(0), 1);
    assert.equal(levelFromXp(99), 1);
    assert.equal(levelFromXp(100), 2);
    assert.equal(levelFromXp(250), 3);
});

test("level is capped at 999", () => {
    assert.equal(levelFromXp(100 * (MAX_LEVEL - 1)), MAX_LEVEL);
    assert.equal(levelFromXp(100_000), MAX_LEVEL);
});
