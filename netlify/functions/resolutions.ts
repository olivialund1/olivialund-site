import { getDatabase } from '@netlify/database';
import { isEditor, json } from '../lib/resolutions';

type Doc = Record<string, unknown>;

const PATH = /^(days\/2027-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])|settings\/(plan|goals)|reviews\/2027-(0[1-9]|1[0-2]))$/;
const MAX_BYTES = 40_000;

/** What everyone else sees: the free-text notes stay private. */
function publicView(path: string, data: Doc): Doc {
	const { note: _note, where: _where, ...rest } = data;
	return path.startsWith('settings/') ? data : rest;
}

// GET returns the whole log (public, minus notes). PUT saves one document and needs the edit session.
export default async (req: Request): Promise<Response> => {
	const editor = isEditor(req);

	if (req.method === 'GET') {
		const { sql } = getDatabase();
		const rows = (await sql`SELECT path, data FROM resolution_docs`) as { path: string; data: Doc }[];
		const docs = Object.fromEntries(rows.map((r) => [r.path, editor ? r.data : publicView(r.path, r.data)]));
		return json({ editor, docs });
	}

	if (req.method !== 'PUT') return new Response('Method Not Allowed', { status: 405 });
	if (!editor) return json({ error: 'locked' }, 401);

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
