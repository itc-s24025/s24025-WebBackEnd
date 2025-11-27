// src/lib/auth.ts
import * as argon2 from 'argon2';
import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import prisma from './prisma.js';

// ----------------------------------------------------
// 1. Argon2 パスワード処理
// ----------------------------------------------------

export async function hashPassword(password: string): Promise<string> {
    return await argon2.hash(password);
}

export async function verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
    return await argon2.verify(hash, plainPassword);
}

// ----------------------------------------------------
// 2. Passport.js 戦略
// ----------------------------------------------------

export function setupPassportStrategy(): void {

    passport.use(new LocalStrategy({
        usernameField: 'email',
        passwordField: 'password'
    }, (email, password, done): void => {

        (async () => {
            const GENERIC_ERROR_MESSAGE = 'メールアドレスまたはパスワードが間違っています。';

            try {
                const user = await prisma.user.findFirst({
                    where: { email: email, is_deleted: false }
                });

                if (!user || !user.password) {
                    done(null, false, { message: GENERIC_ERROR_MESSAGE });
                    return;
                }

                const ok = await verifyPassword(user.password, password);

                if (ok) {
                    done(null, user);
                } else {
                    done(null, false, { message: GENERIC_ERROR_MESSAGE });
                }

            } catch (err) {
                done(err);
            }
        })();

    }));

    // ----------------------------------------------------
    // 3. serialize / deserialize
    // ----------------------------------------------------

    passport.serializeUser((user: any, done): void => {
        done(null, user.id);
    });

    passport.deserializeUser((id: string, done): void => {
        (async () => {
            try {
                const user = await prisma.user.findUnique({ where: { id } });
                done(null, user);
            } catch (err) {
                done(err);
            }
        })();
    });
}
