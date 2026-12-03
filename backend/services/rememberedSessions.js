
const crypto = require("node:crypto");
const RememberedSession = require("../models/RememberedSession");

// Remembered sessions have max lifetime of 30 days
const REMEMBER_DAYS = 30;
const SESSION_DURATION_MS = REMEMBER_DAYS * 24 * 60 * 60 * 1000;
const COOKIE_NAME = "mybread_remember";

// Generate cryptographic refresh token
function generateRefreshToken() {
    return crypto.randomBytes(32).toString("hex");
}

// Hash refresh token before storing/searching
function hashRefreshToken(token) {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
}

// Shared cookie security settings
function cookieOptions() {
    return {
        httpOnly: true, // Prevent JS from reading token
        secure: process.env.NODE_ENV === "production", // Require HTTPS for production
        sameSite: "lax", // Restrict cross site cookies
        path: "/api/auth" // Limit cookies to auth endpoints
    };
}

// Store refresh token in cookie
function setRememberCookie(res, token, expiresAt) {
    res.cookie(COOKIE_NAME, token, {
        ...cookieOptions(),
        expires: expiresAt
    });
}

// Remove remembered session cookie
function clearRememberCookie(res) {
    res.clearCookie(COOKIE_NAME, cookieOptions());
}

// Read refresh token from cookie header
function readRememberCookie(req) {
    const cookies = req.headers.cookie;
    if (typeof cookies !== "string") {
        return null;
    }

    const entry = cookies
        .split(";")
        .map(part => part.trim())
        .find(part => part.startsWith(`${COOKIE_NAME}=`));

    if (!entry) {
        return null;
    }

    const token = entry.slice(COOKIE_NAME.length + 1);

    // Reject malformed token before MongoDB query
    return /^[a-f0-9]{64}$/.test(token) ? token : null;
}

// Create remembered session after successful auth
async function createRememberedSession(user) {
    const token = generateRefreshToken();
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    await RememberedSession.create({
        userId: user._id,
        tokenHash: hashRefreshToken(token),
        tokenVersion: user.tokenVersion ?? 0,
        expiresAt
    });

    return { token, expiresAt };
}

// Rotate existing refresh token
async function rotateRememberedSession(token) {
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null; // Ensure token is string of 64 lowercase hex characters

    const newToken = generateRefreshToken();
    const oldHash = hashRefreshToken(token);

    // Find/update DB record using old hash
    const session = await RememberedSession.findOneAndUpdate(
        {
            tokenHash: oldHash,
            expiresAt: { $gt: new Date() } // ONly allow nonexpired sessions
        },
        {
            $set: {tokenHash: hashRefreshToken(newToken)} // Replace hash with new one
        },
        {
            new: true, // Return updated session
            runValidators: true // Ensure schema validator before update
        }
    );

    // Reject refresh if non session exists
    if (!session) {
        return null;
    }

    return {
        userId: session.userId,
        tokenVersion: session.tokenVersion,
        token: newToken,
        expiresAt: session.expiresAt
    };
}

// Revoke remembered sessions
async function revokeRememberedSession(token) {
    if (typeof token !== "string" ||
        !/^[a-f0-9]{64}$/.test(token)) {
        return;
    }

    await RememberedSession.deleteOne({
        tokenHash: hashRefreshToken(token)
    });
}

module.exports = {
    createRememberedSession,
    rotateRememberedSession,
    revokeRememberedSession,
    setRememberCookie,
    clearRememberCookie,
    readRememberCookie
};
