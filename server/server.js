const express = require('express');
const cors = require('cors');
const path = require('path');
const { Pool } = require('pg');
const session = require('express-session');
const connectPgSimple = require('connect-pg-simple');
const bcrypt = require('bcrypt');
const rateLimit = require('express-rate-limit');
const fs = require('fs').promises;

const app = express();
const port = 3000;
const settingsPath = path.join(__dirname, 'settings.json');

// PostgreSQL connection setup
const pool = new Pool({
    user: process.env.DB_USER || 'movie',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'movie',
    password: process.env.DB_PASSWORD || 'kkkkllll',
    port: process.env.DB_PORT || 5432,
});

// Test the database connection
pool.query('SELECT NOW()', (err, res) => {
    if (err) {
        console.error('Error connecting to the database', err.stack);
    } else {
        console.log('Connected to the PostgreSQL database at', res.rows[0].now);
    }
});


// Trust the first proxy and enable strong ETags
app.set('trust proxy', 1);
app.set('etag', 'strong');

// Set up rate limiters
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    standardHeaders: true,
    legacyHeaders: false,
});

const loginLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 2, // limit each IP to 2 login requests per windowMs
    message: 'Too many login attempts from this IP, please try again after a minute',
    standardHeaders: true,
    legacyHeaders: false,
});

// Apply the API rate limiter to all API routes
app.use('/api/', apiLimiter);

app.use(cors());
app.use(express.json());

// Session middleware using PostgreSQL for session store
const PgSession = connectPgSimple(session);
app.use(session({
    store: new PgSession({
        pool: pool,                // Connection pool
        tableName: 'user_sessions'   // Use another table-name than the default "session" one
    }),
    secret: 'a-secret-key-that-you-should-change', // IMPORTANT: Change this secret
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 30 * 24 * 60 * 60 * 1000 } // 30 days
}));


// Auth middleware
const isAuthenticated = (req, res, next) => {
    if (req.session.userId) {
        return next();
    }
    res.redirect('/login.html');
};

// Login endpoint
app.post('/login', loginLimiter, async (req, res) => {
    const { username, password } = req.body;

    try {
        const result = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
        const user = result.rows[0];

        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const match = await bcrypt.compare(password, user.password);

        if (!match) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        req.session.userId = user.id;
        res.status(200).json({ message: 'Login successful' });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
});

// Logout endpoint
app.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.status(500).json({ message: 'Logout failed' });
        }
        res.clearCookie('connect.sid');
        res.status(200).json({ message: 'Logout successful' });
    });
});

// SETTINGS ROUTES
app.get('/api/settings', async (req, res) => {
    try {
        const settingsData = await fs.readFile(settingsPath, 'utf8');
        res.json(JSON.parse(settingsData));
    } catch (err) {
        console.error('Error reading settings file:', err);
        res.status(500).json({ error: 'Failed to read settings' });
    }
});

app.put('/api/admin/settings', isAuthenticated, async (req, res) => {
    try {
        // Basic validation
        const { heroBanner, newThisWeek, tvWebSeries, mostPopular, categories } = req.body;
        const newSettings = {
            heroBanner: parseInt(heroBanner, 10),
            newThisWeek: parseInt(newThisWeek, 10),
            tvWebSeries: parseInt(tvWebSeries, 10),
            mostPopular: parseInt(mostPopular, 10),
            categories: parseInt(categories, 10)
        };

        for (const key in newSettings) {
            if (isNaN(newSettings[key]) || newSettings[key] < 0) {
                return res.status(400).json({ error: `Invalid value for ${key}. Must be a non-negative number.` });
            }
        }

        await fs.writeFile(settingsPath, JSON.stringify(newSettings, null, 2));
        res.json({ message: 'Settings updated successfully' });
    } catch (err) {
        console.error('Error writing settings file:', err);
        res.status(500).json({ error: 'Failed to write settings' });
    }
});

