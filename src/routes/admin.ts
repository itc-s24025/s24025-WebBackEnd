import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma.js';

/*
    管理者用ルーター
 */

const router = Router();

// 著者名登録
router.post('/author', async (req: Request, res: Response, next: NextFunction) => {
    const { name } = req.body;

    if (!name) {
        return res.status(400).json({ error: '著者名を指定してください。' });
    }

    try {
        // 既に存在する著者名か確認
        const existingAuthor = await prisma.author.findFirst({
            where: { name },
        });
        if (existingAuthor) {
            return res.status(400).json({ error: '既に存在する著者名です。' });
        }

        // 新しい著者名を登録
        const newAuthor = await prisma.author.create({
            data: { name },
        });
        res.status(200).json({id: newAuthor.id, name: newAuthor.name});

    } catch (error) {
        console.error('著者登録エラー:', error);
        return res.status(400).json({message: '著者登録に失敗しました。'} );
    }
});

// 著者名更新
router.put('/author', async (req: Request, res: Response, next: NextFunction) => {
    const { id, name } = req.body;

    if (!id || !name) {
        return res.status(400).json({ error: '著者IDと著者名を指定してください。' });
    }

    try {
        // 著者名を更新
        const updatedAuthor = await prisma.author.update({
            where: { id: String(id) },
            data: { name },
        });
        res.status(200).json({id: updatedAuthor.id, name: updatedAuthor.name});

    } catch (error) {
        console.error('著者名更新エラー:', error);
        return res.status(400).json({message: '著者名の更新に失敗しました。'} );
    }
});

// 著者名削除
router.delete('/author', async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.body;

    if (!id) {
        return res.status(400).json({ error: '著者IDを指定してください。' });
    }

    try {
        // 著者名を削除
        await prisma.author.delete({
            where: { id: String(id) },
        });
        res.status(200).json({message: '著者名の削除が成功しました。'});

    } catch (error) {
        console.error('著者名削除エラー:', error);
        return res.status(400).json({message: '著者名の削除に失敗しました。'});
    }
});

// 出版社名登録
router.post('/publisher' , async (req: Request, res: Response, next: NextFunction) => {
    const { name } = req.body;

    if (!name) {
        return res.status(400).json({ error: '出版社名を指定してください。' });
    }
    try {
        // 既に存在する出版社名か確認
        const existingPublisher = await prisma.publisher.findFirst({
            where: { name },
        });
        if (existingPublisher) {
            return res.status(400).json({ error: '既に存在する出版社名です。' });
        }

        // 新しい出版社名を登録
        const newPublisher = await prisma.publisher.create({
            data: { name },
        });
        res.status(200).json({id: newPublisher.id, name: newPublisher.name});
    } catch (error) {
        console.error('出版社登録エラー:', error);
        return res.status(400).json({message: '出版社登録に失敗しました。'} );
    }
});

// 出版社名更新
router.put('/publisher', async (req: Request, res: Response, next: NextFunction) => {
    const { id, name } = req.body;

    if (!id || !name) {
        return res.status(400).json({ error: '出版社IDと出版社名を指定してください。' });
    }

    try {
        // 出版社名を更新
        const updatedPublisher = await prisma.publisher.update({
            where: { id: String(id) },
            data: { name },
        });
        res.status(200).json({id: updatedPublisher.id, name: updatedPublisher.name});
    } catch (error) {
        console.error('出版社名更新エラー:', error);
        return res.status(400).json({message: '出版社名の更新に失敗しました。'} );
    }
});

// 出版社名削除
router.delete('/publisher', async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.body;

    if (!id) {
        return res.status(400).json({ error: '出版社IDを指定してください。' });
    }

    try {
        // 出版社名を削除
        await prisma.publisher.update({
            where: { id: String(id) },
            data: { is_deleted: true },
        });
        res.status(200).json({message: '出版社名の削除が成功しました。'});
    } catch (error) {
        console.error('出版社名削除エラー:', error);
        return res.status(400).json({message: '出版社名の削除に失敗しました。'});
    }
});

// 書籍登録
router.post('/book', async (req: Request, res: Response, next: NextFunction) => {

    const { isbn, title, author_id, publisher_id, publication_year , publication_month } = req.body;

    if (!isbn || !title || !author_id || !publisher_id || !publication_year || !publication_month) {
        return res.status(400).json({ error: '必要な書籍情報をすべて指定してください。' });
    }

    // ISBNを文字列に変換
    const isbnBigInt = BigInt(isbn);
    try {
        // 既に存在するISBNか確認
        const existingBook = await prisma.book.findFirst({
            where: { isbn: isbnBigInt }
        });
        if (existingBook) {
            return res.status(400).json({ error: '既に存在するISBNです。' });
        }

        // 新しい書籍を登録
        const newBook = await prisma.book.create({
            data: {
                isbn: isbnBigInt,
                title: String(title),
                author_id: String(author_id),
                publisher_id: String(publisher_id),
                publication_year: Number(publication_year),
                publication_month: Number(publication_month)
            },
        });
        res.status(200).json({message: '書籍登録が成功しました。'});
    }
    catch (error) {
        console.error('書籍登録エラー:', error);
        return res.status(400).json({message: '書籍登録に失敗しました。'} );
    }
})

// 書籍更新
router.put('/book', async (req: Request, res: Response, next: NextFunction) => {
    const { isbn, title, author_id, publisher_id, publication_year , publication_month } = req.body;

    if (!isbn || !title || !author_id || !publisher_id || !publication_year || !publication_month) {
        return res.status(400).json({ error: '必要な書籍情報をすべて指定してください。' });
    }

    // ISBNを文字列に変換
    const isbnBigInt = BigInt(isbn);

    try {
        // 書籍情報を更新
        const updatedBook = await prisma.book.update({
            where: { isbn: isbnBigInt },
            data: {
                isbn: isbnBigInt,
                title: String(title),
                author_id: String(author_id),
                publisher_id: String(publisher_id),
                publication_year: Number(publication_year),
                publication_month: Number(publication_month)
            },
        });
        res.status(200).json({message: '書籍情報の更新が成功しました。'});
    }
    catch (error) {
        console.error('書籍情報更新エラー:', error);
        return res.status(400).json({message: '書籍情報の更新に失敗しました。'} );
    }
})

// 書籍削除
router.delete('/book', async (req: Request, res: Response, next: NextFunction) => {
    const { isbn } = req.body;

    if (!isbn) {
        return res.status(400).json({ error: 'ISBNを指定してください。' });
    }

    // ISBNを文字列に変換
    const isbnBigInt = BigInt(isbn);

    try {
        // 書籍を削除
        await prisma.book.update({
            where: { isbn: isbnBigInt },
            data: { is_deleted: true },
        });
        res.status(200).json({message: '書籍の削除が成功しました。'});
    } catch (error) {
        console.error('書籍削除エラー:', error);
        return res.status(400).json({message: '書籍の削除に失敗しました。'});
    }
});

export default router