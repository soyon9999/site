
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'movies.db');
const migrationsDir = path.join(__dirname, 'migrations');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        return console.error('Error opening database', err.message);
    }
    console.log('Connected to the SQLite database.');
});

// 1. Create migrations table if it doesn't exist
const createMigrationsTable = () => {
    return new Promise((resolve, reject) => {
        db.run(`CREATE TABLE IF NOT EXISTS migrations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            run_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`, (err) => {
            if (err) {
                return reject(new Error('Failed to create migrations table: ' + err.message));
            }
            console.log('Migrations table is ready.');
            resolve();
        });
    });
};

// 2. Get all migration scripts that have already been run
const getRanMigrations = () => {
    return new Promise((resolve, reject) => {
        db.all(`SELECT name FROM migrations`, [], (err, rows) => {
            if (err) {
                return reject(new Error('Failed to get ran migrations: ' + err.message));
            }
            resolve(rows.map(row => row.name));
        });
    });
};

// 3. Run a single migration script
const runMigration = (file) => {
    return new Promise((resolve, reject) => {
        console.log(`Running migration: ${file}...`);
        const migration = require(path.join(migrationsDir, file));
        
        // This assumes your migration scripts handle their own DB connection and closing.
        // For a more robust system, the runner would pass the db connection to the script.
        // We will adapt the existing migration script to fit this new model.

        // For now, we will just execute it as a separate process
        const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, 'movies.db');
const migrationsDir = path.join(__dirname, 'migrations');

// Establish DB connection
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err.message);
        process.exit(1); // Exit if we can't connect
    }
    console.log('Connected to the SQLite database.');
});

// --- Promise-based wrappers for sqlite3 methods ---
const run = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
            if (err) return reject(err);
            resolve(this);
        });
    });
};

const all = (sql, params = []) => {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (err, rows) => {
            if (err) return reject(err);
            resolve(rows);
        });
    });
};
// --- End of wrappers ---

const main = async () => {
    try {
        // 1. Create migrations table if it doesn't exist
        await run(`CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY, run_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);
        console.log('Migrations table is ready.');

        // 2. Get all migration scripts that have already been run
        const ranMigrations = (await all(`SELECT name FROM migrations`)).map(row => row.name);
        console.log('Already run migrations:', ranMigrations);

        // 3. Get all available migration scripts from the directory
        const allMigrationFiles = fs.readdirSync(migrationsDir)
            .filter(file => file.endsWith('.js'))
            .sort();

        // 4. Determine which new migrations to run
        const newMigrations = allMigrationFiles.filter(file => !ranMigrations.includes(file));

        if (newMigrations.length === 0) {
            console.log('Database is already up to date.');
            return;
        }

        console.log('New migrations to run:', newMigrations);

        // 5. Run each new migration inside a transaction
        for (const file of newMigrations) {
            console.log(`Running migration: ${file}...`);
            const migration = require(path.join(migrationsDir, file));
            
            await run('BEGIN TRANSACTION');
            try {
                // The 'up' function in the migration file does the actual work
                await migration.up(db); 
                
                // Record that this migration was successful
                await run(`INSERT INTO migrations (name) VALUES (?)`, [file]);
                
                // Commit the transaction
                await run('COMMIT');
                console.log(`Successfully ran and recorded migration: ${file}`);
            } catch (err) {
                // If any step fails, roll back the transaction
                await run('ROLLBACK');
                throw new Error(`Failed during migration ${file}: ${err.message}`);
            }
        }

    } catch (error) {
        console.error('Migration process failed:', error.message);
    } finally {
        // 6. Close the database connection
        db.close((err) => {
            if (err) console.error('Error closing database', err.message);
            else console.log('Database connection closed.');
        });
    }
};

// Execute the migration process
main();

    });
};

// Main function to run all migrations
const main = async () => {
    try {
        await createMigrationsTable();
        const ranMigrations = await getRanMigrations();
        const allMigrationFiles = fs.readdirSync(migrationsDir)
            .filter(file => file.endsWith('.js'))
            .sort(); // Sort files to ensure order

        const newMigrations = allMigrationFiles.filter(file => !ranMigrations.includes(file));

        if (newMigrations.length === 0) {
            console.log('Database is already up to date.');
        } else {
            for (const migrationFile of newMigrations) {
                await runMigration(migrationFile);
            }
        }

    } catch (error) {
        console.error('Migration failed:', error.message);
    } finally {
        db.close((err) => {
            if (err) {
                console.error('Error closing database', err.message);
            }
            console.log('Database connection closed.');
        });
    }
};

main();
