const express = require("express");
const mongoose = require("mongoose");
const DailyQuest = require("../models/DailyQuest");
const ExpTransaction = require("../models/ExpTransaction");
const MiniLessonCompletion = require("../models/MiniLessonCompletion");
const QuizAttempt = require("../models/QuizAttempt");
const StudentProgress = require("../models/StudentProgress");
const TradingPortfolio = require("../models/TradingPortfolio");
const { authenticateToken, requireRole } = require("../middleware/auth");
const { LESSON_CATALOG } = require("../learning/lessonCatalog");
const {
    chooseDailyQuests,
    progressFor,
    utcDay
} = require("../services/dailyQuestLogic");

const router = express.Router();

const asyncRoute = handler => (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
};

async function getOrCreateDailyQuest(studentId, dayKey) {
    let dailyQuest = await DailyQuest.findOne({ studentId, dayKey });
    if (dailyQuest) return dailyQuest;

    // If not found, create a new daily quest assignment
    try {
        dailyQuest = await DailyQuest.create({
            studentId,
            dayKey,
            quests: chooseDailyQuests()
        });
        return dailyQuest;
    } catch (error) {
        if (error.code !== 11000) throw error;
        dailyQuest = await DailyQuest.findOne({ studentId, dayKey });
        if (!dailyQuest) throw error;
        return dailyQuest;
    }
}
// Load the student's invested amount, completed mini lessons, and quiz attempts
async function loadActivity(studentId, assignment, day) {
    const [portfolio, reviewedMiniLessons, completedMiniLessons, quizCount] =
        await Promise.all([
            TradingPortfolio.findOne({ studentId })
                .select("transactions").lean(),
            DailyQuest.findById(assignment._id)
                .select("reviewedMiniLessonIds").lean(),
            MiniLessonCompletion.find({
                studentId,
                completedAt: { $gte: day.start, $lt: day.end }
            }).select("lessonId sectionIndex").lean(),
            QuizAttempt.countDocuments({
                studentId,
                attemptedAt: { $gte: day.start, $lt: day.end }
            })
        ]);
    const miniLessonIds = new Set([
        ...(reviewedMiniLessons?.reviewedMiniLessonIds ?? []),
        ...completedMiniLessons.map(completion =>
            `${completion.lessonId}:${completion.sectionIndex}`
        )
    ]);
    const investedCents = (portfolio?.transactions ?? []).reduce(
        (total, transaction) => {
            const timestamp = Date.parse(transaction.timestamp);
            return transaction.type === "BUY" &&
                timestamp >= day.start.getTime() &&
                timestamp < day.end.getTime()
                ? Math.min(total + transaction.amountCents, 1000)
                : total;
        },
        0
    );

    return {
        investedCents,
        miniLessonCount: miniLessonIds.size,
        quizCount
    };
}
// Check for completed quests and award experience points
async function awardCompletedQuests(assignmentId, studentId, activity, now) {
    const session = await mongoose.startSession();
    let awardedExp = 0;
    let awardedCount = 0;

    try {
        await session.withTransaction(async () => {
            awardedExp = 0;
            awardedCount = 0;
            const assignment = await DailyQuest.findById(assignmentId)
                .session(session);
            if (!assignment) throw new Error("Daily quest assignment disappeared");

            let changed = false;
            for (const quest of assignment.quests) {
                const progress = progressFor(quest.questId, activity);
                if (progress < quest.target) continue;

                if (!quest.completedAt) {
                    quest.completedAt = now;
                    changed = true;
                }
                if (assignment.rewardedQuestIds.includes(quest.questId)) continue;

                assignment.rewardedQuestIds.push(quest.questId);
                changed = true;
                awardedExp += quest.rewardXp;
                awardedCount += 1;
                await ExpTransaction.create([{
                    studentId,
                    amount: quest.rewardXp,
                    reason: `Daily quest completed: ${quest.title}`.slice(0, 200),
                    sourceType: "quest",
                    sourceId: `${assignment.dayKey}:${quest.questId}`
                }], { session });
            }

            if (changed) await assignment.save({ session });
            if (awardedExp > 0) {
                await StudentProgress.findOneAndUpdate(
                    { studentId },
                    {
                        $inc: { totalExp: awardedExp },
                        $set: { lastActivityAt: now },
                        $setOnInsert: { studentId }
                    },
                    {
                        upsert: true,
                        setDefaultsOnInsert: true,
                        session
                    }
                );
            }
        });
    } finally {
        await session.endSession();
    }

    return { awardedExp, awardedCount };
}

router.use(authenticateToken, requireRole("student"));
// Get the daily quests for the authenticated student
router.get(
    "/",
    asyncRoute(async (req, res) => {
        const now = new Date();
        const day = utcDay(now);
        const assignment = await getOrCreateDailyQuest(req.user.id, day.dayKey);
        const activity = await loadActivity(req.user.id, assignment, day);
        const rewards = await awardCompletedQuests(
            assignment._id,
            req.user.id,
            activity,
            now
        );
        const [updatedAssignment, progress] = await Promise.all([
            DailyQuest.findById(assignment._id).lean(),
            StudentProgress.findOne({ studentId: req.user.id })
                .select("totalExp").lean()
        ]);
        const quests = updatedAssignment.quests.map(quest => {
            const currentProgress = Math.min(
                progressFor(quest.questId, activity),
                quest.target
            );
            return {
                id: quest.questId,
                title: quest.title,
                description: quest.description,
                difficulty: quest.difficulty,
                target: quest.target,
                progress: currentProgress,
                rewardXp: quest.rewardXp,
                completed: currentProgress >= quest.target,
                rewarded: updatedAssignment.rewardedQuestIds.includes(quest.questId)
            };
        });

        return res.json({
            dayKey: day.dayKey,
            quests,
            totalExp: progress?.totalExp ?? 0,
            newlyAwardedExp: rewards.awardedExp,
            newlyAwardedCount: rewards.awardedCount
        });
    })
);

router.post(
    "/lesson-review",
    asyncRoute(async (req, res) => {
        const lessonId = String(Number(req.body?.lessonId));
        const sectionIndex = Number(req.body?.sectionIndex);
        const numericLessonId = Number(lessonId);
        if (!LESSON_CATALOG[numericLessonId]) {
            return res.status(400).json({ error: "Invalid lesson ID" });
        }
        if (!Number.isInteger(sectionIndex) || sectionIndex < 0 || sectionIndex > 4) {
            return res.status(400).json({ error: "Invalid mini-lesson section" });
        }

        const { dayKey } = utcDay(new Date());
        const assignment = await getOrCreateDailyQuest(req.user.id, dayKey);
        await DailyQuest.updateOne(
            { _id: assignment._id },
            { $addToSet: { reviewedMiniLessonIds: `${lessonId}:${sectionIndex}` } }
        );

        return res.json({ recorded: true });
    })
);

module.exports = router;
