const mongoose = require("mongoose");

const dailyQuestSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        dayKey: {
            type: String,
            required: true,
            match: /^\d{4}-\d{2}-\d{2}$/
        },
        quests: [{
            questId: {
                type: String,
                required: true,
                //the different quest IDS
                enum: [
                    "invest-5",
                    "lesson-1",
                    "quiz-1",
                    "invest-10",
                    "lesson-2"
                ]
            },
            //the different quest difficulties and their corresponding rewards
            title: { type: String, required: true },
            description: { type: String, required: true },
            difficulty: {
                type: String,
                required: true,
                enum: ["easy", "medium", "hard"]
            },
            target: { type: Number, required: true, min: 1 },
            rewardXp: { type: Number, required: true, min: 1 },
            completedAt: { type: Date, default: null }
        }],
        reviewedLessonIds: {
            type: [String],
            default: []
        },
        reviewedMiniLessonIds: {
            type: [String],
            default: []
        },
        rewardedQuestIds: {
            type: [String],
            default: []
        }
    },
    {
        timestamps: true,
        collection: "daily_quests"
    }
);

dailyQuestSchema.index({ studentId: 1, dayKey: 1 }, { unique: true });

module.exports = mongoose.model("DailyQuest", dailyQuestSchema);
