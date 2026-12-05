const crypto = require('node:crypto');
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const { authenticateToken } = require("../middleware/auth");
const StudentProgress = require("../models/StudentProgress");
const router = express.Router();
const googleClient = new OAuth2Client();
const lockStudentRole = require("../middleware/lockStudentRole");
const { rateLimit } = require("express-rate-limit");
const { sendVerificationEmail, createVerificationToken } = require("../services/verificationEmail");
const {
    createPasswordResetToken,
    sendPasswordResetEmail,
    sendPasswordChangedNotice
} = require("../services/passwordResetEmail");
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        error: "Too many authentication attempts. Please try again later."
    }
});
const asyncRoute = fn => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

async function recordSuccessfulLogin(userId) {
    await User.updateOne(
        { _id: userId },
        [
            {
                $set: {
                    loginCount: {
                        $add: [
                            { $ifNull: ["$loginCount", 0] },
                            1
                        ]
                    },
                    roleSelectionOpen: {
                        $and: [
                            { $eq: ["$role", "student"] },
                            { $eq: ["$roleSelectionOpen", true] },
                            {
                                $eq: [
                                    { $ifNull: ["$loginCount", 0] },
                                    0
                                ]
                            }
                        ]
                    }
                }
            }
        ],
        { updatePipeline: true }
    );
}

// Configure remembered session after successful auth
async function configureRememberedLogin(req, res, user) {
    const existingToken = readRememberCookie(req);

    // Revoke previous session
    if (existingToken) {
        await revokeRememberedSession(existingToken);
    }

    clearRememberCookie(res);

    // Enable remembered session
    if (req.body?.rememberMe !== true) {
        return;
    }

    //Get token hash and exppiration date
    const { token, expiresAt } = await createRememberedSession(user);
    setRememberCookie(res, token, expiresAt);
}

// Reject cookies from unapproved sources
function requireTrustedOrigin(req, res, next) {
    const defaults = process.env.NODE_ENV === "production" ? "" : "http://localhost:5173,http://127.0.0.1:5173"; // Determine trusted origins, allow localhost for dev

    // Read FRONTEND_ORIGINS/assign default data if need
    const allowedOrigins = (process.env.FRONTEND_ORIGINS ?? defaults)
        .split(",") // Convert string to array
        .map(origin => origin.trim()) // Remove whitespace
        .filter(Boolean); // Remove empty strings

    // Reject session restoration if no/not approved origin
    if (allowedOrigins.length === 0) {
        return res.status(503).json({
            error: "Session restoration is not configured."
        });
    }

    // Reject requests with no/not approved origin
    const origin = req.get("Origin");
    if (!origin || !allowedOrigins.includes(origin)) {
        return res.status(403).json({
            error: "Untrusted request origin."
        });
    }

    next();
}

const {
    createRememberedSession,
    rotateRememberedSession,
    revokeRememberedSession,
    setRememberCookie,
    clearRememberCookie,
    readRememberCookie
} = require("../services/rememberedSessions");

router.post("/verify-email", authLimiter, asyncRoute(async (req, res) => {
    const token = req.body?.token;
    if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
        return res.status(400).json({
            error: "Invalid or expired verification link."
        });
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const now = new Date();
    const user = await User.findOneAndUpdate(
        {
            emailVerificationRequired: true,
            emailVerifiedAt: null,
            emailVerificationTokenHash: tokenHash,
            emailVerificationExpiresAt: { $gt: now }
        },
        {
            $set: {
                emailVerifiedAt: now
            },
            $unset: {
                emailVerificationTokenHash: "",
                emailVerificationExpiresAt: ""
            }
        },
        {
            new: true,
            runValidators: true
        }
    );

    if (!user) {
        return res.status(400).json({
            error: "Invalid or expired verification link."
        });
    }

    return res.json({
        message: "Email verified successfully. You can now log in."
    });
}));

