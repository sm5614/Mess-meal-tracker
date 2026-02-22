import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("mess.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE,
    password TEXT,
    role TEXT DEFAULT 'user'
  );

  CREATE TABLE IF NOT EXISTS meals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    date TEXT,
    breakfast REAL DEFAULT 0,
    lunch REAL DEFAULT 0,
    dinner REAL DEFAULT 0,
    locked INTEGER DEFAULT 1,
    UNIQUE(user_id, date)
  );

  CREATE TABLE IF NOT EXISTS change_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    date TEXT,
    status TEXT DEFAULT 'pending',
    UNIQUE(user_id, date)
  );

  CREATE TABLE IF NOT EXISTS finances (
    user_id INTEGER PRIMARY KEY,
    rent REAL DEFAULT 0,
    bazaar_cost REAL DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// Seed initial members if not exists
const members = ["সবুজ-২", "সানি", "নিউ মেম্বার", "ইকরামুল", "আকতার", "সবুজ-১", "শামীম", "নিশাদ"];
const insertUser = db.prepare("INSERT OR IGNORE INTO users (name, password, role) VALUES (?, ?, ?)");
const insertFinance = db.prepare("INSERT OR IGNORE INTO finances (user_id) VALUES (?)");

members.forEach(name => {
  const info = insertUser.run(name, "1234", "user");
  if (info.lastInsertRowid) {
    insertFinance.run(info.lastInsertRowid);
  } else {
    // If user already existed, ensure they have a finance record
    const user = db.prepare("SELECT id FROM users WHERE name = ?").get(name);
    if (user) insertFinance.run(user.id);
  }
});
insertUser.run("Admin", "admin123", "admin");

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Auth API
  app.post("/api/login", (req, res) => {
    const { name, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE name = ? AND password = ?").get(name, password);
    if (user) {
      res.json({ id: user.id, name: user.name, role: user.role });
    } else {
      res.status(401).json({ error: "Invalid credentials" });
    }
  });

  // Meal API
  app.get("/api/meals/:userId/:date", (req, res) => {
    const { userId, date } = req.params;
    let meal = db.prepare("SELECT * FROM meals WHERE user_id = ? AND date = ?").get(userId, date);
    const request = db.prepare("SELECT status FROM change_requests WHERE user_id = ? AND date = ?").get(userId, date);
    
    if (!meal) {
      meal = { breakfast: 0, lunch: 0, dinner: 0, locked: 0 };
    }
    res.json({ ...meal, requestStatus: request?.status || null });
  });

  app.post("/api/meals", (req, res) => {
    const { userId, date, breakfast, lunch, dinner } = req.body;
    try {
      db.prepare(`
        INSERT INTO meals (user_id, date, breakfast, lunch, dinner, locked)
        VALUES (?, ?, ?, ?, ?, 1)
        ON CONFLICT(user_id, date) DO UPDATE SET
        breakfast=excluded.breakfast,
        lunch=excluded.lunch,
        dinner=excluded.dinner,
        locked=1
      `).run(userId, date, breakfast, lunch, dinner);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Change Request API
  app.post("/api/change-request", (req, res) => {
    const { userId, date } = req.body;
    try {
      db.prepare("INSERT OR REPLACE INTO change_requests (user_id, date, status) VALUES (?, ?, 'pending')").run(userId, date);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Finance API
  app.post("/api/admin/update-finance", (req, res) => {
    const { userId, rent, bazaar_cost } = req.body;
    try {
      db.prepare("INSERT OR REPLACE INTO finances (user_id, rent, bazaar_cost) VALUES (?, ?, ?)").run(userId, rent, bazaar_cost);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Admin API
  app.get("/api/admin/dashboard", (req, res) => {
    const today = new Date().toISOString().split('T')[0];
    
    const membersStats = db.prepare(`
      SELECT 
        u.id, 
        u.name,
        COALESCE((SELECT breakfast * 0.5 + lunch * 1.0 + dinner * 1.0 FROM meals WHERE user_id = u.id AND date = ?), 0) as today_meal,
        COALESCE((SELECT SUM(breakfast * 0.5 + lunch * 1.0 + dinner * 1.0) FROM meals WHERE user_id = u.id), 0) as total_meals,
        f.rent,
        f.bazaar_cost
      FROM users u
      LEFT JOIN finances f ON u.id = f.user_id
      WHERE u.role = 'user'
      GROUP BY u.id
    `).all(today);

    const todayMeals = db.prepare(`
      SELECT 
        SUM(breakfast) as breakfast,
        SUM(lunch) as lunch,
        SUM(dinner) as dinner
      FROM meals
      WHERE date = ?
    `).get(today);

    const pendingRequests = db.prepare(`
      SELECT cr.*, u.name 
      FROM change_requests cr
      JOIN users u ON cr.user_id = u.id
      WHERE cr.status = 'pending'
    `).all();

    res.json({ membersStats, todayMeals, pendingRequests });
  });

  app.post("/api/admin/approve-request", (req, res) => {
    const { requestId } = req.body;
    const request = db.prepare("SELECT * FROM change_requests WHERE id = ?").get(requestId);
    if (request) {
      db.transaction(() => {
        db.prepare("UPDATE change_requests SET status = 'approved' WHERE id = ?").run(requestId);
        db.prepare("UPDATE meals SET locked = 0 WHERE user_id = ? AND date = ?").run(request.user_id, request.date);
      })();
      res.json({ success: true });
    } else {
      res.status(404).json({ error: "Request not found" });
    }
  });

  app.post("/api/admin/reset-data", (req, res) => {
    const { password } = req.body;
    console.log("Reset attempt with password:", password);
    const admin = db.prepare("SELECT * FROM users WHERE role = 'admin' AND password = ?").get(password);
    
    if (!admin) {
      console.log("Reset failed: Invalid admin password");
      return res.status(401).json({ error: "Invalid admin password" });
    }

    try {
      db.transaction(() => {
        db.prepare("DELETE FROM meals").run();
        db.prepare("DELETE FROM change_requests").run();
        db.prepare("UPDATE finances SET rent = 0, bazaar_cost = 0").run();
      })();
      console.log("Reset successful");
      res.json({ success: true });
    } catch (e) {
      console.error("Reset error:", e.message);
      res.status(500).json({ error: e.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
