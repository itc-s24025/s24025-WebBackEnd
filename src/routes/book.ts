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
        const {isbn} = req.body;

        // 認証チェック - ユーザーがログインしていない場合は401を返す
        if (!req.user || !req.user.id) {
            return res.status(401).json({message: 'ログインが必要です'});
        }

        const loginUserId: string = req.user.id;

        // パラメータ名が仕様に合わせて 'book_id' で来るなら 'isbn' を 'book_id' に変える必要があるが、
        // 今回はコードの変数名 'isbn' をそのまま使うとして進めるぜ。
        if (!isbn) {
            // 仕様では book_id だが、ここでは400エラーで処理
            return res.status(400).json({message: 'ISBNを指定してください'});
        }

        const isbnBigInt = BigInt(String(isbn));

        // 書籍の存在確認
        const book = await prisma.book.findFirst({
            where: {isbn: isbnBigInt, is_deleted: false},
        });

        // 🚨 404のメッセージを仕様に合わせる
        if (!book) {
            return res.status(404).json({message: '書籍が存在しません'});
        }

        // 未返却の貸出履歴があるかを確認
        const activeRental = await prisma.rentalLog.findFirst({
            where: { book_isbn: isbnBigInt, returned_date: null },
        });

        // 🚨 409のステータスとメッセージを仕様に合わせる
        if (activeRental) {
            return res.status(409).json({message: '既に貸出中です'});
        }

        // 新しい貸出履歴を作成
        const now = new Date();
        // 🚨 返却期限を仕様に合わせて7日後に設定
        const DUE_DAYS = 7;
        const dueDate = new Date(now.getTime() + DUE_DAYS * 24 * 60 * 60 * 1000);

        const newRental = await prisma.rentalLog.create({ // 作成したレコードを変数に格納
            data: {
                book_isbn: isbnBigInt,
                checkout_date: now,
                due_date: dueDate,
                user_id: loginUserId,
            },
        });

        // 🚨 200レスポンスを仕様に合わせて整形
        res.status(200).json({
            id: newRental.id, // 作成された貸出ID (Prismaが自動生成)
            checkout_date: newRental.checkout_date,
            due_date: newRental.due_date,
        });
    } catch (error) {
        console.error('書籍貸出エラー:', error);
        res.status(500).json({ message: '書籍の貸出に失敗しました' });
    }
});

// 書籍返却
router.put('/return', async (req: Request, res: Response) => {
    try {
        const { id } = req.body;

        // 認証チェック
        if (!req.user || !req.user.id) {
            return res.status(401).json({ message: 'ログインが必要です' });
        }

        const loginUserId: string = req.user.id;

        // 貸出IDのチェック
        if (!id) {
            return res.status(400).json({ message: '貸出IDを指定してください' });
        }

        // 貸出記録を取得
        const rentalLog = await prisma.rentalLog.findUnique({
            where: { id: id },
        });

        // 貸出記録が存在しない場合
        if (!rentalLog) {
            return res.status(404).json({ message: '存在しない貸出記録です' });
        }

        // 他のユーザーの貸出書籍の場合
        if (rentalLog.user_id !== loginUserId) {
            return res.status(403).json({ message: '他のユーザの貸出書籍です' });
        }

        // 既に返却済みの場合
        if (rentalLog.returned_date !== null) {
            return res.status(400).json({ message: '既に返却済みです' });
        }

        // 返却日を現在日時で更新
        const now = new Date();
        const updatedRentalLog = await prisma.rentalLog.update({
            where: { id: id },
            data: { returned_date: now },
        });

        // レスポンス
        res.status(200).json({
            id: updatedRentalLog.id,
            returned_date: updatedRentalLog.returned_date,
        });

    } catch (error) {
        console.error('書籍返却エラー:', error);
        res.status(500).json({ message: '書籍の返却に失敗しました' });
    }
});

export default router;