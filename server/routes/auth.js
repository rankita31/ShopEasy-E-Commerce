
// const express = require("express");
// const bcrypt = require("bcrypt");
// const db = require("../db");

// const router = express.Router();

// router.post("/register", async (req, res) => {
//     try {
//         const { email, password } = req.body || {};

//         if (!name || !email || !password) {
//             return res.status(400).json({
//                 success: false,
//                 message: "All fields are required"
//             });
//         }

//         if (password.length < 6) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Password must be at least 6 characters"
//             });
//         }

//         const cleanName = name.trim();
//         const cleanEmail = email.trim().toLowerCase();

//         const existingUser = db.prepare(
//             "SELECT id FROM users WHERE email = ?"
//         ).get(cleanEmail);

//         if (existingUser) {
//             return res.status(409).json({
//                 success: false,
//                 message: "Email already registered"
//             });
//         }

// const passwordHash = await bcrypt.hash(password, 10);

// const result = db.prepare(`
//         INSERT INTO users (name, email, password_hash)
//         VALUES (?, ?, ?)
//     `).run(cleanName, cleanEmail, passwordHash);

//         return res.status(201).json({
//             success: true,
//             message: "Registration successful",
//             userId: Number(result.lastInsertRowid)
//         });
//     } catch (error) {
//     console.error("Login error:", error);

//     return res.status(500).json({
//         success: false,
//         message: "Login failed. Check the server terminal."
//     });
// }
// });

// const jwt = require("jsonwebtoken");

// // LOGIN API
// router.post("/login", async (req, res) => {
//     try {
//         const { email, password } = req.body;

//         if (!email || !password) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Email and password are required"
//             });
//         }

//         const cleanEmail = email.trim().toLowerCase();

//         const user = db.prepare(
//             "SELECT * FROM users WHERE email = ?"
//         ).get(cleanEmail);

//         if (!user) {
//             return res.status(401).json({
//                 success: false,
//                 message: "Invalid email or password"
//             });
//         }

//         const isMatch = await bcrypt.compare(
//             password,
//             user.password_hash
//         );

//         if (!isMatch) {
//             return res.status(401).json({
//                 success: false,
//                 message: "Invalid email or password"
//             });
//         }

//         const token = jwt.sign(
//             {
//                 id: user.id,
//                 role: user.role
//             },
//             process.env.JWT_SECRET,
//             { expiresIn: "1d" }
//         );

//         res.json({
//             success: true,
//             message: "Login successful",
//             token,
//             user: {
//                 id: user.id,
//                 name: user.name,
//                 email: user.email,
//                 role: user.role
//             }
//         });

//     } catch (error) {
//         console.error("Login error:", error.message);

//         res.status(500).json({
//             success: false,
//             message: "Something went wrong"
//         });
//     }
// });

// const authMiddleware = require("../middleware/auth");

// // Get logged-in user's information
// router.get("/me", authMiddleware, (req, res) => {
//     res.status(200).json({
//         success: true,
//         message: "User authenticated successfully",
//         user: req.user
//     });
// });


// module.exports = router;


const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const db = require("../db");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// REGISTER API
router.post("/register", async (req, res) => {
    try {
        const { name, email, password } = req.body || {};

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required"
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters"
            });
        }

        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();

        const existingUser = db.prepare(
            "SELECT id FROM users WHERE email = ?"
        ).get(cleanEmail);

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const result = db.prepare(`
            INSERT INTO users (name, email, password_hash)
            VALUES (?, ?, ?)
        `).run(cleanName, cleanEmail, passwordHash);

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            userId: Number(result.lastInsertRowid)
        });
    } catch (error) {
        console.error("Register error:", error);

        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        return res.status(500).json({
            success: false,
            message: "Registration failed. Check the server terminal."
        });
    }
});

// LOGIN API
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const user = db.prepare(
            "SELECT * FROM users WHERE email = ?"
        ).get(cleanEmail);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is missing from .env");

            return res.status(500).json({
                success: false,
                message: "Server configuration error"
            });
        }

        const token = jwt.sign(
            {
                id: user.id,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed. Check the server terminal."
        });
    }
});

// GET LOGGED-IN USER

router.get("/me", authMiddleware, (req, res) => {
    try {
        const user = db.prepare(
            "SELECT id, name, email, role FROM users WHERE id = ?"
        ).get(req.user.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "User authenticated successfully",
            user
        });
    } catch (error) {
        console.error("Profile error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Could not fetch user profile"
        });
    }
});


module.exports = router;