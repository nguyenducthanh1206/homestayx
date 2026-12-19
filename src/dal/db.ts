import knexLib, { Knex } from 'knex';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';

/** Khác biệt giữa hai hệ quản trị CSDL được gói gọn tại đây (SQL Server khi triển khai, SQLite khi chạy thử). */
export class Dialect {
  constructor(readonly laSqlite: boolean) {}
  /** Ghi thời điểm: SQLite lưu chuỗi ISO, SQL Server nhận đối tượng Date. */
  ghiTs(d: Date): Date | string { return this.laSqlite ? d.toISOString() : d; }
  docTs(v: unknown): Date { return v instanceof Date ? v : new Date(String(v)); }
  /** Cột DATE -> chuỗi 'YYYY-MM-DD'. */
  docNgay(v: unknown): string {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v).slice(0, 10);
  }
  /** Cột TIME -> 'HH:mm'. */
  docGio(v: unknown): string {
    if (v instanceof Date) return v.toISOString().slice(11, 16);
    return String(v).slice(0, 5);
  }
  ghiGio(s: string): string { return this.laSqlite ? s : `${s}:00`; }
  docBool(v: unknown): boolean { return v === true || v === 1 || v === '1'; }
  docSo(v: unknown): number { return v === null || v === undefined ? 0 : Number(v); }
}

export class Db {
  readonly dialect: Dialect;
  private constructor(readonly knex: Knex) {
    this.dialect = new Dialect(env.dbClient === 'sqlite');
  }

  static tao(tuyChon?: { sqliteFile?: string }): Db {
    if (env.dbClient === 'mssql') {
      return new Db(knexLib({
        client: 'mssql',
        connection: {
          server: env.mssql.host,
          port: env.mssql.port,
          user: env.mssql.user,
          password: env.mssql.password,
          database: env.mssql.database,
          options: { encrypt: env.mssql.encrypt, trustServerCertificate: env.mssql.trustServerCertificate, useUTC: true }
        },
        pool: { min: 0, max: 10 }
      }));
    }
    const file = tuyChon?.sqliteFile ?? env.sqliteFile;
    if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    const k = knexLib({
      client: 'better-sqlite3',
      connection: { filename: file },
      useNullAsDefault: true,
      pool: file === ':memory:' ? { min: 1, max: 1 } : { min: 1, max: 1 }
    });
    return new Db(k);
  }

  async khoiTao(): Promise<void> {
    if (this.dialect.laSqlite) await this.knex.raw('PRAGMA foreign_keys = ON');
  }
  async dong(): Promise<void> { await this.knex.destroy(); }
}