router.post(
    "/resend-verification",
    authLimiter,
    asyncRoute(async (req, res) => {
        const { email } = req.body ?? {};
        if (
            typeof email !== "string" ||
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            return res.status(400).json({
                error: "Enter a valid email address."
            });
        }

        const cleanEmail = email.trim().toLowerCase();
        const message ="If this email has a pending account, " + "a verification link will be sent.";
        const cooldown = new Date(Date.now() - 5 * 60 * 1000);
        const { token, tokenHash, expiresAt } =createVerificationToken();
        const user = await User.findOneAndUpdate(
            {
                email: cleanEmail,
                isActive: true,
                emailVerificationRequired: true,
                emailVerifiedAt: null,
                $or: [
                    { emailVerificationSentAt: null },
                    { emailVerificationSentAt: { $lte: cooldown } }
                ]
            },
            {
                $set: {
                    emailVerificationTokenHash: tokenHash,
                    emailVerificationExpiresAt: expiresAt,
                    emailVerificationSentAt: new Date()
                }
            },
            {
                new: true,
                projection: { _id: 1, email: 1 }
            }
        );

        if (user) {
            try {
                await sendVerificationEmail(user.email, token);

            } catch (error) {
                console.error(
                    "Verification resend failed:",
                    user._id,
                    error
                );

                await User.updateOne(
                    {
                        _id: user._id,
                        emailVerificationTokenHash: tokenHash
                    },
                    {
                        $unset: {
                            emailVerificationTokenHash: "",
                            emailVerificationExpiresAt: "",
                            emailVerificationSentAt: ""
                        }
                    }
                );
            }
        }

        return res.status(202).json({ message });
    })
);

router.post("/register", authLimiter, asyncRoute(async (req, res) => {
    const { name, email, password, role } = req.body ?? {};
    if (
        typeof name !== "string" ||
        typeof email !== "string" ||
        typeof password !== "string" ||
        role !== "student"
    ) {
        return res.status(400).json({
            error: "Invalid Registration Details"
        });
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (
        cleanName.length < 2 ||
        cleanName.length > 100 ||
        cleanEmail.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
        password.length < 12 ||
        password.length > 128
    ) {
        return res.status(400).json({
            error: "Name, email, or password does not meet requirements"
        });
    }

    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
        return res.status(409).json({
            error: "An account with this email already exists"
        });
    }
    const {
        token,
        tokenHash,
        expiresAt
    } = createVerificationToken();
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
        name: cleanName,
        email: cleanEmail,
        passwordHash,
        role: "student",
        roleSelectionOpen: true,
        loginCount: 0,
        emailVerificationRequired: true,
        emailVerifiedAt: null,
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: expiresAt
    });

    if (user.role === "student") {
    await StudentProgress.findOneAndUpdate(
        { studentId: user._id },
        { $setOnInsert: { studentId: user._id } },
        {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true
        }
    );
}

try {
    await sendVerificationEmail(user.email, token);
} catch (error) {
    console.error("Verification email failed for user:", user._id, error);

    return res.status(503).json({
        error:
            "Account created, but the verification email " +
            "could not be sent. Please request another link."
    });
}

user.emailVerificationSentAt = new Date();
await user.save();

    res.status(201).json({
        message: "Account created. Please verify your email.",
        requiresEmailVerification: true,
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    });
}));

router.post("/forgot-password", authLimiter, asyncRoute(async (req, res) => {
    const email = req.body?.email;
    if (
        typeof email !== "string" ||
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
        return res.status(400).json({
            error: "Enter a valid email address."
        });
    }

    const cleanEmail = email.trim().toLowerCase();
    const message =
        "If an eligible account exists for this email, " +
        "a password reset link will be sent.";
    const cooldown = new Date(Date.now() - 5 * 60 * 1000);
    const { token, tokenHash, expiresAt } = createPasswordResetToken();
    const user = await User.findOneAndUpdate(
        {
            email: cleanEmail,
            isActive: true,
            passwordHash: { $exists: true },
            $and: [
                {
                    $or: [
                        { emailVerificationRequired: { $ne: true } },
                        { emailVerifiedAt: { $type: "date" } }
                    ]
                },
                {
                    $or: [
                        { passwordResetRequestedAt: null },
                        { passwordResetRequestedAt: { $lte: cooldown } }
                    ]
                }
            ]
        },
        {
            $set: {
                passwordResetTokenHash: tokenHash,
                passwordResetExpiresAt: expiresAt,
                passwordResetRequestedAt: new Date()
            }
        },
        {
            new: true,
            projection: { _id: 1, email: 1 }
        }
    );

    if (user) {
        try {
            await sendPasswordResetEmail(user.email, token);
        } catch (error) {
            console.error("Password reset email failed:", user._id, error);

            await User.updateOne(
                {
                    _id: user._id,
                    passwordResetTokenHash: tokenHash
                },
                {
                    $unset: {
                        passwordResetTokenHash: "",
                        passwordResetExpiresAt: "",
                        passwordResetRequestedAt: ""
                    }
                }
            );
        }
    }

    return res.status(202).json({ message });
}));

