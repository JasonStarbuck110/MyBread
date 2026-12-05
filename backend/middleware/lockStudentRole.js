const User = require("../models/User");

async function lockStudentRole(req, res, next) {
    try {
        const user = await User.findOneAndUpdate(
            {
                _id: req.user.id,
                role: "student",
                isActive: true
            },
            {
                $set: {
                    roleSelectionOpen: false
                }
            },
            { new: true }
        );

        if (!user) {
            return res.status(403).json({
                error: "Student account required."
            });
        }

        next();

    } catch (error) {
        next(error);
    }
}

module.exports = lockStudentRole;