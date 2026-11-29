import Koa from 'koa';
import Router from '@koa/router';
import serve from 'koa-static';
import bodyParser from 'koa-bodyparser';
import { mkdir, appendFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = '0.0.0.0';
const PORT = 3000;

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(rootDir, 'public');
const dataDir = path.join(rootDir, 'data');
const dataFile = path.join(dataDir, 'feedback.jsonl');

const LIMITS = { name: 100, email: 254, subject: 150, message: 2000, phone: 30 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+0-9 ()-]+$/;

const ERRORS = {
  400: 'Некоректний запит: тіло має бути коректним JSON.',
  413: 'Тіло запиту перевищує 10 КБ.',
  500: 'Внутрішня помилка сервера.',
};

function validate(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return 'Тіло запиту має бути JSON-об’єктом.';
  }

  for (const field of ['name', 'email', 'subject', 'message']) {
    if (typeof body[field] !== 'string') {
      return `Поле "${field}" має бути рядком.`;
    }
    const value = body[field].trim();
    if (!value) {
      return `Поле "${field}" є обов’язковим.`;
    }
    if (value.length > LIMITS[field]) {
      return `Поле "${field}" задовге (максимум ${LIMITS[field]} символів).`;
    }
  }

  if (!EMAIL_RE.test(body.email.trim())) {
    return 'Потрібна коректна адреса електронної пошти.';
  }

  if (body.phone !== undefined && body.phone !== null) {
    if (typeof body.phone !== 'string') {
      return 'Поле "phone" має бути рядком.';
    }
    const phone = body.phone.trim();
    if (phone.length > LIMITS.phone) {
      return `Поле "phone" задовге (максимум ${LIMITS.phone} символів).`;
    }
    if (phone && !PHONE_RE.test(phone)) {
      return 'Телефон може містити лише +, цифри, пробіли, дужки та дефіс.';
    }
  }

  return null;
}

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((item) => item && item.family === 'IPv4' && !item.internal)
    .map((item) => item.address);
}

const app = new Koa();
const router = new Router();

app.use(async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    const status =
      Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
    if (status >= 500) {
      console.error(err);
    }
    ctx.status = status;
    ctx.body = { ok: false, error: ERRORS[status] ?? 'Помилка запиту.' };
  }
});

app.use(bodyParser({ enableTypes: ['json'], jsonLimit: '10kb' }));

router.post('/api/contact', async (ctx) => {
  const body = ctx.request.body;
  const error = validate(body);

  if (error) {
    ctx.status = 400;
    ctx.body = { ok: false, error };
    return;
  }

  const record = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    name: body.name.trim(),
    email: body.email.trim(),
    phone: typeof body.phone === 'string' ? body.phone.trim() : '',
    subject: body.subject.trim(),
    message: body.message.trim(),
  };

  try {
    await mkdir(dataDir, { recursive: true });
    await appendFile(dataFile, JSON.stringify(record) + '\n', 'utf8');
  } catch (err) {
    console.error('Failed to save feedback:', err);
    ctx.status = 500;
    ctx.body = { ok: false, error: 'Не вдалося зберегти звернення. Спробуйте пізніше.' };
    return;
  }

  ctx.status = 201;
  ctx.body = { ok: true, message: 'Звернення збережено локально.', id: record.id };
});

app.use(router.routes());
app.use(router.allowedMethods());
app.use(serve(publicDir));

app.listen(PORT, HOST, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  for (const address of lanAddresses()) {
    console.log(`LAN access: http://${address}:${PORT}`);
  }
});
