const express = require("express");
const mongoose = require("mongoose");
const DailyQuest = require("../models/DailyQuest");
const ExpTransaction = require("../models/ExpTransaction");
const MiniLessonCompletion = require("../models/MiniLessonCompletion");
const QuizAttempt = require("../models/QuizAttempt");
const StudentProgress = require("../models/StudentProgress");
const TradingPortfolio = require("../models/TradingPortfolio");
const { authenticateToken, requireRole } = require("../middleware/auth");
const lockStudentRole = require("../middleware/lockStudentRole");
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
async function claimCompletedQuest(
    assignmentId,
    studentId,
    questId,
    activity,
    now
) {
    const session = await mongoose.startSession();
    var awardedExp = 0;

    try {
        await session.withTransaction(async () => {
            awardedExp = 0;

            const assignment = await DailyQuest.findOne({
                _id: assignmentId,
                studentId
            }).session(session);

            if (!assignment) {
                throw Object.assign(
                    new Error("Daily quest assignment not found"),
                    { status: 404 }
                );
            }

            const quest = assignment.quests.find(
                q => q.questId === questId
            );

            if (!quest) {
                throw Object.assign(
                    new Error("Quest not assigned today"),
                    { status: 404 }
                );
            }

            if (assignment.rewardedQuestIds.includes(questId)) {
                return;
            }

            const progress = progressFor(questId, activity);
            if (progress < quest.target) {
                throw Object.assign(
                    new Error("Quest is not complete"),
                    { status: 400 }
                );
            }

            quest.completedAt = quest.completedAt || now;
            assignment.rewardedQuestIds.push(questId);

            await assignment.save({ session });

            await ExpTransaction.create([{
                studentId,
                amount: quest.rewardXp,
                reason: `Daily quest claimed: ${quest.title}`.slice(0, 200),
                sourceType: "quest",
                sourceId: `${assignment.dayKey}:${questId}`
            }], { session });

            await StudentProgress.findOneAndUpdate(
                { studentId },
                {
                    $inc: { totalExp: quest.rewardXp },
                    $set: { lastActivityAt: now },
                    $setOnInsert: { studentId }
                },
                {
                    upsert: true,
                    setDefaultsOnInsert: true,
                    session
                }
            );

            awardedExp = quest.rewardXp;
        });
    } finally {
        await session.endSession();
    }

    return awardedExp;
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
            newlyAwardedExp: 0,
            newlyAwardedCount: 0
        });
    })
);

router.post(
    "/claim/:questId",
    lockStudentRole,
    asyncRoute(async (req, res) => {
        const studentId = req.user.id;
        const questId = req.params.questId;
        const now = new Date();
        const day = utcDay(now);
        if (req.body?.dayKey !== day.dayKey) {
            return res.status(409).json({
                error: "Daily quests have reset. Refresh the dashboard."
            });
        }

        const assignment = await getOrCreateDailyQuest(
            studentId,
            day.dayKey
        );

        const activity = await loadActivity(
            studentId,
            assignment,
            day
        );

        var awardedExp;

        try {
            awardedExp = await claimCompletedQuest(
                assignment._id,
                studentId,
                questId,
                activity,
                now
            );
        } catch (error) {
            if (error.status === 400 || error.status === 404) {
                return res.status(error.status).json({
                    error: error.message
                });
            }

            throw error;
        }

        const progress = await StudentProgress
            .findOne({ studentId })
            .select("totalExp")
            .lean();

        return res.json({
            questId,
            claimed: true,
            alreadyClaimed: awardedExp === 0,
            awardedExp,
            totalExp: progress?.totalExp ?? 0
        });
    })
);

router.post(
    "/lesson-review",
    lockStudentRole,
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
