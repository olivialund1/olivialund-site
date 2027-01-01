import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

// The edit password lives only in the RESOLUTIONS_PASSWORD environment variable
// (Netlify: Project configuration > Environment variables). Never commit it: this repo is public.
const COOKIE = 'resolutions_session';
const SESSION_DAYS = 90;

const sha = (value: string) => createHash('sha256').update(value).digest();
const sign = (expires: string, password: string) =>
	createHmac('sha256', sha(`resolutions-session:${password}`)).update(expires).digest('hex');

export const isConfigured = () => Boolean(process.env.RESOLUTIONS_PASSWORD);

export function passwordMatches(attempt: string): boolean {
	const password = process.env.RESOLUTIONS_PASSWORD;
	return Boolean(password) && timingSafeEqual(sha(attempt), sha(password!));
}

/** True when the request carries a session cookie signed with the current password. */
export function isEditor(req: Request): boolean {
	const password = process.env.RESOLUTIONS_PASSWORD;
	if (!password) return false;
	const raw = (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
	const [expires, signature] = raw?.slice(COOKIE.length + 1).split('.') ?? [];
	if (!expires || !signature || !(Number(expires) > Date.now())) return false;
	return timingSafeEqual(sha(signature), sha(sign(expires, password)));
}

const cookie = (value: string, maxAge: number) =>
	`${COOKIE}=${value}; Path=/api/resolutions; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

export function sessionCookie(): string {
	const maxAge = SESSION_DAYS * 86400;
	const expires = String(Date.now() + maxAge * 1000);
	return cookie(`${expires}.${sign(expires, process.env.RESOLUTIONS_PASSWORD!)}`, maxAge);
}

export const clearedCookie = () => cookie('', 0);

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', ...headers },
	});
