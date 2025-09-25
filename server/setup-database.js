const fs = require('fs').promises;
const path = require('path');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

// *****************************************************************************
// IMPORTANT: CONFIGURE YOUR POSTGRESQL CONNECTION DETAILS HERE
// *****************************************************************************
const pool = new Pool({
    user: 'movie',
    host: 'localhost',
    database: 'movie',
    password: 'kkkkllll',
    port: 5432,
});

const jsonPath = path.join(__dirname, 'db.json');

async function setupDatabase() {
    const client = await pool.connect();
    console.log('Connected to the PostgreSQL database.');

    try {
        console.log('Starting database setup...');

        // Drop tables to ensure a fresh start
        await client.query('DROP TABLE IF EXISTS "user_sessions" CASCADE');
        await client.query('DROP TABLE IF EXISTS users CASCADE');
        await client.query('DROP TABLE IF EXISTS movie_actors CASCADE');
        await client.query('DROP TABLE IF EXISTS actors CASCADE');
        await client.query('DROP TABLE IF EXISTS categories CASCADE');
        await client.query('DROP TABLE IF EXISTS movies CASCADE');
        console.log('Existing tables dropped.');

        // Create tables
        await client.query(`
            CREATE TABLE movies (
                id INTEGER PRIMARY KEY,
                title TEXT,
                description TEXT,
                "imdbRating" TEXT,
                "streamCount" TEXT,
                "posterUrl" TEXT,
                "trailerUrl" TEXT,
                "releaseDate" DATE,
                categories JSONB,
                type TEXT,
                sections JSONB,
                details_title TEXT,
                details_description TEXT,
                details_poster_url TEXT,
                video_url TEXT,
                download_url TEXT,
                subtitles JSONB,
                subtitle TEXT,
                tagline TEXT,
                duration TEXT,
                quality TEXT,
                meta_info TEXT,
                tags JSONB,
                "populateLatest" INTEGER,
                "populateLatestImage" TEXT,
                seasons JSONB,
                sub_category JSONB
            )
        `);
        console.log('"movies" table created.');

        await client.query(`
            CREATE TABLE actors (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL UNIQUE,
                "imageUrl" TEXT
            )
        `);
        console.log('"actors" table created.');

        await client.query(`
            CREATE TABLE movie_actors (
                movie_id INTEGER REFERENCES movies(id) ON DELETE CASCADE,
                actor_id INTEGER REFERENCES actors(id) ON DELETE CASCADE,
                role TEXT,
                PRIMARY KEY (movie_id, actor_id)
            )
        `);
        console.log('"movie_actors" table created.');

        await client.query(`
            CREATE TABLE users (
                id SERIAL PRIMARY KEY,
                username TEXT NOT NULL UNIQUE,
                password TEXT NOT NULL
            )
        `);
        console.log('"users" table created.');

        await client.query(`
            CREATE TABLE "user_sessions" (
                "sid" varchar NOT NULL COLLATE "default",
                "sess" json NOT NULL,
                "expire" timestamp(6) NOT NULL
            )
            WITH (OIDS=FALSE);
        `);
        await client.query(`
            ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE;
        `);
        console.log('"user_sessions" table created.');

        await client.query(`
            CREATE TABLE categories (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) UNIQUE NOT NULL,
                "imageUrl" VARCHAR(255)
            )
        `);
        console.log('"categories" table created.');

        // Insert categories from a predefined map
        const categoryImageMap = {
            "Action": "client/asset/image/poster/index/Rectangle 129.png",
            "Drama": "client/asset/image/poster/index/Rectangle 127.png",
            "Fantasy": "client/asset/image/poster/index/house-of-dragon-blinders-hero.png",
            "Adventure": "client/asset/image/poster/index/peaky-blinders-hero-2.png",
            "Crime": "client/asset/image/poster/index/peaky-blinders-hero.png",
            "Sci-Fi": "client/asset/image/poster/index/Rectangle 128.png",
            "Thriller": "client/asset/image/poster/index/Rectangle 138.png",
            "Horror": "client/asset/image/poster/index/Rectangle 126.png",
            "Mystery": "client/asset/image/poster/index/Rectangle 16.png",
            "Historical": "client/asset/image/poster/index/Rectangle 18.png",
            "Comedy": "client/asset/image/poster/index/Movie.png",
        };

        console.log('Inserting initial categories...');
        for (const [name, imageUrl] of Object.entries(categoryImageMap)) {
            await client.query({
                text: 'INSERT INTO categories (name, "imageUrl") VALUES ($1, $2) ON CONFLICT (name) DO NOTHING',
                values: [name, imageUrl],
            });
        }
        console.log('Initial categories inserted.');

        // Insert data
        const data = await fs.readFile(jsonPath, 'utf8');
        const { movies } = JSON.parse(data);

        console.log('Starting data insertion...');

        for (const movie of movies) {
            // Insert movie
            const movieQuery = {
                text: `INSERT INTO movies (
                    id, title, description, "imdbRating", "streamCount", "posterUrl", "trailerUrl", "releaseDate", categories, type, sections,
                    details_title, details_description, details_poster_url, video_url, download_url, subtitles, subtitle, tagline, duration, quality, meta_info, tags,
                    "populateLatest", "populateLatestImage", seasons, sub_category
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27)`,
                values: [
                    movie.id, movie.title, movie.description, movie.imdbRating, movie.streamCount, movie.posterUrl, movie.trailerUrl, movie.releaseDate,
                    JSON.stringify(movie.categories || []), movie.type, JSON.stringify(movie.sections || []), movie.details_title, movie.details_description,
                    movie.details_poster_url, movie.video_url, movie.download_url, JSON.stringify(movie.subtitles || []), movie.subtitle, movie.tagline, movie.duration, movie.quality,
                    movie.meta_info, JSON.stringify(movie.tags || []), movie.populateLatest || 0, movie.populateLatestImage || null, JSON.stringify(movie.seasons || null), JSON.stringify(movie.sub_category || [])
                ],
            };
            await client.query(movieQuery);

            // Insert cast (actors and movie_actors)
            if (movie.cast && movie.cast.length > 0) {
                for (const person of movie.cast) {
                    // Insert actor and get id
                    const actorResult = await client.query({
                        text: 'INSERT INTO actors (name, "imageUrl") VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET "imageUrl" = EXCLUDED."imageUrl" RETURNING id',
                        values: [person.name, person.imageUrl],
                    });
                    const actorId = actorResult.rows[0].id;

                    // Insert into movie_actors
                    await client.query({
                        text: 'INSERT INTO movie_actors (movie_id, actor_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
                        values: [movie.id, actorId, person.role],
                    });
                }
            }
        }
        console.log('All movie data inserted successfully.');

        // Add a default admin user
        const username = 'admin';
        const password = 'password'; // You should change this!
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        await client.query({
            text: 'INSERT INTO users (username, password) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING',
            values: [username, hashedPassword],
        });
        console.log(`Default admin user '${username}' created with password '${password}'.`);


    } catch (err) {
        console.error('An error occurred during database setup:', err.stack);
    } finally {
        await client.release();
        console.log('Database client released.');
        await pool.end();
        console.log('Database connection pool closed.');
    }
}

setupDatabase();