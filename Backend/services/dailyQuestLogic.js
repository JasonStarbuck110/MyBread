const DAY_MS = 24 * 60 * 60 * 1000;

const QUEST_POOL = [
    {
        questId: "invest-5",
        title: "Invest $5",
        description: "Buy at least $5.00 worth of stocks today.",
        difficulty: "medium",
        target: 500,
        rewardXp: 50
    },
    {
        questId: "lesson-1",
        title: "Study a mini lesson",
        description: "Complete or review a mini lesson today.",
        difficulty: "easy",
        target: 1,
        rewardXp: 25
    },
    {
        questId: "quiz-1",
        title: "Take a quiz",
        description: "Complete or review a quiz today.",
        difficulty: "easy",
        target: 1,
        rewardXp: 25
    },
    {
        questId: "invest-10",
        title: "Invest $10",
        description: "Buy at least $10.00 worth of stocks today.",
        difficulty: "hard",
        target: 1000,
        rewardXp: 100
    },
    {
        questId: "lesson-2",
        title: "Study two mini lessons",
        description: "Complete or review two different mini lessons today.",
        difficulty: "medium",
        target: 2,
        rewardXp: 50
    }
];

function utcDay(now) {
    const start = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
    ));
    return {
        dayKey: start.toISOString().slice(0, 10),
        start,
        end: new Date(start.getTime() + DAY_MS)
    };
}

function chooseDailyQuests() {
    const shuffled = [...QUEST_POOL];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] =
            [shuffled[swapIndex], shuffled[index]];
    }
    return shuffled.slice(0, 3);
}

function progressFor(questId, activity) {
    switch (questId) {
        case "invest-5":
        case "invest-10":
            return activity.investedCents;
        case "lesson-1":
        case "lesson-2":
            return activity.miniLessonCount;
        case "quiz-1":
            return activity.quizCount;
        default:
            throw new Error(`Unknown daily quest: ${questId}`);
    }
}

module.exports = {
    QUEST_POOL,
    chooseDailyQuests,
    progressFor,
    utcDay
};
