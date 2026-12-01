const express = require("express");
const mongoose = require("mongoose");
const Achievement = require("../models/Achievement");
const StudentAchievement = require("../models/StudentAchievement");
const StudentProgress = require("../models/StudentProgress");
const LessonCompletion = require("../models/LessonCompletion");
const QuizAttempt = require("../models/QuizAttempt");
const MiniLessonCompletion = require("../models/MiniLessonCompletion");
const TradingPortfolio = require("../models/TradingPortfolio");
const ExpTransaction = require("../models/ExpTransaction");
const { authenticateToken, requireRole } = require("../middleware/auth");
const router = express.Router();
//catalog of achievements that can be earned by students
const achievementCatalog = [
	{
		name: "First slice",
		description: "Finish your first lesson.",
		category: "lessons",
		requirementType: "lessons_completed",
		requirementValue: 1,
		bonusExp: 25
	},
	{
		name: "Quiz whiz",
		description: "Score 80% or higher on a quiz.",
		category: "quizzes",
		requirementType: "quiz_score_80",
		requirementValue: 1,
		bonusExp: 50
	},
	{
		name: "First trade",
		description: "Buy your first simulated stock.",
		category: "trading",
		requirementType: "first_trade",
		requirementValue: 1,
		bonusExp: 50
	},
	{
		name: "Diversification",
		description: "Hold 3 different stocks at once.",
		category: "trading",
		requirementType: "diversified_portfolio",
		requirementValue: 3,
		bonusExp: 100
	},
	{
		name: "Three-day streak",
		description: "Complete learning activities 3 days in a row.",
		category: "streaks",
		requirementType: "learning_streak_days",
		requirementValue: 3,
		bonusExp: 100
	},
	{
		name: "Level 5",
		description: "Reach level 5.",
		category: "levels",
		requirementType: "level_reached",
		requirementValue: 5,
		bonusExp: 0
	}
].map(achievement => ({
	...achievement,
	icon: "trophy",
	isActive: true
}));

const asyncRoute = handler => (req, res, next) => {
	Promise.resolve(handler(req, res, next)).catch(next);
};
// Function to calculate the longest streak of consecutive days
function longestActivityStreak(dates) {
	const days = [...new Set(dates
		.map(date => new Date(date))
		.filter(date => !Number.isNaN(date.getTime()))
		.map(date => date.toISOString().slice(0, 10)))]
		.sort();
	let longest = 0;
	let current = 0;
	let previousDay = null;

	for (const day of days) {
		const dayNumber = Date.parse(`${day}T00:00:00.000Z`);
		current = previousDay !== null &&
			dayNumber - previousDay === 24 * 60 * 60 * 1000
			? current + 1
			: 1;
		longest = Math.max(longest, current);
		previousDay = dayNumber;
	}

	return longest;
}