// Validation middleware for movie data
const validateMovie = (req, res, next) => {
    const movie = req.body;
    const errors = [];

    if (req.method === 'POST') {
        if (!movie.id || !Number.isInteger(parseInt(movie.id))) {
            errors.push({ field: 'id', message: 'ID is required and must be an integer.' });
        }
    }

    if (!movie.title || typeof movie.title !== 'string' || movie.title.trim() === '') {
        errors.push({ field: 'title', message: 'Title is required and must be a non-empty string.' });
    }

    if (movie.imdbRating) {
        const rating = parseFloat(movie.imdbRating);
        if (isNaN(rating) || rating < 0 || rating > 10) {
            errors.push({ field: 'imdbRating', message: 'IMDb rating must be a number between 0 and 10.' });
        }
    }
    
    if (movie.releaseDate && isNaN(Date.parse(movie.releaseDate))) {
        errors.push({ field: 'releaseDate', message: 'Invalid release date format.' });
    }

    const urlRegex = /^(https?:\/\/[^\s$.?#].[^\s]*|asset\/.*|\S+\.(mp4|mkv|webm|ogg|vtt|jpg|jpeg|png|gif))$/i;
    const urlFields = ['posterUrl', 'trailerUrl', 'details_poster_url', 'video_url', 'populateLatestImage'];
    urlFields.forEach(field => {
        if (movie[field] && (typeof movie[field] !== 'string' || !urlRegex.test(movie[field]))) {
            errors.push({ field, message: `Invalid URL format for ${field}.` });
        }
    });

    if (movie.download_url && typeof movie.download_url !== 'string') {
        errors.push({ field: 'download_url', message: 'Download URL must be a string.' });
    }

    const arrayStringFields = ['categories', 'sections', 'tags', 'sub_category'];
    arrayStringFields.forEach(field => {
        if (movie[field] && !Array.isArray(movie[field])) {
            errors.push({ field, message: `${field} must be an array.`});
        } else if (movie[field]) {
            movie[field].forEach((item, index) => {
                if (typeof item !== 'string') {
                    errors.push({ field: `${field}[${index}]`, message: `All items in ${field} must be strings.`});
                }
            });
        }
    });

    if (movie.populateLatest && typeof movie.populateLatest !== 'boolean' && movie.populateLatest !== 0 && movie.populateLatest !== 1) {
        errors.push({ field: 'populateLatest', message: 'populateLatest must be a boolean or 0/1.' });
    }

    if (movie.cast && !Array.isArray(movie.cast)) {
        errors.push({ field: 'cast', message: 'Cast must be an array.' });
    }
    if (movie.seasons && movie.seasons !== null && !Array.isArray(movie.seasons)) {
        errors.push({ field: 'seasons', message: 'Seasons must be an array or null.' });
    }
    if (movie.subtitles && !Array.isArray(movie.subtitles)) {
        errors.push({ field: 'subtitles', message: 'Subtitles must be an array.' });
    }

    if (errors.length > 0) {
        return res.status(400).json({ error: 'Validation failed', details: errors });
    }

    next();
};

// Protected admin route
app.use('/admin', isAuthenticated, express.static(path.join(__dirname, '..', 'client', 'admin')));

// Middleware to correct Content-Type for .mp4 files
app.use((req, res, next) => {
    if (req.path.endsWith('.mp4')) {
        res.setHeader('Content-Type', 'video/mp4');
    }
    next();
});

// Serve other static files from 'client' directory
app.use(express.static(path.join(__dirname, '..', 'client')));

// Helper function to parse movie rows (no change needed, JSON is handled by pg driver)
const parseMovie = (movie) => movie;

// Sanitize movie object for public consumption
const sanitizeMovieForPublic = (movie) => {
    const {
        video_url,
        download_url,
        details_title,
        details_description,
        details_poster_url,
        subtitle,
        tagline,
        duration,
        quality,
        meta_info,
        tags,
        sub_category,
        ...publicMovie
    } = movie;
    return publicMovie;
};

const transformImagePaths = (movie) => {
    const fieldsToTransform = ['posterUrl', 'details_poster_url', 'populateLatestImage'];
    fieldsToTransform.forEach(field => {
        if (movie[field]) {
            // Trim whitespace and replace backslashes
            let cleanedPath = movie[field].trim().replace(/\\/g, '/');
            // Remove client/ prefix if it exists
            movie[field] = cleanedPath.replace(/^client\//, '');
        }
    });
    if (movie.cast && Array.isArray(movie.cast)) {
        movie.cast = movie.cast.map(actor => {
            if (actor.imageUrl) {
                actor.imageUrl = actor.imageUrl.trim().replace(/\\/g, '/').replace(/^client\//, '');
            }
            return actor;
        });
    }
    return movie;
};

// In-memory cache
const NodeCache = require('node-cache');
const cache = new NodeCache({ stdTTL: 60 * 5 }); // Cache for 5 minutes

// Cache clearing function
const clearMoviesCache = () => {
    const keys = cache.keys();
    const movieCacheKeys = keys.filter(k => k.startsWith('/api/movies') || k.startsWith('/api/categories'));
    if (movieCacheKeys.length > 0) {
        cache.del(movieCacheKeys);
        console.log('Cleared movies and categories cache');
    }
};

// Caching middleware
const cacheMiddleware = (req, res, next) => {
    if (req.method !== 'GET') {
        return next();
    }
    const key = req.originalUrl;
    const cachedResponse = cache.get(key);
    if (cachedResponse) {
        console.log(`Cache hit for ${key}`);
        res.json(cachedResponse);
    } else {
        console.log(`Cache miss for ${key}`);
        const originalJson = res.json;
        res.json = (body) => {
            cache.set(key, body);
            originalJson.call(res, body);
        };
        next();
    }
};

app.get('/api/movies', cacheMiddleware, async (req, res) => {
    const page = parseInt(req.query.page, 10);
    const limit = parseInt(req.query.limit, 10) || 100;
    const isPublicRequest = !req.session.userId;

    try {
        if (!page) {
            const result = await pool.query('SELECT * FROM movies ORDER BY id ASC');
            let movies = result.rows.map(parseMovie).map(transformImagePaths);
            if (isPublicRequest) {
                movies = movies.map(sanitizeMovieForPublic);
            }
            res.json(movies);
        } else {
            const offset = (page - 1) * limit;
            const countResult = await pool.query('SELECT COUNT(*) as count FROM movies');
            const totalMovies = parseInt(countResult.rows[0].count, 10);
            const totalPages = Math.ceil(totalMovies / limit);

            const result = await pool.query('SELECT * FROM movies ORDER BY id ASC LIMIT $1 OFFSET $2', [limit, offset]);
            let movies = result.rows.map(parseMovie).map(transformImagePaths);
            if (isPublicRequest) {
                movies = movies.map(sanitizeMovieForPublic);
            }
            res.json({
                movies: movies,
                totalPages,
                currentPage: page
            });
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// THIS IS THE CORRECTED ROUTE ORDER
app.get('/api/movies/:id', async (req, res) => {
    const movieId = req.params.id;

    try {
        const movieResult = await pool.query('SELECT * FROM movies WHERE id = $1', [movieId]);
        if (movieResult.rows.length === 0) {
            return res.status(404).json({ error: 'Movie not found' });
        }
        let movie = parseMovie(movieResult.rows[0]);

        const castResult = await pool.query(`
            SELECT a.name, a."imageUrl", ma.role
            FROM movie_actors ma
            JOIN actors a ON ma.actor_id = a.id
            WHERE ma.movie_id = $1
        `, [movieId]);

        movie.cast = castResult.rows || [];
        movie = transformImagePaths(movie);
        res.json(movie);

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/categories', cacheMiddleware, async (req, res) => {
    try {
        const { rows } = await pool.query('SELECT id, name, "imageUrl" FROM categories ORDER BY name ASC');
        const categoryData = rows.map(cat => ({
            ...cat,
            imageUrl: cat.imageUrl.replace(/^client\//, '')
        }));
        res.json(categoryData);
    } catch (err) {
        console.error('Error fetching categories', err);
        res.status(500).json({ error: 'Failed to fetch categories' });
    }
});

// ADMIN CATEGORY ROUTES
app.get('/api/admin/categories', isAuthenticated, async (req, res) => {
    try {
        const { rows } = await pool.query('SELECT * FROM categories ORDER BY id ASC');
        res.json(rows);
    } catch (err) {
        console.error('Admin error fetching categories', err);
        res.status(500).json({ error: 'Failed to fetch categories for admin' });
    }
});

app.post('/api/admin/categories', isAuthenticated, async (req, res) => {
    const { name, imageUrl } = req.body;
    if (!name || !imageUrl) {
        return res.status(400).json({ error: 'Name and imageUrl are required' });
    }
    try {
        const { rows } = await pool.query(
            'INSERT INTO categories (name, "imageUrl") VALUES ($1, $2) RETURNING *',
            [name, imageUrl]
        );
        clearMoviesCache(); // Also clear category cache
        res.status(201).json(rows[0]);
    } catch (err) {
        console.error('Admin error adding category', err);
        res.status(500).json({ error: 'Failed to add category' });
    }
});

app.put('/api/admin/categories/:id', isAuthenticated, async (req, res) => {
    const { id } = req.params;
    const { name, imageUrl } = req.body;
    if (!name || !imageUrl) {
        return res.status(400).json({ error: 'Name and imageUrl are required' });
    }
    try {
        const { rows } = await pool.query(
            'UPDATE categories SET name = $1, "imageUrl" = $2 WHERE id = $3 RETURNING *',
            [name, imageUrl, id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }
        clearMoviesCache();
        res.json(rows[0]);
    } catch (err) {
        console.error('Admin error updating category', err);
        res.status(500).json({ error: 'Failed to update category' });
    }
});

app.delete('/api/admin/categories/:id', isAuthenticated, async (req, res) => {
    const { id } = req.params;
    try {
        const result = await pool.query('DELETE FROM categories WHERE id = $1', [id]);
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }
        clearMoviesCache();
        res.status(204).send(); // No content
    } catch (err) {
        console.error('Admin error deleting category', err);
        res.status(500).json({ error: 'Failed to delete category' });
    }
});

app.get('/api/movies/filter/:filterType', async (req, res) => {
    const filterType = req.params.filterType;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const offset = (page - 1) * limit;
    const isPublicRequest = !req.session.userId;

    let whereClause = '';
    let queryParams = [];
    let orderBy = '';

    if (filterType === 'trending') {
        whereClause = `WHERE categories @> '["Trending"]'`;
        orderBy = `ORDER BY "streamCount" DESC`;
    } else if (filterType === 'tv-web-series') {
        whereClause = `WHERE sections @> '["tv-web-series"]'`;
    } else if (filterType === 'most-popular') {
        whereClause = `WHERE sections @> '["most-popular"]'`;
    } else if (filterType === 'new-this-week') {
        whereClause = `WHERE sections @> '["new-this-week"]'`;
    } else if (filterType === 'hero-banner') {
        whereClause = `WHERE sections @> '["hero-banner"]'`;
    } else {
        return res.status(400).json({ error: 'Invalid filter type' });
    }

    try {
        const countSql = `SELECT COUNT(*) as count FROM movies ${whereClause}`;
        const countResult = await pool.query(countSql, queryParams);
        const totalMovies = parseInt(countResult.rows[0].count, 10);
        const totalPages = Math.ceil(totalMovies / limit);

        const sql = `SELECT * FROM movies ${whereClause} ${orderBy} LIMIT $1 OFFSET $2`;
        queryParams.push(limit, offset);

        const result = await pool.query(sql, queryParams);
        let movies = result.rows.map(parseMovie).map(transformImagePaths);
        if (isPublicRequest) {
            movies = movies.map(sanitizeMovieForPublic);
        }
        res.json({
            movies: movies,
            totalPages,
            currentPage: page
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/movies/category/:category', async (req, res) => {
    const category = req.params.category;
    const subCategory = req.query.sub_category;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = 20;
    const offset = (page - 1) * limit;
    const isPublicRequest = !req.session.userId;

    let whereClauses = [`categories @> '["${category}"]'`];
    let params = [];

    if (subCategory) {
        whereClauses.push(`sub_category @> '["${subCategory}"]'`);
    }

    const whereString = whereClauses.join(' AND ');

    try {
        const countSql = `SELECT COUNT(*) as count FROM movies WHERE ${whereString}`;
        const countResult = await pool.query(countSql, params);
        const totalMovies = parseInt(countResult.rows[0].count, 10);
        const totalPages = Math.ceil(totalMovies / limit);

        const sql = `SELECT * FROM movies WHERE ${whereString} LIMIT $1 OFFSET $2`;
        params.push(limit, offset);

        const result = await pool.query(sql, params);
        let movies = result.rows.map(parseMovie).map(transformImagePaths);
        if (isPublicRequest) {
            movies = movies.map(sanitizeMovieForPublic);
        }
        res.json({
            movies,
            totalPages,
            currentPage: page
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/movies/type/:type', async (req, res) => {
    const type = req.params.type;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = 20;
    const offset = (page - 1) * limit;
    const isPublicRequest = !req.session.userId;

    try {
        const countResult = await pool.query('SELECT COUNT(*) as count FROM movies WHERE type = $1', [type]);
        const totalMovies = parseInt(countResult.rows[0].count, 10);
        const totalPages = Math.ceil(totalMovies / limit);

        const result = await pool.query('SELECT * FROM movies WHERE type = $1 LIMIT $2 OFFSET $3', [type, limit, offset]);
        let movies = result.rows.map(parseMovie).map(transformImagePaths);
        if (isPublicRequest) {
            movies = movies.map(sanitizeMovieForPublic);
        }
        res.json({
            movies,
            totalPages,
            currentPage: page
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/movies/sub_category/:subCategory', async (req, res) => {
    const subCategory = req.params.subCategory;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = 20;
    const offset = (page - 1) * limit;
    const isPublicRequest = !req.session.userId;

    try {
        const countResult = await pool.query(`SELECT COUNT(*) as count FROM movies WHERE sub_category @> '["${subCategory}"]'`);
        const totalMovies = parseInt(countResult.rows[0].count, 10);
        const totalPages = Math.ceil(totalMovies / limit);

        const result = await pool.query(`SELECT * FROM movies WHERE sub_category @> '["${subCategory}"]' LIMIT $1 OFFSET $2`, [limit, offset]);
        let movies = result.rows.map(parseMovie).map(transformImagePaths);
        if (isPublicRequest) {
            movies = movies.map(sanitizeMovieForPublic);
        }
        res.json({
            movies,
            totalPages,
            currentPage: page
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/search', async (req, res) => {
    const query = req.query.q || '';
    const page = parseInt(req.query.page, 10) || 1;
    const limit = 20;
    const offset = (page - 1) * limit;
    const isPublicRequest = !req.session.userId;

    try {
        const countResult = await pool.query('SELECT COUNT(*) as count FROM movies WHERE title ILIKE $1', [`%${query}%`]);
        const totalMovies = parseInt(countResult.rows[0].count, 10);
        const totalPages = Math.ceil(totalMovies / limit);

        const result = await pool.query('SELECT * FROM movies WHERE title ILIKE $1 LIMIT $2 OFFSET $3', [`%${query}%`, limit, offset]);
        let movies = result.rows.map(parseMovie).map(transformImagePaths);
        if (isPublicRequest) {
            movies = movies.map(sanitizeMovieForPublic);
        }
        res.json({
            movies,
            totalPages,
            currentPage: page
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: err.message });
    }
});

// Endpoint to add a new movie
app.post('/api/movies', isAuthenticated, validateMovie, async (req, res) => {
    const movie = req.body;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        if (movie.releaseDate === '') {
            movie.releaseDate = null;
        }

        const movieSql = `INSERT INTO movies (
            id, title, description, "imdbRating", "streamCount", "posterUrl", "trailerUrl", "releaseDate", categories, type, sections,
            details_title, details_description, details_poster_url, video_url, download_url, subtitles, subtitle, tagline, duration, quality, meta_info, tags,
            "populateLatest", "populateLatestImage", seasons, sub_category
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27) RETURNING id`;

        const movieParams = [
            movie.id, movie.title, movie.description, movie.imdbRating, movie.streamCount, movie.posterUrl, movie.trailerUrl, movie.releaseDate,
            JSON.stringify(movie.categories || []), movie.type, JSON.stringify(movie.sections || []),
            movie.details_title, movie.details_description, movie.details_poster_url, movie.video_url, movie.download_url,
            JSON.stringify(movie.subtitles || []), movie.subtitle, movie.tagline, movie.duration, movie.quality,
            movie.meta_info, JSON.stringify(movie.tags || []), movie.populateLatest || 0, movie.populateLatestImage || null,
            JSON.stringify(movie.seasons || null), JSON.stringify(movie.sub_category || [])
        ];
        
        const movieResult = await client.query(movieSql, movieParams);
        const newMovieId = movieResult.rows[0].id;

        if (movie.cast && Array.isArray(movie.cast) && movie.cast.length > 0) {
            for (const person of movie.cast) {
                if (person.name && person.role) {
                    // Insert actor if not exists, and get their ID
                    const actorResult = await client.query(
                        'INSERT INTO actors (name, "imageUrl") VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET "imageUrl" = EXCLUDED."imageUrl" RETURNING id',
                        [person.name, person.imageUrl]
                    );
                    const actorId = actorResult.rows[0].id;

                    // Link actor to movie
                    await client.query(
                        'INSERT INTO movie_actors (movie_id, actor_id, role) VALUES ($1, $2, $3)',
                        [newMovieId, actorId, person.role]
                    );
                }
            }
        }

        await client.query('COMMIT');
        clearMoviesCache();
        res.status(201).json({ message: 'Movie added successfully', movieId: newMovieId });

    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Error adding movie:', err);
        res.status(500).json({ error: `Transaction failed: ${err.message}` });
    } finally {
        client.release();
    }
});

// Endpoint to update an existing movie
app.put('/api/movies/:id', isAuthenticated, validateMovie, async (req, res) => {
    const movieId = req.params.id;
    const movie = req.body;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const movieSql = `UPDATE movies SET
            title = $1, description = $2, "imdbRating" = $3, "streamCount" = $4, "posterUrl" = $5, "trailerUrl" = $6, "releaseDate" = $7, categories = $8, type = $9, sections = $10,
            details_title = $11, details_description = $12, details_poster_url = $13, video_url = $14, download_url = $15, subtitles = $16, subtitle = $17, tagline = $18, duration = $19, quality = $20, meta_info = $21, tags = $22,
            "populateLatest" = $23, "populateLatestImage" = $24, seasons = $25, sub_category = $26
            WHERE id = $27`;

        if (movie.releaseDate === '') {
            movie.releaseDate = null;
        }

        const movieParams = [
            movie.title, movie.description, movie.imdbRating, movie.streamCount, movie.posterUrl, movie.trailerUrl, movie.releaseDate,
            JSON.stringify(movie.categories || []), movie.type, JSON.stringify(movie.sections || []),
            movie.details_title, movie.details_description, movie.details_poster_url, movie.video_url, movie.download_url,
            JSON.stringify(movie.subtitles || []), movie.subtitle, movie.tagline, movie.duration, movie.quality,
            movie.meta_info, JSON.stringify(movie.tags || []), movie.populateLatest || 0, movie.populateLatestImage || null,
            JSON.stringify(movie.seasons || null), JSON.stringify(movie.sub_category || []),
            movieId
        ];
        
        await client.query(movieSql, movieParams);

        // Simple way to update cast: delete old and insert new
        await client.query('DELETE FROM movie_actors WHERE movie_id = $1', [movieId]);

        if (movie.cast && Array.isArray(movie.cast) && movie.cast.length > 0) {
            for (const person of movie.cast) {
                if (person.name && person.role) {
                    const actorResult = await client.query(
                        'INSERT INTO actors (name, "imageUrl") VALUES ($1, $2) ON CONFLICT (name) DO UPDATE SET "imageUrl" = EXCLUDED."imageUrl" RETURNING id',
                        [person.name, person.imageUrl]
                    );
                    const actorId = actorResult.rows[0].id;

                    await client.query(
                        'INSERT INTO movie_actors (movie_id, actor_id, role) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
                        [movieId, actorId, person.role]
                    );
                }
            }
        }

        await client.query('COMMIT');
        clearMoviesCache();
        res.status(200).json({ message: 'Movie updated successfully', movieId: movieId });

    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Error updating movie:', err);
        res.status(500).json({ error: `Transaction failed: ${err.message}` });
    } finally {
        client.release();
    }
});

// Endpoint to delete a movie
app.delete('/api/movies/:id', isAuthenticated, async (req, res) => {
    const movieId = req.params.id;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');
        await client.query('DELETE FROM movie_actors WHERE movie_id = $1', [movieId]);
        const result = await client.query('DELETE FROM movies WHERE id = $1', [movieId]);
        await client.query('COMMIT');
        clearMoviesCache();

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Movie not found' });
        }
        res.status(200).json({ message: 'Movie deleted successfully', movieId: movieId });

    } catch (err) {
        await client.query('ROLLBACK');
        console.error('Error deleting movie:', err);
        res.status(500).json({ error: `Transaction failed: ${err.message}` });
    } finally {
        client.release();
    }
});


app.listen(port, () => {
    console.log(`Server listening at http://localhost:${port}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('Closing database connection pool...');
    await pool.end();
    console.log('Database connection pool closed.');
    process.exit(0);
});