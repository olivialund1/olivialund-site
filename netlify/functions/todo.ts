import { getDatabase } from '@netlify/database';
import { json, todoGate } from '../lib/gate';

const ID = /^[a-z0-9-]{6,40}$/;
const isDay = (value: unknown): value is string =>
	typeof value === 'string' &&
	/^\d{4}-\d{2}-\d{2}$/.test(value) &&
	!Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
	new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

// Private: every call needs the session.
// GET lists the tasks, PUT creates or replaces one, DELETE ?id= removes one.
export default async (req: Request): Promise<Response> => {
	if (!todoGate.isOpen(req)) return json({ error: 'locked' }, 401);
	const { sql } = getDatabase();

	if (req.method === 'GET') {
		// Cast to text so a day never shifts with a server's time zone.
		const tasks = await sql`SELECT id, name, due::text AS due, done::text AS done FROM todo_tasks ORDER BY due, created_at`;
		return json({ tasks });
	}

	if (req.method === 'DELETE') {
		const id = new URL(req.url).searchParams.get('id') ?? '';
		if (!ID.test(id)) return json({ error: 'invalid id' }, 400);
		await sql`DELETE FROM todo_tasks WHERE id = ${id}`;
		return new Response(null, { status: 204 });
	}

	if (req.method !== 'PUT') return new Response('Method Not Allowed', { status: 405 });

	let task: Record<string, unknown> | null;
	try {
		task = await req.json();
	} catch {
		return json({ error: 'invalid JSON' }, 400);
	}
	const { id, name, due, done = null } = task ?? {};
	if (typeof id !== 'string' || !ID.test(id) || typeof name !== 'string' || !name.trim() || name.length > 200 || !isDay(due) || !(done === null || isDay(done))) {
		return json({ error: 'invalid task' }, 400);
	}
	await sql`
		INSERT INTO todo_tasks (id, name, due, done) VALUES (${id}, ${name.trim()}, ${due}::date, ${done}::date)
		ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, due = EXCLUDED.due, done = EXCLUDED.done
	`;
	return new Response(null, { status: 204 });
};

export const config = { path: '/api/todo' };