router.post("/reset-password", authLimiter, asyncRoute(async (req, res) => {
    const { token, password } = req.body ?? {};
    if (
        typeof token !== "string" ||
        !/^[a-f0-9]{64}$/i.test(token)
    ) {
        return res.status(400).json({
            error: "Invalid or expired password reset link."
        });
    }

    if (
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 128
    ) {
        return res.status(400).json({
            error: "Password must be between 12 and 128 characters."
        });
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.findOneAndUpdate(
        {
            passwordResetTokenHash: tokenHash,
            passwordResetExpiresAt: { $gt: new Date() },
            isActive: true
        },
        {
            $set: {
                passwordHash
            },
            $unset: {
                passwordResetTokenHash: "",
                passwordResetExpiresAt: "",
                passwordResetRequestedAt: ""
            },
            $inc: {
                tokenVersion: 1
            }
        },
        {
            new: true,
            runValidators: true,
            projection: { _id: 1, email: 1 }
        }
    );

    if (!user) {
        return res.status(400).json({
            error: "Invalid or expired password reset link."
        });
    }

    try {
        await sendPasswordChangedNotice(user.email);
    } catch (error) {
        console.error("Password change notification failed:", error);
    }

    return res.json({
        message: "Password updated successfully. You can now log in."
    });
}));

router.post("/google", authLimiter, asyncRoute(async (req, res) => {
    const credential = req.body?.credential;
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        console.error("Google sign-in unavailable: JWT_SECRET is missing");
        return res.status(503).json({
            error: "Authentication is temporarily unavailable."
        });
    }

    if (!clientId) {
        console.error("Google sign-in is not configured: missing GOOGLE_CLIENT_ID");
        return res.status(503).json({ error: "Google sign-in is unavailable." });
    }

    if (
        typeof credential !== "string" ||
        credential.length < 100 ||
        credential.length > 16384 ||
        credential.split(".").length !== 3
    ) {
        return res.status(400).json({ error: "Invalid Google credential." });
    }

    var profile;
    try {
        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: clientId
        });
        profile = ticket.getPayload();
    } catch (error) {
        return res.status(401).json({ error: "Google sign-in could not be verified." });
    }

    if (
        !profile ||
        typeof profile.sub !== "string" ||
        profile.sub.length < 1 ||
        profile.sub.length > 255 ||
        typeof profile.email !== "string" ||
        profile.email_verified !== true
    ) {
        return res.status(401).json({ error: "Google account verification failed." });
    }

    const googleSub = profile.sub;
    const email = profile.email.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(401).json({ error: "Google did not provide a valid email." });
    }

    var user = await User.findOne({ googleSub });
    var created = false;
    if (!user) {
        const existing = await User.findOne({ email }).select("+googleSub");

        if (existing) {
            if (!existing.isActive) {
                return res.status(403).json({ error: "This account is disabled." });
            }

            if (!existing.emailVerifiedAt) {
                return res.status(403).json({error: "Verify your existing account before linking Google"})
            }

            if (existing.googleSub) {
                return res.status(409).json({
                    error: "This account is already linked to a different Google account."
                });
            }

            const emailDomain = email.split("@")[1];
            const hostedDomain = typeof profile.hd === "string" ? profile.hd.trim().toLowerCase() : "";
            const googleControlsEmail = emailDomain === "gmail.com" ||
                (hostedDomain.length > 0 && hostedDomain === emailDomain);
            if (!googleControlsEmail) {
                return res.status(409).json({
                    error: "An account with this email already exists. Sign in with your password to connect Google securely."
                });
            }

            try {
                user = await User.findOneAndUpdate(
                    {
                        _id: existing._id,
                        $or: [
                            { googleSub: { $exists: false } },
                            { googleSub: null }
                        ]
                    },
                    {
                        $set: {
                            googleSub,
                            emailVerifiedAt: existing.emailVerifiedAt || new Date()
                        },
                        $unset: {
                            emailVerificationTokenHash: "",
                            emailVerificationExpiresAt: "",
                            emailVerificationSentAt: ""
                        }
                    },
                    { new: true, runValidators: true }
                );
            } catch (error) {
                if (error?.code !== 11000) throw error;
                user = await User.findOne({ googleSub });
            }
            if (!user) {
                user = await User.findOne({ googleSub });
            }
            if (!user) {
                return res.status(409).json({
                    error: "Account linking changed during sign-in. Please try again."
                });
            }
        } else {
            const profileName = typeof profile.name === "string"
                ? profile.name
                : (typeof profile.given_name === "string" ? profile.given_name : "Student");
            const name = profileName.trim().slice(0, 100) || "Student";

            try {
                user = await User.create({
                    googleSub,
                    name,
                    email,
                    role: "student",
                    roleSelectionOpen: true,
                    loginCount: 0,
                    isActive: true,
                    emailVerificationRequired: false,
                    emailVerifiedAt: new Date()
                });
                created = true;
            } catch (error) {
                if (error?.code !== 11000) throw error;
                user = await User.findOne({ googleSub });
                if (!user) {
                    return res.status(409).json({
                        error: "Another account was registered during sign-in. Please try again."
                    });
                }
            }
        }
    }

    if (!user.isActive) {
        return res.status(403).json({ error: "This account is disabled." });
    }

    if (user.emailVerificationRequired && !user.emailVerifiedAt) {
        return res.status(403).json({
            error: "Please verify your email address before logging in.",
            requiresEmailVerification: true
        });
    }

    if (user.role === "student") {
        await StudentProgress.findOneAndUpdate(
            { studentId: user._id },
            { $setOnInsert: { studentId: user._id } },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );
    }
    // Record successful login
    await recordSuccessfulLogin(user._id);

    // Configure remember 30 day login
    await configureRememberedLogin(req, res, user);

    const token = jwt.sign(
        { userId: user._id.toString(), tokenVersion: user.tokenVersion ?? 0 },
        secret,
        { expiresIn: "1d" }
    );

    return res.status(created ? 201 : 200).json({
        message: created ? "Account created with Google" : "Login successful",
        token,
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    });
}));