router.get(
"/",
	authenticateToken,
	requireRole("student"),
	// Get all achievements and the student's progress towards them
	asyncRoute(async (req, res) => {
		const studentId = req.user.id;
		await Achievement.bulkWrite(achievementCatalog.map(achievement => ({
			updateOne: {
				filter: { name: achievement.name },
				update: { $set: achievement },
				upsert: true
			}
		})));

		const [achievements, progress, lessonCount, passedQuizIds, highScoreQuiz,
			portfolio, miniCompletions, quizAttempts] = await Promise.all([
			Achievement.find({ isActive: true }).sort({ createdAt: 1 }).lean(),
			StudentProgress.findOne({ studentId }).select("totalExp currentStreak").lean(),
			LessonCompletion.countDocuments({ studentId }),
			QuizAttempt.distinct("quizId", { studentId, passed: true }),
			QuizAttempt.exists({
				studentId,
				$expr: {
					$gte: [
						{ $multiply: ["$score", 10] },
						{ $multiply: ["$maxScore", 8] }
					]
				}
			}),
			TradingPortfolio.findOne({ studentId })
				.select("holdings transactions").lean(),
			MiniLessonCompletion.find({ studentId }).select("completedAt").lean(),
			QuizAttempt.find({ studentId }).select("attemptedAt").lean()
		]);
		const catalogOrder = new Map(
			achievementCatalog.map((item, index) => [item.name, index])
		);
		achievements.sort((left, right) =>
			(catalogOrder.get(left.name) ?? Number.MAX_SAFE_INTEGER) -
				(catalogOrder.get(right.name) ?? Number.MAX_SAFE_INTEGER) ||
			left.name.localeCompare(right.name)
		);

		const totalExp = progress?.totalExp ?? 0;
		const level = [0, 100, 250, 500, 800, 1200]
			.filter(threshold => totalExp >= threshold).length || 1;
		const learningStreak = longestActivityStreak([
			...miniCompletions.map(item => item.completedAt),
			...quizAttempts.map(item => item.attemptedAt)
		]);
		const holdings = portfolio?.holdings instanceof Map
			? [...portfolio.holdings.values()]
			: Object.values(portfolio?.holdings ?? {});

		const metricValues = {
			lessons_completed: lessonCount,
			quizzes_passed: passedQuizIds.length,
			total_exp: totalExp,
			streak_days: Math.max(progress?.currentStreak ?? 0, learningStreak),
			quiz_score_80: highScoreQuiz ? 1 : 0,
			first_trade: portfolio?.transactions?.some(
				transaction => transaction.type === "BUY"
			) ? 1 : 0,
			diversified_portfolio: holdings.filter(
				shares => Number(shares) > 0
			).length,
			learning_streak_days: learningStreak,
			level_reached: level
		};
		const eligible = achievements.filter(achievement =>
			metricValues[achievement.requirementType] >=
			achievement.requirementValue
		);

		if (eligible.length > 0) {
			const session = await mongoose.startSession();
			try {
				await session.withTransaction(async () => {
					let bonusExp = 0;
					for (const achievement of eligible) {
						const existing = await StudentAchievement.findOne({
							studentId,
							achievementId: achievement._id
						}).session(session);
						const previouslyAwarded = existing?.bonusExpAwarded ?? 0;
						const expToAward = Math.max(
							achievement.bonusExp - previouslyAwarded,
							0
						);

						if (!existing) {
							await StudentAchievement.create(
								[{
									studentId,
									achievementId: achievement._id,
									earnedAt: new Date(),
									bonusExpAwarded: achievement.bonusExp
								}],
								{ session }
							);
						} else if (expToAward > 0) {
							existing.bonusExpAwarded = achievement.bonusExp;
							await existing.save({ session });
						}

						if (expToAward > 0) {
							bonusExp += expToAward;
							await ExpTransaction.findOneAndUpdate(
								{
									studentId,
									sourceType: "achievement",
									sourceId: String(achievement._id)
								},
								{
									$inc: { amount: expToAward },
									$setOnInsert: {
										studentId,
										reason: `Achievement earned: ${achievement.name}`,
										sourceType: "achievement",
										sourceId: String(achievement._id)
									}
								},
								{
									upsert: true,
									new: true,
									runValidators: true,
									session
								}
							);
						}
					}

					if (bonusExp > 0) {
						await StudentProgress.findOneAndUpdate(
							{ studentId },
							{
								$inc: { totalExp: bonusExp },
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
		}

		const earned = await StudentAchievement.find({
			studentId,
			achievementId: { $in: achievements.map(item => item._id) }
		}).select("achievementId earnedAt bonusExpAwarded").lean();
		const earnedById = new Map(
			earned.map(record => [String(record.achievementId), record])
		);
		const results = achievements.map(achievement => {
			const record = earnedById.get(String(achievement._id));
			return {
				id: achievement._id,
				name: achievement.name,
				description: achievement.description,
				icon: achievement.icon,
				category: achievement.category,
				requirementType: achievement.requirementType,
				requirementValue: achievement.requirementValue,
				progress: Math.min(
					metricValues[achievement.requirementType] ?? 0,
					achievement.requirementValue
				),
				bonusExp: achievement.bonusExp,
				earned: Boolean(record),
				earnedAt: record?.earnedAt ?? null,
				bonusExpAwarded: record?.bonusExpAwarded ?? 0
			};
		});

		return res.json({
			achievements: results,
			earnedCount: results.filter(item => item.earned).length,
			totalCount: results.length
		});
	})
);

module.exports = router;