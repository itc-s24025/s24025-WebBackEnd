import {NextFunction, Router, Request, Response} from 'express'
import passport from 'passport'
import prisma from '../lib/prisma.js'
import { hashPassword } from "../lib/auth.js";

const router = Router()

/* ユーザー一覧を取得 */
router.get('/', async (req, res, next) => {
    res.send('respond with a resource')
})

/* ユーザー登録 */
router.post('/register', async (req, res, next) => {
        const {email, name, password} = req.body

        // パラメータのバリデーション
        if (!email || !name || !password) {
            return res.status(400).json({ reason: 'メールアドレス、名前、パスワードを全て指定してください。' });
        }

    try {
        // メールアドレスの重複チェック
        const existingUser = await prisma.user.findUnique({
            where: { email: email }});
        if (existingUser && !existingUser.is_deleted) {
            return res.status(400).json({ reason: 'このメールアドレスは既に登録されています。' });
        }

        //  パスワードをハッシュ化
        const hashedPassword = await hashPassword(password)
        // ユーザーを作成
        const newUser = await prisma.user.create({
            data: {name, email, password: hashedPassword}})

        // 成功レスポンスを返す
        res.status(200).send()

    } catch (error) {
        console.error('ユーザー登録エラー:', error);
        return res.status(400).json({ reason: '登録処理中に予期せぬエラーが発生しました。' });    }
})

/* ログイン */
router.post('/login', async (req, res, next) => {
    passport.authenticate('local', (err: any, user: any, info: { message: string}) => {

        // エラーが発生した場合
        if (err) {
            return next(err);
        }

        // ユーザーが見つからない場合
        if (!user) {
            return res.status(401).json().end();
        }

        // ログイン処理
        req.logIn(user, (err) => {
            if (err) {
                return next(err);
            }
            return res.status(200).json({ message: 'ok' });
        });
    })(req, res, next);
})

// 借り出し記録
router.get('/history', async (req: Request, res: Response) => {
    try {
        // 認証チェック
        if (!req.user || !req.user.id) {
            return res.status(401).json({ message: 'ログインが必要です' });
        }

        const loginUserId: string = req.user.id;

        // ログインユーザーの貸出履歴を取得（貸出日の新しい順）
        const rentalLogs = await prisma.rentalLog.findMany({
            where: {
                user_id: loginUserId,
            },
            include: {
                book: true, // 書籍情報を含める
            },
            orderBy: {
                checkout_date: 'desc', // 貸出日の降順（新しい順）
            },
        });

        // レスポンスの形式に整形
        const formattedHistory = rentalLogs.map(log => ({
            id: log.id,
            book: {
                isbn: Number(log.book.isbn), // BigIntをNumberに変換
                name: log.book.title, // titleをnameとして返す
            },
            checkout_date: log.checkout_date,
            due_date: log.due_date,
            returned_date: log.returned_date,
        }));

        // レスポンス
        res.status(200).json({
            history: formattedHistory,
        });

    } catch (error) {
        console.error('借り出し記録取得エラー:', error);
        res.status(500).json({ message: '借り出し記録の取得に失敗しました' });
    }
});

export default router