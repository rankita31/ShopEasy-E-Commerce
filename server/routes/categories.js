
const express = require("express");
const db = require("../db");

const router = express.Router();

// GET all categories
router.get("/", (req, res) => {
    try {
        const categories = db.prepare(`
            SELECT id, name
            FROM categories
            ORDER BY name ASC
        `).all();

        res.status(200).json({
            success: true,
            count: categories.length,
            categories
        });
    } catch (error) {
        console.error("Get categories error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch categories"
        });
    }
});

// GET one category by ID
router.get("/:id", (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID"
            });
        }

        const category = db.prepare(`
            SELECT id, name
            FROM categories
            WHERE id = ?
        `).get(id);

        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }

        res.status(200).json({
            success: true,
            category
        });
    } catch (error) {
        console.error("Get category error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch category"
        });
    }
});

module.exports = router;
