import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

const DB_PATH = process.env.DB_PATH || './data/clinical_trial.db';

export const AppDataSource = new DataSource({
  type: 'sqlite',
  database: DB_PATH,
  entities: [__dirname + '/src/entities/**/*.{ts,js}'],
  synchronize: true,
  logging: false,
  migrations: [__dirname + '/src/migrations/**/*.{ts,js}'],
  subscribers: [__dirname + '/src/subscribers/**/*.{ts,js}'],
});

export default AppDataSource;
