import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'data', 'app.db');
const db = new Database(dbPath);

console.log('--- BANNED IPS ---');
try {
    console.log(db.prepare('SELECT * FROM banned_ips').all());
} catch (e) {
    console.log('Error reading banned_ips:', e.message);
}

console.log('--- USERS WITH IS_BANNED = 1 ---');
try {
    console.log(db.prepare('SELECT id, email, display_name, is_banned FROM users WHERE is_banned = 1').all());
} catch (e) {
    console.log('Error reading users:', e.message);
}

db.close();
