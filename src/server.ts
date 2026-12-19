import { taoContainer } from './config/container.js';
import { env } from './config/env.js';
import { taoApp } from './ui/app.js';

const c = await taoContainer();
const app = taoApp(c);
app.listen(env.port, () => {
  console.log(`HomestayX chạy tại ${env.baseUrl} (CSDL: ${env.dbClient}, cổng thanh toán: ${c.cong.ten})`);
});
