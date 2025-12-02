import { Router, Request, Response } from 'express';
import prisma from '../lib/prisma.js';
import { Book, Author, Publisher } from '../generated/prisma/index.js';

const router = Router();
const ITEMS_PER_PAGE = 5; // 1ページあたりの表示件数

// 書籍一覧
// GET /book/list/:page
router.get('/list{/:page}', async (req: Request, res: Response) => {
    try {
        // パラメータからページ番号を取得
        // 例: GET /book/list/3 → req.params は { page: '3' }
        const pageParam = req.params.page;
        // req.params.page（文字列またはundefined）があれば parseInt(..., 10) で10進数に変換して currentPage に入れる
        const currentPage = pageParam ? parseInt(pageParam, 10) : 1;

        // ページ番号が不正な場合はエラー
        if (isNaN(currentPage) || currentPage < 1) {
            return res.status(400).json({ message: '無効なページ番号です' });
        }

        // スキップする件数を計算
        const skip = (currentPage - 1) * ITEMS_PER_PAGE;

        // データベースから書籍を取得
        const booksData = await prisma.book.findMany({
            skip: skip, // スキップする件数
            take: ITEMS_PER_PAGE, // 1ページあたりの件数
            orderBy: [
                {publication_year: 'desc'}, // 出版年の降順
                {publication_month: 'desc'}, // 出版月の降順
            ],
            where: {
                is_deleted: false, // 論理削除されていない書籍のみ
            },
            include: {
                author: true, // 著者情報を含める
            },
            // booksDataはBook型で、authorプロパティはAuthor型の配列だと伝えている
        }) as (Book & { author: Author })[];

        // 全体の書籍数をカウントして最終ページを計算
        const totalBooks = await prisma.book.count({
            where: { is_deleted: false } // 論理削除されていない書籍のみ
        });

        //  最終ページを計算
        const lastPage = Math.ceil(totalBooks / ITEMS_PER_PAGE);

        // 404 (最終ページを超えている場合)
        if (currentPage > lastPage && lastPage > 0) {
            return res.status(404).json({ message: 'ページが見つかりません' });
        }

        // レスポンスの形式に整形
        const formattedBooks = booksData.map(book => {
            // BigIntのISBNをNumberに変換
            const isbnNumber = Number(book.isbn);

            // 出版年月を 'YYYY-MM' 形式の文字列に整形
            const year = book.publication_year;
            // month は SmallInt (1-12) なので、padStartを使って2桁にする
            const month = String(book.publication_month).padStart(2, '0');
            const publicationYearMonth = `${year}-${month}`;

            // 整形した書籍情報を返す
            return {
                isbn: isbnNumber,
                title: book.title,
                author: {
                    name: book.author.name,
                },
                publication_year_month: publicationYearMonth,
            };
        });

        // 最終レスポンスを構築
        const response = {
            current: currentPage, // 現在のページ
            last_page: lastPage, // 最終ページ
            books: formattedBooks, // 書籍一覧
        };

        res.status(200).json(response);
    } catch (error) {
        console.error('書籍一覧取得エラー:', error);
        res.status(500).json({ message: '書籍一覧の取得に失敗しました' });
    }
});

// 書籍詳細
router.get('/detail{/:isbn}', async (req: Request, res: Response) => {
    try {
        const isbnParam = req.params.isbn;

        if (!isbnParam) {
            return res.status(400).json({ message: 'ISBNを指定してください' });
        }

        // ISBNをNumberに変換
        const isbnBigInt = Number(isbnParam);

        // データベースから書籍を取得
        const book = await prisma.book.findFirst({
            where: { isbn: BigInt(isbnBigInt), is_deleted: false },
            include: { author: true, publisher: true },
        })

        if (!book) {
        return  res.status(404).json({ message: '書籍が見つかりません' });
    }
        // 出版年月を 'YYYY-MM' 形式の文字列に整形
        const year = book.publication_year;
        const month = String(book.publication_month).padStart(2, '0');
        const publicationYearMonth = `${year}-${month}`;

        // レスポンスの形式に整形
        const response = {
            isbn: Number(book.isbn), // BigIntをNumberに変換
            title: book.title,
            author: {
                name: book.author ? book.author.name : '不明な著者',
            },
            publisher: {
                name: book.publisher ? book.publisher.name : '不明な出版社',
            },
            publication_year_month: publicationYearMonth,
        };

        res.status(200).json(response);
            }catch (error) {
        console.error('書籍詳細取得エラー:', error);
        res.status(500).json({ message: '書籍詳細の取得に失敗しました' });
    }
});

// 書籍貸出
router.post('/rental', async (req: Request, res: Response) => {
    try {
        const { isbn } = req.body;
        const loginUserId: string = req.user?.id as string;

        if (!isbn) {
            return res.status(400).json({ message: 'ISBNを指定してください' });
        }

        const isbnBigInt = BigInt(String(isbn));

        const book = await prisma.book.findFirst({
            where: { isbn: BigInt(isbn), is_deleted: false },
        });


        if (!book) {
            return res.status(404).json({ message: '書籍が見つかりません' });
        }

        // 未返却の貸出履歴があるかを確認（returned_date が NULL のもの）
        const activeRental = await prisma.rentalLog.findFirst({
            where: { book_isbn: isbnBigInt, returned_date: null },
        });

        if (activeRental) {
            return res.status(400).json({ message: 'この書籍は既に貸出中です' });
        }

        // 新しい貸出履歴を作成（例: 返却期限を14日後に設定）
        const now = new Date();
        const dueDate = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

        await prisma.rentalLog.create({
            data: {
                book_isbn: isbnBigInt,
                checkout_date: now,
                due_date: dueDate,
user_id:     loginUserId  },
        });
        res.status(200).json({ message: '書籍の貸出が完了しました' });
} catch (error) {
    console.error('書籍貸出エラー:', error);
    res.status(500).json({ message: '書籍の貸出に失敗しました' });
}
});

export default router;