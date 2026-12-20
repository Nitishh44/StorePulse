const rateLimit = require("express-rate-limit");

function createAuthLimiter({ limit, message }) {
    return rateLimit({
        windowMs: 15 * 60 * 1000,
        limit,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        message: {
            success: false,
            message
        }
    });
}

const signupLimiter = createAuthLimiter({
    limit: 10,
    message: "Too many signup attempts. Please try again later."
});

const loginLimiter = createAuthLimiter({
    limit: 15,
    message: "Too many login attempts. Please try again later."
});

const changePasswordLimiter = createAuthLimiter({
    limit: 10,
    message: "Too many password change attempts. Please try again later."
});

module.exports = {
    signupLimiter,
    loginLimiter,
    changePasswordLimiter
};