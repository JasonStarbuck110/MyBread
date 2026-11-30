const express = require("express");
const mongoose = require("mongoose");
const Link = require("../models/Link");
const {authenticateToken, requireRole} = require("../middleware/auth");
const router = express.Router();

// Pass async errors to express handler
const asyncRoute = (handler) => (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
};

// Convert _id to id
function formatLink(link) {
    return{
        id: String(link._id),
        title: link.title,
        url: link.url
    };
}

router.use(authenticateToken);

// Anyone can view links
router.get(
    "/",
    asyncRoute(async (req, res) => {
        const links = await Link.find({}).sort({createdAt: -1}).lean();

        return res.json({ links: links.map(formatLink)});
    })
);

// Students cant create links
router.post(
    "/",
    requireRole("teacher"),
    asyncRoute(async (req, res) => {
        const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
        const url = typeof req.body?.url === "string" ? req.body.url.trim() : "";
        if (!title || title.length > 150 || url.length > 2048) {
            return res.status(400).json({
                error: "A valid title and URL are required"
            });
        }

        // Validate URL on server
        try {
            const parsed = new URL(url);
            if (!["http:", "https:"].includes(parsed.protocol) || ! parsed.hostname || parsed.username || parsed.password) throw new Error("Invalid URL");
        }
        catch {
            return res.status(400).json({
                error: "Enter a valid HTTP or HTTPS"
            });
        }

        // Use teacher ID
        const link = await Link.create({
            title,
            url, 
            teacherId: req.user.id
        });

        return res.status(201).json({link: formatLink(link)});
    })
);

// Students cannot remove links
router.delete(
    "/:id",
    requireRole("teacher"),
    asyncRoute(async (req, res) => {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({error: "Invalid link ID"});
        }
        const result = await Link.deleteOne({teacherId: req.user.id});
        if (result.deletedCount === 0) {
            return res.status(404).json ({
                error: "Link not found"
            });
        }

        return res.status(204).end();
    })
);

module.exports = router;