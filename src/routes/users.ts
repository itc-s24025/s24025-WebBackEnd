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
export default router