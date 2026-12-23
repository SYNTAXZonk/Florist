import { existsSync } from 'fs';
if (existsSync('.env')) {
  try { process.loadEnvFile('.env'); } catch { /* ignore */ }
}
