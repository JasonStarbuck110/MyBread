const assert = require("node:assert/strict");
const test = require("node:test");
const {
    QUEST_POOL,
    chooseDailyQuests,
    progressFor,
    utcDay
} = require("../services/dailyQuestLogic");

test("daily selection returns three different quests from the pool", () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
        const selection = chooseDailyQuests();
        assert.equal(selection.length, 3);
        assert.equal(new Set(selection.map(quest => quest.questId)).size, 3);
        assert.ok(selection.every(quest =>
            QUEST_POOL.some(candidate => candidate.questId === quest.questId)
        ));
    }
});

test("quest progress reads the corresponding activity metric", () => {
    const activity = {
        investedCents: 750,
        miniLessonCount: 2,
        quizCount: 1
    };

    assert.equal(progressFor("invest-5", activity), 750);
    assert.equal(progressFor("invest-10", activity), 750);
    assert.equal(progressFor("lesson-1", activity), 2);
    assert.equal(progressFor("lesson-2", activity), 2);
    assert.equal(progressFor("quiz-1", activity), 1);
    assert.throws(() => progressFor("unknown", activity), /Unknown daily quest/);
});

test("daily reset boundaries use UTC midnight", () => {
    const day = utcDay(new Date("2026-12-01T06:30:00.000Z"));

    assert.equal(day.dayKey, "2026-12-01");
    assert.equal(day.start.toISOString(), "2026-12-01T00:00:00.000Z");
    assert.equal(day.end.toISOString(), "2026-12-02T00:00:00.000Z");
});