router.post("/login", authLimiter, asyncRoute(async (req, res) => {
    const { email, password } = req.body ?? {};
    if (
        typeof email !== "string" ||
        typeof password !== "string"
    ) {
        return res.status(400).json({
            error: "Email and password are required"
        });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = await User.findOne({
        email: cleanEmail
    }).select("+passwordHash");
    if (!user || !user.isActive) {
        return res.status(401).json({
            error: "Invalid email or password"
        });
    }

    if (typeof user.passwordHash !== "string") {
        return res.status(401).json({ error: "Invalid email or password" });
    }

    const passwordMatches = await bcrypt.compare(
        password,
        user.passwordHash
    );
    if (!passwordMatches) {
        return res.status(401).json({
            error: "Invalid email or password"
        });
    }

    if (user.emailVerificationRequired && !user.emailVerifiedAt) {
        return res.status(403).json({
            error: "Please verify your email address before logging in.",
            requiresEmailVerification: true
        });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET is not configured");
    }

    // Record successful login
    await recordSuccessfulLogin(user._id);

    // Configure remember 30 day login
    await configureRememberedLogin(req, res, user);

    const token = jwt.sign(
        {
            userId: user._id.toString(),
            tokenVersion: user.tokenVersion ?? 0
        },
        secret,
        { expiresIn: "1d" }
    );

    res.json({
        message: "Login successful",
        token,
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role
        }
    });
}));

