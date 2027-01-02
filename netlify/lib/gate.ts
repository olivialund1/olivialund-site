import { createHash, scryptSync, timingSafeEqual } from 'node:crypto';

// Password gates for the private pages under /personal.
//
// Signing in turns the password into a key. The browser keeps the key in a cookie;
// the server only holds the key's hash, so nothing here can be pasted in as a session.
// This repo is public and the passwords are short, so someone determined could still work them out.
// To change one, set its environment variable in Netlify and redeploy: that overrides the hash below.
interface GateOptions {
	cookie: string;
	/** API path the cookie is sent to. */
	path: string;
	salt: string;
	keyHash: string;
	env: string;
}

const SESSION_DAYS = 90;
const sha = (value: string) => createHash('sha256').update(value).digest();

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', ...headers },
	});

function makeGate({ cookie, path, salt, keyHash, env }: GateOptions) {
	const keyFor = (password: string) => scryptSync(password, salt, 32).toString('hex');
	let expected: Buffer | undefined;
	const keyMatches = (key: string) => {
		const override = process.env[env];
		expected ??= override ? sha(keyFor(override)) : Buffer.from(keyHash, 'hex');
		return timingSafeEqual(sha(key), expected);
	};
	const setCookie = (value: string, maxAge: number) => ({
		'Set-Cookie': `${cookie}=${value}; Path=${path}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`,
	});

	return {
		/** True when the request carries a session made with the current password. */
		isOpen(req: Request): boolean {
			const raw = (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${cookie}=`));
			const key = raw?.slice(cookie.length + 1);
			return Boolean(key) && keyMatches(key!);
		},
		/** POST signs in with the password, DELETE signs out. */
		async session(req: Request): Promise<Response> {
			if (req.method === 'DELETE') return json({ open: false }, 200, setCookie('', 0));
			if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
			let password: unknown;
			try {
				password = ((await req.json()) as Record<string, unknown> | null)?.password;
			} catch {
				return json({ error: 'invalid JSON' }, 400);
			}
			if (typeof password !== 'string' || password.length > 200) return json({ error: 'invalid payload' }, 400);
			const key = keyFor(password);
			if (!keyMatches(key)) return json({ error: 'wrong password' }, 401);
			return json({ open: true }, 200, setCookie(key, SESSION_DAYS * 86400));
		},
	};
}

export const resolutionsGate = makeGate({
	cookie: 'resolutions_session',
	path: '/api/resolutions',
	salt: 'olivialund.com/resolutions-2027',
	keyHash: 'ec6c15350c4831043b8b0d5523dc0f3c349565b5b715c302545528af1f489fad',
	env: 'RESOLUTIONS_PASSWORD',
});

export const todoGate = makeGate({
	cookie: 'todo_session',
	path: '/api/todo',
	salt: 'olivialund.com/to-do',
	keyHash: 'cf7fabc7a67536b42ef249586af50c196df9bdc287627e17d78397e94144e3cb',
	env: 'TODO_PASSWORD',
});
