require("dotenv").config();

const express = require("express");
const cors = require("cors");

const verifyToken = require("./middleware/auth.middleware");
const authorizeRoles = require("./middleware/role.middleware");
const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const storeRoutes = require("./routes/store.routes");
const ratingRoutes = require("./routes/rating.routes");

if (!process.env.JWT_SECRET) {
    throw new Error("Missing JWT_SECRET in environment");
}

const app = express();

// Trust single proxy hop (e.g., Vercel / Render) for accurate rate-limit IPs
app.set("trust proxy", 1);

const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

const allowedOrigins =
    configuredOrigins.length > 0
        ? configuredOrigins
        : ["http://localhost:5173"];

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) {
                return callback(null, true);
            }

            const normalized = origin.replace(/\/$/, "");
            if (allowedOrigins.includes(normalized)) {
                return callback(null, true);
            }

            const err = new Error("Not allowed by CORS");
            err.status = 403;
            return callback(err);
        },
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
    })
);

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "StorePulse API is running"
    });
});

app.get("/api/test", (req, res) => {
    res.json({
        success: true,
        message: "StorePulse test route working"
    });
});

app.get("/api/protected", verifyToken, (req, res) => {
    res.json({
        success: true,
        message: "Protected route reached",
        user: req.user
    });
});

app.get(
    "/api/admin-test",
    verifyToken,
    authorizeRoles("ADMIN"),
    (req, res) => {
        res.json({
            success: true,
            message: "Admin access granted"
        });
    }
);

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/stores", storeRoutes);
app.use("/api/ratings", ratingRoutes);

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found"
    });
});

app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    const statusCode =
        err.status >= 400 && err.status < 600 ? err.status : 500;

    if (statusCode === 500) {
        console.error("Unhandled API error:", err.message);
    }

    return res.status(statusCode).json({
        success: false,
        message: statusCode === 500 ? "Server error" : err.message
    });
});

module.exports = app;