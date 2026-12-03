const mongoose = require("mongoose");
const linkSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            maxLength: 150
        },
        url: {
            type: String,
            required: true,
            trim: true,
            maxlength: 2048,

            validate: {
                validator(value) {
                    try {
                        const parsed = new URL(value);

                        return(
                            ["http:", "https:"].includes(parsed.protocol) &&
                            Boolean(parsed.hostname) &&
                            !parsed.username && ! parsed.password
                        );
                    } catch {
                        return false;
                    }
                },
                message: "A valid HTTP or HTTPS URL is required"
            }
        },

        // Record teacher that created the link
        teacherId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        }
    },
    {
        // Track creation/modification date
        timestamps: true,
        collection: "links"
    }
);

module.exports = mongoose.model("Link", linkSchema);