/*
 借り出し、返却、一覧取得のAPIを提供するルート
 */

import express, { Request, Response, Router, NextFunction } from 'express';
import prisma from '../lib/prisma.js';
import {Book, RentalLog} from "../generated/prisma/index.js";

// user情報を拡張するためのインターフェース
interface AuthRequest extends Request { user?: { id: string } | any }

const router = Router();

// クッキー認証ミドルウェア
function requireAuth( req: AuthRequest, res: Response, next: NextFunction ) {
    // `cookie-parser` がセットされている前提で req.cookies を参照
    const cookies = (req as any).cookies as Record<string, any> | undefined; // 型アサーション
    const userId = cookies?.user_id || cookies?.userId || cookies?.auth_user; // クッキー名の例
    if (!userId) return res.status(401).json({ error: 'unauthenticated' }); // 未認証

    // userId を req.user にセット
    req.user = { id: String(userId) };
    next();
}

// 書籍の借り出し
router.get('/user/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user!.id;

        // 貸出履歴を取得
        const rentalLogs = await prisma.rentalLog.findMany({
            where: { user_id: userId }, // 指定ユーザーの貸出履歴を取得
            orderBy: { checkout_date: 'desc' }, // 最新の貸出が先頭に来るように並び替え
            include: { book: true } // 書籍情報も含めて取得
    }) as (RentalLog & { book: Book | null })[]; // rentalLogsの取得したデータの型を定義

        // 貸出履歴データを整形
        const history = rentalLogs.map((log) => {

            // 取得したlogからbook情報を取り出す
            const book = log.book;

            // APIレスポンス用にJSON形式で返す
            return {
            id: log.id,
            book: {
                isbn: book ? Number(book.isbn) : 0, // BigIntをNumberに変換
                name: book ? book.title : '不明な書籍', // titleをnameとして返す
            },
            checkout_date: log.checkout_date, // 貸出日
            return_date: log.due_date, // 返却期限
            returned_date: log.returned_date // 実際の返却日
        }
        });
        res.status(200).json( history );
    } catch (error) {
        console.error('貸出履歴取得エラー:', error);
        res.status(500).json({ error: '貸出履歴の取得に失敗しました。' });
    }
});
export default router