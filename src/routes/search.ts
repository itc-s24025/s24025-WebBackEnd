import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma.js';

/*
    検索用ルーター
 */

const router = Router();


// 著者名検索
router.get('/author', async (req: Request, res: Response, next: NextFunction) => {
    const { keyword } = req.query;
    if (!keyword || typeof keyword !== 'string') {
        return res.status(400).json({ error: 'キーワードを指定してください。' });
    }

    try {
        // 著者名を検索
        const authors = await prisma.author.findMany({
            where: {
                name: {
                    contains: keyword,
                },
                is_deleted: false,
            },
            select: {
                id: true,
                name: true
            }
        });
        res.status(200).json(authors);
    } catch (error) {
        console.error('著者名検索エラー:', error);
        return res.status(400).json({message: '著者名の検索に失敗しました。'});
    }
});

// 出版社名検索
router.get('/publisher', async (req: Request, res: Response, next: NextFunction) => {
    const { keyword } = req.query;
    if (!keyword || typeof keyword !== 'string') {
        return res.status(400).json({ error: 'キーワードを指定してください。' });
    }

    try {
        // 出版社名を検索
        const publishers = await prisma.publisher.findMany({
            where: {
                name: {
                    contains: keyword,
                },
                is_deleted: false,
            },
            select: {
                id: true,
                name: true
            }
        });
        res.status(200).json(publishers);
    } catch (error) {
        console.error('出版社名検索エラー:', error);
        return res.status(400).json({message: '出版社名の検索に失敗しました。'});
    }
});

export default router