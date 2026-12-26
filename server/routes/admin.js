
const express = require("express");
const db = require("../db");
const authMiddleware = require("../middleware/auth");
const adminOnly = require("../middleware/adminOnly");

const router = express.Router();

// Har admin API ke liye login aur admin role required hai
router.use(authMiddleware, adminOnly);

// 1. Dashboard statistics
router.get("/stats", (req, res) => {
    try {
        const users = db.prepare(
            "SELECT COUNT(*) AS total FROM users WHERE role = 'customer'"
        ).get().total;

        const products = db.prepare(
            "SELECT COUNT(*) AS total FROM products WHERE is_active = 1"
        ).get().total;

        const orders = db.prepare(
            "SELECT COUNT(*) AS total FROM orders"
        ).get().total;

        const revenue = db.prepare(
            "SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders"
        ).get().total;

        res.json({
            success: true,
            stats: {
                customers: users,
                products,
                orders,
                revenue
            }
        });
    } catch (error) {
        console.error("Admin stats error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not load dashboard statistics."
        });
    }
});

// 2. Get all products, including inactive products
router.get("/products", (req, res) => {
    try {
        const products = db.prepare(`
            SELECT p.*, c.name AS category_name
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            ORDER BY p.id DESC
        `).all();

        res.json({ success: true, products });
    } catch (error) {
        console.error("Admin products error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not load products."
        });
    }
});

// 3. Add product
router.post("/products", (req, res) => {
    try {
        const {
            name, description, category_id,
            price, stock, image_url
        } = req.body;

        if (
            typeof name !== "string" ||
            !name.trim() ||
            !Number.isSafeInteger(price) ||
            price < 0 ||
            !Number.isSafeInteger(stock) ||
            stock < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid name, price in paise, and stock."
            });
        }

        const result = db.prepare(`
            INSERT INTO products
            (name, description, category_id, price, stock, image_url)
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            name.trim(),
            description || "",
            category_id || null,
            price,
            stock,
            image_url || null
        );

        res.status(201).json({
            success: true,
            message: "Product added successfully.",
            productId: result.lastInsertRowid
        });
    } catch (error) {
        console.error("Add product error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not add product. Check the category ID."
        });
    }
});

// 4. Update product
router.put("/products/:id", (req, res) => {
    try {
        const id = Number(req.params.id);
        const {
            name, description, category_id,
            price, stock, image_url
        } = req.body;

        if (
            !Number.isInteger(id) || id < 1 ||
            typeof name !== "string" || !name.trim() ||
            !Number.isSafeInteger(price) || price < 0 ||
            !Number.isSafeInteger(stock) || stock < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid product details."
            });
        }

        const result = db.prepare(`
            UPDATE products
            SET name = ?, description = ?, category_id = ?,
                price = ?, stock = ?, image_url = ?
            WHERE id = ?
        `).run(
            name.trim(),
            description || "",
            category_id || null,
            price,
            stock,
            image_url || null,
            id
        );

        if (!result.changes) {
            return res.status(404).json({
                success: false,
                message: "Product not found."
            });
        }

        res.json({
            success: true,
            message: "Product updated successfully."
        });
    } catch (error) {
        console.error("Update product error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not update product."
        });
    }
});

// 5. Delete/deactivate product
// Soft delete keeps past order history safe.
router.delete("/products/:id", (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID."
            });
        }

        const result = db.prepare(`
            UPDATE products SET is_active = 0 WHERE id = ?
        `).run(id);

        if (!result.changes) {
            return res.status(404).json({
                success: false,
                message: "Product not found."
            });
        }

        res.json({
            success: true,
            message: "Product deactivated successfully."
        });
    } catch (error) {
        console.error("Delete product error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not deactivate product."
        });
    }
});

// 6. Get all categories
router.get("/categories", (req, res) => {
    try {
        const categories = db.prepare(
            "SELECT * FROM categories ORDER BY name"
        ).all();

        res.json({ success: true, categories });
    } catch (error) {
        console.error("Categories error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not load categories."
        });
    }
});

// 7. Add category
router.post("/categories", (req, res) => {
    try {
        const { name } = req.body;

        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Category name is required."
            });
        }

        const result = db.prepare(
            "INSERT INTO categories (name) VALUES (?)"
        ).run(name.trim());

        res.status(201).json({
            success: true,
            message: "Category added successfully.",
            categoryId: result.lastInsertRowid
        });
    } catch (error) {
        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
            return res.status(409).json({
                success: false,
                message: "This category already exists."
            });
        }

        console.error("Add category error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not add category."
        });
    }
});

// 8. Update category
router.put("/categories/:id", (req, res) => {
    try {
        const id = Number(req.params.id);
        const { name } = req.body;

        if (
            !Number.isInteger(id) || id < 1 ||
            typeof name !== "string" || !name.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid category ID and name are required."
            });
        }

        const result = db.prepare(
            "UPDATE categories SET name = ? WHERE id = ?"
        ).run(name.trim(), id);

        if (!result.changes) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        res.json({
            success: true,
            message: "Category updated successfully."
        });
    } catch (error) {
        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
            return res.status(409).json({
                success: false,
                message: "This category name already exists."
            });
        }

        console.error("Update category error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not update category."
        });
    }
});

// 9. Delete category
router.delete("/categories/:id", (req, res) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id < 1) {
            return res.status(400).json({
                success: false,
                message: "Invalid category ID."
            });
        }

        const result = db.prepare(
            "DELETE FROM categories WHERE id = ?"
        ).run(id);

        if (!result.changes) {
            return res.status(404).json({
                success: false,
                message: "Category not found."
            });
        }

        res.json({
            success: true,
            message: "Category deleted successfully."
        });
    } catch (error) {
        res.status(409).json({
            success: false,
            message: "Category is in use by products and cannot be deleted."
        });
    }
});

// 10. View all orders
router.get("/orders", (req, res) => {
    try {
        const orders = db.prepare(`
            SELECT o.*, u.name AS customer_name, u.email AS customer_email
            FROM orders o
            JOIN users u ON u.id = o.user_id
            ORDER BY o.id DESC
        `).all();

        res.json({ success: true, orders });
    } catch (error) {
        console.error("Admin orders error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not load orders."
        });
    }
});

// 11. Update order status
router.patch("/orders/:id/status", (req, res) => {
    try {
        const id = Number(req.params.id);
        const { status } = req.body;
        const allowedStatuses = [
            "Placed",
            "Processing",
            "Shipped",
            "Delivered",
            "Cancelled"
        ];

        if (
            !Number.isInteger(id) || id < 1 ||
            !allowedStatuses.includes(status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID or status."
            });
        }

        const result = db.prepare(
            "UPDATE orders SET status = ? WHERE id = ?"
        ).run(status, id);

        if (!result.changes) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        res.json({
            success: true,
            message: "Order status updated successfully."
        });
    } catch (error) {
        console.error("Update order status error:", error.message);
        res.status(500).json({
            success: false,
            message: "Could not update order status."
        });
    }
});

module.exports = router;
