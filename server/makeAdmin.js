// Promote an existing registered account to admin. Run from project root:
// npm run make-admin -- your-registered-email@example.com
const db = require("./db");

const email = (process.argv[2] || "").trim().toLowerCase();

if (!email) {
    console.error("Usage: npm run make-admin -- your-registered-email@example.com");
    process.exitCode = 1;
} else {
    try {
        const result = db.prepare(
            "UPDATE users SET role = 'admin' WHERE LOWER(email) = ?"
        ).run(email);

        if (result.changes === 1) {
            console.log(`Admin role assigned to ${email}. Log out/clear old token and log in again.`);
        } else {
            console.error("No matching user found. Register that email first, then run this command.");
            process.exitCode = 1;
        }
    } catch (error) {
        console.error("Could not update role:", error.message);
        process.exitCode = 1;
    } finally {
        db.close();
    }
}
