const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Initialize SQLite database
const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('Error opening database', err);
    } else {
        console.log('Connected to the SQLite database.');
        
        // Create tables
        db.run(`CREATE TABLE IF NOT EXISTS crushers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            prices TEXT NOT NULL
        )`, (err) => {
            if (!err) {
                // Initialize default crushers if empty
                db.get("SELECT COUNT(*) as count FROM crushers", (err, row) => {
                    if (row && row.count === 0) {
                        const defaultCrushers = [
                            { name: 'كسارة الصمان', prices: JSON.stringify({ gravel_3_4: 22, gravel_3_8: 24, gravel_3_16: 25, sand: 15 }) },
                            { name: 'كسارة العرمة', prices: JSON.stringify({ gravel_3_4: 21, gravel_3_8: 23, gravel_3_16: 24, sand: 14 }) }
                        ];
                        const stmt = db.prepare("INSERT INTO crushers (name, prices) VALUES (?, ?)");
                        defaultCrushers.forEach(c => stmt.run(c.name, c.prices));
                        stmt.finalize();
                    }
                });
            }
        });

        db.run(`CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            createdAt TEXT NOT NULL,
            updatedAt TEXT NOT NULL,
            data TEXT NOT NULL,
            summary TEXT NOT NULL
        )`);
    }
});

// --- Crushers API ---

app.get('/api/crushers', (req, res) => {
    db.all("SELECT * FROM crushers", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const crushers = rows.map(r => ({ ...r, prices: JSON.parse(r.prices) }));
        res.json(crushers);
    });
});

app.post('/api/crushers', (req, res) => {
    const { name, prices } = req.body;
    db.run("INSERT INTO crushers (name, prices) VALUES (?, ?)", [name, JSON.stringify(prices)], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json({ id: this.lastID, name, prices });
    });
});

app.put('/api/crushers/:id', (req, res) => {
    const { name, prices } = req.body;
    db.run("UPDATE crushers SET name = ?, prices = ? WHERE id = ?", [name, JSON.stringify(prices), req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ id: parseInt(req.params.id), name, prices });
    });
});

app.delete('/api/crushers/:id', (req, res) => {
    db.run("DELETE FROM crushers WHERE id = ?", req.params.id, function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "deleted" });
    });
});

// --- Projects API ---

app.get('/api/projects', (req, res) => {
    db.all("SELECT * FROM projects ORDER BY updatedAt DESC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const projects = rows.map(r => ({
            id: r.id,
            name: r.name,
            createdAt: r.createdAt,
            updatedAt: r.updatedAt,
            data: JSON.parse(r.data),
            summary: JSON.parse(r.summary)
        }));
        res.json(projects);
    });
});

app.post('/api/projects', (req, res) => {
    const { id, name, createdAt, updatedAt, data, summary } = req.body;
    db.run(`REPLACE INTO projects (id, name, createdAt, updatedAt, data, summary) VALUES (?, ?, ?, ?, ?, ?)`, 
    [id, name, createdAt, updatedAt, JSON.stringify(data), JSON.stringify(summary)], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, id });
    });
});

app.delete('/api/projects/:id', (req, res) => {
    db.run("DELETE FROM projects WHERE id = ?", req.params.id, function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "deleted" });
    });
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