// Restore session via remembered cookie
router.post(
    "/refresh",
    requireTrustedOrigin,
    asyncRoute(async (req, res) => {
        res.set("Cache-Control", "no-store");

        const refreshToken = readRememberCookie(req);
        if (!refreshToken) {
            clearRememberCookie(res);

            return res.status(401).json({
                error: "No remembered session."
            });
        }

        // Automically consume/replace refresh token
        const session = await rotateRememberedSession(refreshToken);
        if (!session) {
            clearRememberCookie(res);

            return res.status(401).json({
                error: "Remembered session expired or invalid."
            });
        }

        // Find account associated with session
        const user = await User.findById(session.userId);
        const validUser =
            user &&
            user.isActive &&
            (!user.emailVerificationRequired ||
                user.emailVerifiedAt) &&
            (user.tokenVersion ?? 0) === session.tokenVersion;

        if (!validUser) {
            // Revoke newly rotated token
            await revokeRememberedSession(session.token);
            clearRememberCookie(res);

            return res.status(401).json({
                error: "Remembered session is no longer valid."
            });
        }

        const secret = process.env.JWT_SECRET;
        if (!secret) {
            await revokeRememberedSession(session.token);
            clearRememberCookie(res);

            return res.status(503).json({
                error: "Authentication is temporarily unavailable."
            });
        }

        // Create fresh short lived access token
        const token = jwt.sign(
            {
                userId: user._id.toString(),
                tokenVersion: user.tokenVersion ?? 0
            },
            secret,
            { expiresIn: "1d" }
        );

        // Preserve 30 day expiration date
        setRememberCookie(
            res,
            session.token,
            session.expiresAt
        );

        return res.json({
            message: "Session restored successfully",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    })
);

// Revoke remembered session/refresh cookie
router.post(
    "/logout",
    requireTrustedOrigin,
    asyncRoute(async (req, res) => {
        res.set("Cache-Control", "no-store");

        const token = readRememberCookie(req);
        if (token) {
            await revokeRememberedSession(token);
        }

        clearRememberCookie(res);

        return res.json({
            message: "Logged out successfully"
        });
    })
);

router.get(
    "/role-eligibility",
    authenticateToken,
    asyncRoute(async (req, res) => {
        const eligible = await User.exists({
            _id: req.user.id,
            role: "student",
            loginCount: 1,
            roleSelectionOpen: true,
            roleChangedAt: null,
            isActive: true
        });

        res.set("Cache-Control", "no-store");

        return res.json({
            canBecomeTeacher: Boolean(eligible)
        });
    })
);

router.post(
    "/become-teacher",
    authenticateToken,
    asyncRoute(async (req, res) => {
        if (req.body?.confirm !== true) {
            return res.status(400).json({
                error: "Confirmation is required."
            });
        }

        const user = await User.findOneAndUpdate(
            {
                _id: req.user.id,
                role: "student",
                loginCount: 1,
                roleSelectionOpen: true,
                roleChangedAt: null,
                isActive: true
            },
            {
                $set: {
                    role: "teacher",
                    roleSelectionOpen: false,
                    roleChangedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!user) {
            return res.status(403).json({
                error: "You are no longer eligible to change roles."
            });
        }

        return res.json({
            message: "Account successfully converted to Teacher.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    })
);

router.post(
    "/lock-student-role",
    authenticateToken,
    lockStudentRole,
    (req, res) => {
        return res.json({
            canBecomeTeacher: false
        });
    }
);

router.get("/me", authenticateToken, asyncRoute(async (req, res) => {
    var progress = null;

    if (req.user.role === "student") {
        progress = await StudentProgress.findOneAndUpdate(
            { studentId: req.user.id },
            { $setOnInsert: { studentId: req.user.id } },
            {
                upsert: true,
                new: true,
                setDefaultsOnInsert: true
            }
        );
    }

    res.json({
        user: {
            id: req.user.id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role
        },
        progress
    });
}));

module.exports = router;