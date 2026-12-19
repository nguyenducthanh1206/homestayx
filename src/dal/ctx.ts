import { Knex } from 'knex';
import { Dialect } from './db.js';

/** Ngữ cảnh truy cập dữ liệu: kết nối (hoặc giao dịch) hiện hành + phương ngữ SQL. */
export class Ctx {
  constructor(readonly q: Knex | Knex.Transaction, readonly d: Dialect) {}
}

export abstract class RepoCoSo {
  constructor(protected readonly ctx: Ctx) {}
  protected get q() { return this.ctx.q; }
  protected get d() { return this.ctx.d; }
}
