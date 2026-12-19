import { taoContainer } from '../config/container.js';
import { env } from '../config/env.js';

/** npm run seed: tạo lược đồ (SQLite) và nạp dữ liệu mẫu. */
const c = await taoContainer({ napMau: true });
console.log(`Đã nạp dữ liệu mẫu vào ${env.dbClient === 'sqlite' ? env.sqliteFile : 'SQL Server'}.`);
process.exit(0);
