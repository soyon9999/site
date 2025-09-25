const { Pool } = require('pg');
const bcrypt = require('bcrypt');

// --- IMPORTANT --- 
// To use this script for a live database, temporarily replace these
// connection details with your live database credentials.
const pool = new Pool({
    user: 'movie',
    host: 'localhost',
    database: 'movie',
    password: 'kkkkllll',
    port: 5432,
});

const saltRounds = 10;

/**
 * Updates a user's credentials in the database.
 * @param {string} currentUsername - The username of the user to update.
 * @param {string} newUsername - The new username.
 * @param {string} newPassword - The new plain-text password.
 */
async function updateUser(currentUsername, newUsername, newPassword) {
    if (!currentUsername || !newUsername || !newPassword) {
        console.error('\nUsage: node update-user.js <current_username> <new_username> <new_password>\n');
        pool.end();
        return;
    }

    console.log(`Attempting to update user: ${currentUsername}`);

    const client = await pool.connect();

    try {
        const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

        const result = await client.query(
            'UPDATE users SET username = $1, password = $2 WHERE username = $3',
            [newUsername, hashedPassword, currentUsername]
        );

        if (result.rowCount > 0) {
            console.log(`✅ Successfully updated user '${currentUsername}' to '${newUsername}'.`);
        } else {
            console.log(`❌ User '${currentUsername}' not found. No changes were made.`);
        }

    } catch (err) {
        console.error('\nAn error occurred during the update:', err.stack);
    } finally {
        client.release();
        pool.end();
        console.log('\nDatabase connection closed.');
    }
}

// Get arguments from the command line
const [,, currentUsername, newUsername, newPassword] = process.argv;

updateUser(currentUsername, newUsername, newPassword);
