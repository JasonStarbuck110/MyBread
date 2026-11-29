const mongoose = require ("mongoose")

// Store Session data for 30 days
const rememberedSessionSchema = new mongoose.Schema({
        userId: { // Owner of session
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        tokenHash: { // Unique hash token
            type: String,
            required: true,
            unique: true,
            select: false
        },

        tokenVersion: { // Session becomes invalid if user auth invalid i.e. password reset
            type: Number,
            required: true
        },

        expiresAt: { // Expiration dat 30 days after login
            type: Date,
            required: true
        }
    },
    {
        timestamps: true, // record record creation time
        collection: "remembered_sessions"
    }
);

// Remove expired sessions
rememberedSessionSchema.index(
    {expiresAt: 1},
    {expiresAfterSeconds: 0}
);

module.exports = mongoose.model("RememberedSession", rememberedSessionSchema);