
const express = require("express");
const db = require("../db");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// All cart routes require login
router.use(authMiddleware);

// GET: View logged-in user's cart
router.get("/", (req, res) => {
    try {
        const userId = req.user.id;

        const items = db.prepare(`
            SELECT
                ci.product_id,
                p.name,
                p.price,
                p.image_url,
                p.stock,
                ci.quantity,
                (p.price * ci.quantity) AS subtotal
            FROM cart_items ci
            JOIN products p ON ci.product_id = p.id
            WHERE ci.user_id = ?
            ORDER BY ci.id DESC
        `).all(userId);

        const total = items.reduce(
            (sum, item) => sum + item.subtotal,
            0
        );

        res.json({
            success: true,
            count: items.length,
            total,
            items
        });
    } catch (error) {
        console.error("Get cart error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch cart"
        });
    }
});

// POST: Add a product to cart
router.post("/", (req, res) => {
    try {
        const userId = req.user.id;
        const { productId, quantity = 1 } = req.body;

        if (
            !Number.isInteger(productId) ||
            productId <= 0 ||
            !Number.isInteger(quantity) ||
            quantity <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid productId and quantity are required"
            });
        }

        const product = db.prepare(`
            SELECT id, stock
            FROM products
            WHERE id = ? AND is_active = 1
        `).get(productId);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        const existing = db.prepare(`
            SELECT quantity
            FROM cart_items
            WHERE user_id = ? AND product_id = ?
        `).get(userId, productId);

        const newQuantity = (existing?.quantity || 0) + quantity;

        if (newQuantity > product.stock) {
            return res.status(400).json({
                success: false,
                message: "Requested quantity exceeds available stock"
            });
        }

        db.prepare(`
            INSERT INTO cart_items (user_id, product_id, quantity)
            VALUES (?, ?, ?)
            ON CONFLICT(user_id, product_id)
            DO UPDATE SET quantity = excluded.quantity
        `).run(userId, productId, newQuantity);

        res.status(200).json({
            success: true,
            message: "Product added to cart",
            quantity: newQuantity
        });
    } catch (error) {
        console.error("Add to cart error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to add product to cart"
        });
    }
});

// PATCH: Set cart item quantity
router.patch("/:productId", (req, res) => {
    try {
        const userId = req.user.id;
        const productId = Number(req.params.productId);
        const { quantity } = req.body;

        if (
            !Number.isInteger(productId) ||
            productId <= 0 ||
            !Number.isInteger(quantity) ||
            quantity <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid product ID and positive quantity are required"
            });
        }

        const product = db.prepare(`
            SELECT stock
            FROM products
            WHERE id = ? AND is_active = 1
        `).get(productId);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        if (quantity > product.stock) {
            return res.status(400).json({
                success: false,
                message: "Requested quantity exceeds available stock"
            });
        }

        const result = db.prepare(`
            UPDATE cart_items
            SET quantity = ?
            WHERE user_id = ? AND product_id = ?
        `).run(quantity, userId, productId);

        if (result.changes === 0) {
            return res.status(404).json({
                success: false,
                message: "Cart item not found"
            });
        }

        res.json({
            success: true,
            message: "Cart quantity updated"
        });
    } catch (error) {
        console.error("Update cart error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update cart"
        });
    }
});

// DELETE: Remove a product from cart
router.delete("/:productId", (req, res) => {
    try {
        const userId = req.user.id;
        const productId = Number(req.params.productId);

        if (!Number.isInteger(productId) || productId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid product ID"
            });
        }

        const result = db.prepare(`
            DELETE FROM cart_items
            WHERE user_id = ? AND product_id = ?
        `).run(userId, productId);

        if (result.changes === 0) {
            return res.status(404).json({
                success: false,
                message: "Cart item not found"
            });
        }

        res.json({
            success: true,
            message: "Product removed from cart"
        });
    } catch (error) {
        console.error("Remove cart item error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to remove cart item"
        });
    }
});

module.exports = router;
