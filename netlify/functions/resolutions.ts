import { getDatabase } from '@netlify/database';
import { json, resolutionsGate } from '../lib/gate';

type Doc = Record<string, unknown>;

const PATH = /^(days\/2027-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])|settings\/(plan|goals)|reviews\/2027-(0[1-9]|1[0-2]))$/;
const MAX_BYTES = 40_000;

// Private: nothing is returned without the session. GET returns the whole log, PUT saves one document.
export default async (req: Request): Promise<Response> => {
	if (!resolutionsGate.isOpen(req)) return json({ error: 'locked' }, 401);

	if (req.method === 'GET') {
		const { sql } = getDatabase();
		const rows = (await sql`SELECT path, data FROM resolution_docs`) as { path: string; data: Doc }[];
		return json({ docs: Object.fromEntries(rows.map((r) => [r.path, r.data])) });
	}

	if (req.method !== 'PUT') return new Response('Method Not Allowed', { status: 405 });

	const raw = await req.text();
	if (raw.length > MAX_BYTES) return json({ error: 'too large' }, 413);
	let body: { path?: unknown; data?: unknown } | null;
	try {
		body = JSON.parse(raw);
	} catch {
		return json({ error: 'invalid JSON' }, 400);
	}
	const { path, data } = body ?? {};
	if (typeof path !== 'string' || !PATH.test(path) || typeof data !== 'object' || data === null || Array.isArray(data)) {
		return json({ error: 'invalid payload' }, 400);
	}

	const { sql } = getDatabase();
	const value = JSON.stringify(data);
	await sql`
		INSERT INTO resolution_docs (path, data) VALUES (${path}, ${value}::jsonb)
		ON CONFLICT (path) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
	`;
	return new Response(null, { status: 204 });
};

export const config = { path: '/api/resolutions' };
