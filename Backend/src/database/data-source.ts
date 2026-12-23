import 'dotenv/config';
import { DataSource } from 'typeorm';
const compiled = process.argv.some((value) => value.includes('/dist/'));
export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  entities: [compiled ? 'dist/**/*.entity.js' : 'src/**/*.entity.ts'],
  migrations: [
    compiled ? 'dist/database/migrations/*.js' : 'src/database/migrations/*.ts',
  ],
  synchronize: false,
});
