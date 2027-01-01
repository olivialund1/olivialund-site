import { createHash, scryptSync, timingSafeEqual } from 'node:crypto';

// Signing in turns the password into a key. The browser keeps the key in a cookie;
// the server only holds the key's hash, so nothing here can be pasted in as a session.
// This repo is public and the password is short, so someone determined could still work it out.
// To change it, set RESOLUTIONS_PASSWORD in Netlify and redeploy: that overrides the hash below.
const KEY_HASH = 'ec6c15350c4831043b8b0d5523dc0f3c349565b5b715c302545528af1f489fad';

const COOKIE = 'resolutions_session';
const SESSION_DAYS = 90;

const sha = (value: string) => createHash('sha256').update(value).digest();
const keyFor = (password: string) => scryptSync(password, 'olivialund.com/resolutions-2027', 32).toString('hex');

let expected: Buffer | undefined;
function expectedHash(): Buffer {
	const override = process.env.RESOLUTIONS_PASSWORD;
	expected ??= override ? sha(keyFor(override)) : Buffer.from(KEY_HASH, 'hex');
	return expected;
}
const keyMatches = (key: string) => timingSafeEqual(sha(key), expectedHash());

/** The session key for a correct password, otherwise null. */
export function signIn(password: string): string | null {
	const key = keyFor(password);
	return keyMatches(key) ? key : null;
}

export function isEditor(req: Request): boolean {
	const raw = (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
	const key = raw?.slice(COOKIE.length + 1);
	return Boolean(key) && keyMatches(key!);
}

const cookie = (value: string, maxAge: number) =>
	`${COOKIE}=${value}; Path=/api/resolutions; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

export const sessionCookie = (key: string) => cookie(key, SESSION_DAYS * 86400);
export const clearedCookie = () => cookie('', 0);

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', ...headers },
	});
