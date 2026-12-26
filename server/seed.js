
// const db = require("./db");

// const categories = [
//     "Electronics",
//     "Fashion",
//     "Home & Kitchen"
// ];

// const insertCategory = db.prepare(
//     "INSERT OR IGNORE INTO categories (name) VALUES (?)"
// );

// for (const category of categories) {
//     insertCategory.run(category);
// }

// const findCategory = db.prepare(
//     "SELECT id FROM categories WHERE name = ?"
// );

// const insertProduct = db.prepare(`
//   INSERT INTO products
//   (category_id, name, description, price, stock, image_url)
//   VALUES (?, ?, ?, ?, ?, ?)
// `);

// const products = [
//     ["Electronics", "Wireless Headphones",
//         "Comfortable wireless headphones", 149900, 10],
//     ["Electronics", "Smart Watch",
//         "Smart watch for everyday use", 249900, 8],
//     ["Fashion", "Casual T-Shirt",
//         "Cotton casual t-shirt", 49900, 20],
//     ["Home & Kitchen", "Coffee Mug",
//         "Ceramic coffee mug", 19900, 15]
// ];

// const insertMany = db.transaction(() => {
//     for (const [category, name, description, price, stock] of products) {
//         const categoryId = findCategory.get(category).id;

//         const exists = db.prepare(
//             "SELECT id FROM products WHERE name = ?"
//         ).get(name);

//         if (!exists) {
//             insertProduct.run(
//                 categoryId, name, description,
//                 price, stock, null
//             );
//         }
//     }
// });

// insertMany();

// console.log("Sample data added");
// db.close();



const db = require("./db");

const categories = ["Clothing", "Electronics", "Accessories"];

const products = [
    {
        category: "Clothing",
        name: "Cotton T-Shirt",
        description: "Comfortable everyday cotton T-shirt",
        price: 499,
        stock: 20,
        image_url: null
    },
    {
        category: "Electronics",
        name: "Wireless Headphones",
        description: "Wireless headphones for daily use",
        price: 1499,
        stock: 10,
        image_url: null
    },
    {
        category: "Accessories",
        name: "Classic Backpack",
        description: "Everyday backpack with spacious storage",
        price: 899,
        stock: 15,
        image_url: null
    }
];

const insertCategory = db.prepare(`
    INSERT OR IGNORE INTO categories (name)
    VALUES (?)
`);

const findCategory = db.prepare(`
    SELECT id FROM categories WHERE name = ?
`);

const findProduct = db.prepare(`
    SELECT id FROM products WHERE name = ?
`);

const insertProduct = db.prepare(`
    INSERT INTO products
    (category_id, name, description, price, stock, image_url)
    VALUES (?, ?, ?, ?, ?, ?)
`);

const seed = db.transaction(() => {
    for (const category of categories) {
        insertCategory.run(category);
    }

    for (const product of products) {
        if (findProduct.get(product.name)) {
            continue;
        }

        const category = findCategory.get(product.category);

        insertProduct.run(
            category.id,
            product.name,
            product.description,
            product.price,
            product.stock,
            product.image_url
        );
    }
});

try {
    seed();
    console.log("Sample categories and products added successfully!");
} catch (error) {
    console.error("Seed error:", error);
} finally {
    db.close();
}
