import 'dotenv/config';
import path from 'node:path';

const bool = (v: string | undefined, macDinh: boolean) => (v === undefined ? macDinh : v.toLowerCase() === 'true');

const port = Number(process.env.PORT ?? 3000);

export const env = {
  port,
  baseUrl: (/^https?:\/\//.test(process.env.BASE_URL ?? '') ? process.env.BASE_URL! : `http://localhost:${port}`).replace(/\/$/, ''),
  sessionSecret: process.env.SESSION_SECRET || 'homestayx-dev-secret-doi-khi-trien-khai',
  dbClient: (process.env.DB_CLIENT ?? 'sqlite') as 'sqlite' | 'mssql',
  sqliteFile: process.env.SQLITE_FILE ?? './data/homestayx.sqlite',
  mssql: {
    host: process.env.MSSQL_HOST ?? 'localhost',
    port: Number(process.env.MSSQL_PORT ?? 1433),
    user: process.env.MSSQL_USER ?? 'sa',
    password: process.env.MSSQL_PASSWORD ?? '',
    database: process.env.MSSQL_DATABASE ?? 'HomestayX',
    encrypt: bool(process.env.MSSQL_ENCRYPT, false),
    trustServerCertificate: bool(process.env.MSSQL_TRUST_CERT, true)
  },
  /** BR2: mức đặt cọc giả định 30% tổng tiền. */
  tyGiaUsd: Number(process.env.TY_GIA_USD ?? 25000),
  tyLeCoc: Number(process.env.TY_LE_COC ?? 0.3),
  /** Thư mục lưu ảnh/video chủ homestay tải lên (phục vụ tại /media). */
  uploadDir: path.resolve(process.env.UPLOAD_DIR ?? './uploads'),
  /** Chatbot AI (Google Gemini). Để trống GEMINI_API_KEY thì chatbot chỉ dùng bộ luật tại chỗ. */
  gemini: {
    apiKey: process.env.GEMINI_API_KEY ?? '',
    model: process.env.GEMINI_MODEL ?? 'gemini-flash-lite-latest',
    baseUrl: (process.env.GEMINI_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, ''),
    timeoutMs: Number(process.env.GEMINI_TIMEOUT_MS ?? 12000)
  },
  autoSeed: bool(process.env.AUTO_SEED, true),
  vnpay: {
    tmnCode: process.env.VNPAY_TMN_CODE ?? '',
    hashSecret: process.env.VNPAY_HASH_SECRET ?? '',
    url: process.env.VNPAY_URL ?? 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html'
  },
  isProd: process.env.NODE_ENV === 'production'
};
