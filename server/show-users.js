
const { Pool } = require('pg');

// Database connection details (should match your server.js)
const pool = new Pool({
    user: 'movie',
    host: 'localhost',
    database: 'movie',
    password: 'kkkkllll',
    port: 5432,
});

/**
 * Fetches and prints all usernames from the users table.
 */
async function showUsernames() {
    console.log('Connecting to the database to fetch usernames...');
    const client = await pool.connect();

    try {
        const result = await client.query('SELECT username FROM users');

        if (result.rows.length > 0) {
            console.log('\n--- Found Usernames ---');
            result.rows.forEach(row => {
                console.log(row.username);
            });
            console.log('-----------------------\n');
        } else {
            console.log('No users found in the database.');
        }

    } catch (err) {
        console.error('\nAn error occurred:', err.stack);
    } finally {
        client.release();
        pool.end();
        console.log('Database connection closed.');
    }
}

showUsernames();
