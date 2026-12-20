const pool = require("../config/db");
const bcrypt = require("bcryptjs");

const ALLOWED_ROLES = ["ADMIN", "USER", "STORE_OWNER"];
const USER_SORT_COLUMNS = {
    id: "id",
    name: "name",
    email: "email",
    address: "address",
    role: "role",
    created_at: "created_at"
};

function parsePagination(query) {
    const rawPage = Number.parseInt(query.page, 10);
    const rawLimit = Number.parseInt(query.limit, 10);
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
    const limit =
        Number.isInteger(rawLimit) && rawLimit > 0
            ? Math.min(rawLimit, 100)
            : 20;

    return { page, limit, offset: (page - 1) * limit };
}

// Get all users (Admin) with server-side search, role filter, sorting, and pagination
const getAllUsers = async (req, res) => {
    try {
        const search =
            typeof req.query.search === "string" ? req.query.search.trim() : "";
        const roleFilter =
            typeof req.query.role === "string"
                ? req.query.role.trim().toUpperCase()
                : "";
        const rawSortBy =
            typeof req.query.sortBy === "string" ? req.query.sortBy.trim() : "";
        const sortColumn = Object.hasOwn(USER_SORT_COLUMNS, rawSortBy)
            ? USER_SORT_COLUMNS[rawSortBy]
            : "id";
        const sortOrder =
            String(req.query.sortOrder || "").toLowerCase() === "asc"
                ? "ASC"
                : "DESC";
        const orderByClause =
            sortColumn === "id"
                ? `id ${sortOrder}`
                : `${sortColumn} ${sortOrder}, id DESC`;

        const { page, limit, offset } = parsePagination(req.query);

        const conditions = [];
        const params = [];

        if (search) {
            const pattern = `%${search}%`;
            conditions.push("(name LIKE ? OR email LIKE ? OR address LIKE ?)");
            params.push(pattern, pattern, pattern);
        }

        if (ALLOWED_ROLES.includes(roleFilter)) {
            conditions.push("role = ?");
            params.push(roleFilter);
        }

        const whereClause =
            conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

        const [countRows] = await pool.query(
            `SELECT COUNT(*) AS total FROM users ${whereClause}`,
            params
        );
        const total = Number(countRows[0].total);

        const [users] = await pool.query(
            `SELECT id, name, email, address, role, created_at
             FROM users
             ${whereClause}
             ORDER BY ${orderByClause}
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        res.status(200).json({
            success: true,
            count: users.length,
            total,
            users,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("GET USERS ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch users"
        });
    }
};

const getUserDetails = async (req, res) => {
    try {
        const userId = Number(req.params.id);
        if (!Number.isSafeInteger(userId) || userId < 1) {
            return res.status(400).json({
                success: false,
                message: "Valid user ID is required"
            });
        }

        const [users] = await pool.query(
            `SELECT id, name, email, address, role, created_at
             FROM users
             WHERE id = ?`,
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const user = users[0];
        let stores = [];

        if (user.role === "STORE_OWNER") {
            [stores] = await pool.query(
                `SELECT
                    s.id,
                    s.name,
                    COALESCE(ROUND(AVG(r.rating), 2), 0) AS average_rating,
                    COUNT(r.id) AS total_ratings
                 FROM stores s
                 LEFT JOIN ratings r ON r.store_id = s.id
                 WHERE s.owner_id = ?
                 GROUP BY s.id, s.name
                 ORDER BY s.name ASC`,
                [user.id]
            );
        }

        res.status(200).json({
            success: true,
            user,
            stores
        });
    } catch (error) {
        console.error("GET USER DETAILS ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch user details"
        });
    }
};

// Create User (Admin)
const createUser = async (req, res) => {
    try {
        const { name, email, address, password, role } = req.body;

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof address !== "string" ||
            typeof password !== "string" ||
            typeof role !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !address.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();
        const cleanAddress = address.trim();

        if (cleanName.length < 20 || cleanName.length > 60) {
            return res.status(400).json({
                success: false,
                message: "Name must be between 20 and 60 characters"
            });
        }

        if (cleanAddress.length > 400) {
            return res.status(400).json({
                success: false,
                message: "Address must not exceed 400 characters"
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(cleanEmail)) {
            return res.status(400).json({
                success: false,
                message: "Invalid email address"
            });
        }

        const passwordRegex = /^(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,16}$/;

        if (!passwordRegex.test(password)) {
            return res.status(400).json({
                success: false,
                message: "Password must be 8-16 characters with at least one uppercase letter and one special character"
            });
        }

        if (!ALLOWED_ROLES.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid role"
            });
        }

        const [existingUser] = await pool.query(
            "SELECT id FROM users WHERE email = ?",
            [cleanEmail]
        );

        if (existingUser.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const [result] = await pool.query(
            `INSERT INTO users (name, email, address, password, role)
             VALUES (?, ?, ?, ?, ?)`,
            [cleanName, cleanEmail, cleanAddress, hashedPassword, role]
        );

        res.status(201).json({
            success: true,
            message: "User created successfully",
            userId: result.insertId
        });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        console.error("CREATE USER ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to create user"
        });
    }
};

// Admin Dashboard Statistics
const getDashboardStats = async (req, res) => {
    try {
        const [userStats] = await pool.query(
            `SELECT
                COUNT(*) AS totalUsers,
                COALESCE(SUM(role = 'USER'), 0) AS totalNormalUsers,
                COALESCE(SUM(role = 'STORE_OWNER'), 0) AS totalStoreOwners,
                COALESCE(SUM(role = 'ADMIN'), 0) AS totalAdmins
             FROM users`
        );

        const [storeStats] = await pool.query(
            "SELECT COUNT(*) AS totalStores FROM stores"
        );

        const [ratingStats] = await pool.query(
            "SELECT COUNT(*) AS totalRatings FROM ratings"
        );

        res.status(200).json({
            success: true,
            stats: {
                totalUsers: Number(userStats[0].totalUsers),
                totalNormalUsers: Number(userStats[0].totalNormalUsers),
                totalStoreOwners: Number(userStats[0].totalStoreOwners),
                totalAdmins: Number(userStats[0].totalAdmins),
                totalStores: Number(storeStats[0].totalStores),
                totalRatings: Number(ratingStats[0].totalRatings)
            }
        });
    } catch (error) {
        console.error("DASHBOARD STATS ERROR:", error.message);

        res.status(500).json({
            success: false,
            message: "Failed to fetch dashboard statistics"
        });
    }
};

module.exports = {
    getAllUsers,
    getUserDetails,
    createUser,
    getDashboardStats
};