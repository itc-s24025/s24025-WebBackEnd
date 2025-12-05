import 'express-session'
import 'passport'

// セッションデータに messages プロパティを追加
declare module 'express-session' {
    interface SessionData {
        messages: string[];
    }
}

// BigIntのJSON変換を定義
declare global {
    interface Bigint {
        toJSON(): string;
    }

    // ExpressのUser型を拡張
    namespace Express {
        interface User {
            id: string;
            name: string;
            is_admin: boolean;
        }
    }
}
// PassportのAuthenticateOptionsにfailureMessageプロパティを追加
declare module 'passport' {
    interface AuthenticateOptions {
        failureMessage?: string | boolean; // trueの場合、デフォルトのメッセージが使用されます
    }
}