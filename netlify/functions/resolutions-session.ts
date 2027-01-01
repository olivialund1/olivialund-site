import { clearedCookie, isConfigured, json, passwordMatches, sessionCookie } from '../lib/resolutions';

// POST signs in with the edit password, DELETE signs out.
export default async (req: Request): Promise<Response> => {
	if (req.method === 'DELETE') return json({ editor: false }, 200, { 'Set-Cookie': clearedCookie() });
	if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
	if (!isConfigured()) return json({ error: 'not configured' }, 503);

	let password: unknown;
	try {
		password = ((await req.json()) as Record<string, unknown> | null)?.password;
	} catch {
		return json({ error: 'invalid JSON' }, 400);
	}
	if (typeof password !== 'string' || password.length > 200) return json({ error: 'invalid payload' }, 400);
	if (!passwordMatches(password)) return json({ error: 'wrong password' }, 401);
	return json({ editor: true }, 200, { 'Set-Cookie': sessionCookie() });
};

// Slows down password guessing: a few tries a minute per visitor.
export const config = {
	path: '/api/resolutions/session',
	rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
