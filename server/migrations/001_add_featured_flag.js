
/**
 * A promise-based wrapper for the db.run method.
 * @param {sqlite3.Database} db - The database instance.
 * @param {string} sql - The SQL query to run.
 * @param {Array} params - The parameters for the SQL query.
 * @returns {Promise<void>}
 */
const run = (db, sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) return reject(err);
            resolve(this);
        });
    });
};

/**
 * This is the main function that will be called by the migration runner.
 * @param {sqlite3.Database} db - The database instance.
 */
module.exports.up = async (db) => {
    // PRAGMA table_info cannot use placeholders, so we query it directly.
    const columns = await new Promise((resolve, reject) => {
        db.all("PRAGMA table_info(movies)", (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
        });
    });

    const columnExists = columns.some(col => col.name === 'is_featured');

    if (!columnExists) {
        await run(db, `ALTER TABLE movies ADD COLUMN is_featured BOOLEAN DEFAULT 0`);
        console.log('Column "is_featured" added successfully.');
    } else {
        console.log('Column "is_featured" already exists. Skipping.');
    }
};
