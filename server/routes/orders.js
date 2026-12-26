const express = require("express");
const db = require("../db");
const authMiddleware = require("../middleware/auth");

const router = express.Router();

// All order routes require login
router.use(authMiddleware);

// GET: Logged-in user's order history
router.get("/", (req, res) => {
    try {
        const orders = db.prepare(`
            SELECT
                id,
                total_amount,
                status,
                shipping_name,
                shipping_phone,
                shipping_address,
                payment_method,
                created_at
            FROM orders
            WHERE user_id = ?
            ORDER BY id DESC
        `).all(req.user.id);

        res.json({
            success: true,
            count: orders.length,
            orders
        });
    } catch (error) {
        console.error("Get orders error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch orders"
        });
    }
});

// POST: Place an order using the logged-in user's cart
router.post("/", (req, res) => {
    try {
        const userId = req.user.id;

        const {
            fullName,
            shippingName,
            phone,
            shippingPhone,
            address,
            shippingAddress,
            paymentMethod = "COD"
        } = req.body || {};

        const name = (shippingName || fullName || "").trim();
        const contact = (shippingPhone || phone || "").trim();
        const deliveryAddress = (shippingAddress || address || "").trim();

        if (!name || !contact || !deliveryAddress) {
            return res.status(400).json({
                success: false,
                message: "Name, phone and address are required"
            });
        }

        if (paymentMethod !== "COD") {
            return res.status(400).json({
                success: false,
                message: "Only Cash on Delivery is supported"
            });
        }

        const placeOrder = db.transaction(() => {
            const cartItems = db.prepare(`
                SELECT
                    ci.product_id,
                    ci.quantity,
                    p.name,
                    p.price,
                    p.stock
                FROM cart_items ci
                JOIN products p ON p.id = ci.product_id
                WHERE ci.user_id = ?
            `).all(userId);

            if (cartItems.length === 0) {
                const error = new Error("Your cart is empty");
                error.statusCode = 400;
                throw error;
            }

            for (const item of cartItems) {
                if (item.quantity > item.stock) {
                    const error = new Error(
                        `Insufficient stock for ${item.name}`
                    );
                    error.statusCode = 400;
                    throw error;
                }
            }

            const totalAmount = cartItems.reduce(
                (total, item) => total + item.price * item.quantity,
                0
            );

            const orderResult = db.prepare(`
                INSERT INTO orders (
                    user_id,
                    total_amount,
                    shipping_name,
                    shipping_phone,
                    shipping_address,
                    payment_method
                )
                VALUES (?, ?, ?, ?, ?, ?)
            `).run(
                userId,
                totalAmount,
                name,
                contact,
                deliveryAddress,
                paymentMethod
            );

            const orderId = Number(orderResult.lastInsertRowid);

            const insertItem = db.prepare(`
                INSERT INTO order_items (
                    order_id,
                    product_id,
                    quantity,
                    unit_price
                )
                VALUES (?, ?, ?, ?)
            `);

            const updateStock = db.prepare(`
                UPDATE products
                SET stock = stock - ?
                WHERE id = ? AND stock >= ?
            `);

            for (const item of cartItems) {
                insertItem.run(
                    orderId,
                    item.product_id,
                    item.quantity,
                    item.price
                );

                const stockResult = updateStock.run(
                    item.quantity,
                    item.product_id,
                    item.quantity
                );

                if (stockResult.changes === 0) {
                    const error = new Error(
                        `Stock unavailable for ${item.name}`
                    );
                    error.statusCode = 400;
                    throw error;
                }
            }

            db.prepare(`
                DELETE FROM cart_items
                WHERE user_id = ?
            `).run(userId);

            return { orderId, totalAmount };
        });

        const order = placeOrder();

        return res.status(201).json({
            success: true,
            message: "Order placed successfully",
            orderId: order.orderId,
            totalAmount: order.totalAmount,
            paymentMethod: "COD"
        });
    } catch (error) {
        console.error("Place order error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to place order"
        });
    }
});

// GET: Details of one order belonging to the logged-in user
router.get("/:id", (req, res) => {
    try {
        const orderId = Number(req.params.id);

        if (!Number.isInteger(orderId) || orderId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid order ID"
            });
        }

        const order = db.prepare(`
            SELECT *
            FROM orders
            WHERE id = ? AND user_id = ?
        `).get(orderId, req.user.id);

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        const items = db.prepare(`
            SELECT
                oi.product_id,
                p.name,
                oi.quantity,
                oi.unit_price,
                (oi.quantity * oi.unit_price) AS subtotal
            FROM order_items oi
            JOIN products p ON p.id = oi.product_id
            WHERE oi.order_id = ?
        `).all(orderId);

        return res.json({
            success: true,
            order,
            items
        });
    } catch (error) {
        console.error("Get order details error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch order details"
        });
    }
});

module.exports = router;
