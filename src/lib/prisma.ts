// src/lib/prisma.ts
import { PrismaClient } from '../generated/prisma/index.js';
// Prisma Clientをインスタンス化
const prisma = new PrismaClient();

export default prisma; // 他のファイルから使えるようにエクスポート