// The list on /personal/to-do. Nothing is sent by the server until the password is accepted.
import { startDancers } from './todo-dancers.js';

const API = '/api/todo';
const $ = (id) => document.getElementById(id);
const root = $('todo');
const crew = startDancers($('floor'));

let tasks = [];
let editing = '';
let removed = null;
let undoTimer = 0;

/* ---------- days: plain YYYY-MM-DD strings in the viewer's own time zone ---------- */
const two = (n) => String(n).padStart(2, '0');
const today = () => {
	const d = new Date();
	return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
const noon = (day) => {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(y, m - 1, d, 12);
};
const gap = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
const nice = (day) =>
	noon(day).toLocaleDateString('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		...(day.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }),
	});
const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
const until = (due) => {
	const n = gap(today(), due);
	return n < 0 ? `${days(-n)} late` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${days(n)}`;
};

/* ---------- talking to the server ---------- */
const say = (text) => { $('status').textContent = text; };
function setOpen(open) {
	root.classList.toggle('locked', !open);
	root.classList.remove('waiting');
	$('lock').hidden = !open;
}
async function load() {
	try {
		const res = await fetch(API, { cache: 'no-store' });
		if (res.status === 401) {
			tasks = [];
			setOpen(false);
		} else {
			if (!res.ok) throw new Error();
			({ tasks } = await res.json());
			setOpen(true);
		}
		render();
	} catch {
		root.classList.remove('waiting');
		if (root.classList.contains('locked')) $('pwmsg').textContent = 'Can’t reach the page right now. Refresh to try again.';
		else say('Can’t reach your list right now. Refresh to try again.');
	}
}
/** Shows the change at once, then saves it. If that fails, goes back to what the server has. */
async function save(method, query, body) {
	render();
	say('');
	try {
		const res = await fetch(API + query, {
			method,
			...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
		});
		if (res.status === 401) {
			$('pwmsg').textContent = 'You were signed out. Enter the password, then redo that last change.';
			tasks = [];
			setOpen(false);
			render();
		} else if (!res.ok) throw new Error();
	} catch {
		await load();
		say('That change didn’t save. Check your connection and try again.');
	}
}
const put = (task) => {
	tasks = [...tasks.filter((t) => t.id !== task.id), task];
	return save('PUT', '', task);
};

/* ---------- drawing the list ---------- */
const el = (tag, props = {}, ...kids) => {
	const node = document.createElement(tag);
	for (const [k, v] of Object.entries(props)) k in node && k !== 'list' ? (node[k] = v) : node.setAttribute(k, v);
	node.append(...kids);
	return node;
};
/** The same task always gets the same colour and pattern. */
const look = (id) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 6;

function row(task, tone) {
	const late = !task.done && task.due < today();
	if (editing === task.id) {
		const name = el('input', { type: 'text', value: task.name, maxLength: 200, required: true, id: 'e-name' });
		const due = el('input', { type: 'date', value: task.due, required: true, id: 'e-due' });
		const done = el('input', { type: 'date', value: task.done || '', max: today(), id: 'e-done' });
		const form = el('form', { className: 'edit' },
			el('label', { className: 'grow' }, 'Task', name),
			el('label', {}, 'Deadline', due),
			...(task.done ? [el('label', {}, 'Done on', done)] : []),
			el('button', { type: 'submit' }, 'Save'),
			el('button', { type: 'button', className: 'plain', onclick: () => { editing = ''; render(); } }, 'Cancel'));
		form.onsubmit = (e) => {
			e.preventDefault();
			if (!name.value.trim() || !due.value) return;
			editing = '';
			put({ ...task, name: name.value.trim(), due: due.value, done: task.done ? done.value || task.done : null });
		};
		return el('li', { className: `task tone${tone}` }, form);
	}
	const tick = el('input', { type: 'checkbox', checked: Boolean(task.done), id: `t-${task.id}` });
	tick.onchange = () => {
		const done = tick.checked ? today() : null;
		put({ ...task, done });
		if (done) crew.cheer();
	};
	const when = task.done
		? [el('b', {}, task.done <= task.due ? 'On time' : `${days(gap(task.due, task.done))} late`), el('span', {}, `Done ${nice(task.done)}`)]
		: [el('b', {}, until(task.due)), el('span', {}, nice(task.due))];
	return el('li', { className: `task tone${tone}${late ? ' late' : ''}${task.done ? ' done' : ''}` },
		el('label', { className: 'tick' }, tick, el('span', { className: 'name' }, task.name)),
		el('p', { className: 'when' }, ...when),
		el('div', { className: 'tools' },
			el('button', { type: 'button', 'aria-label': `Edit ${task.name}`, id: `b-${task.id}`, onclick: () => { editing = task.id; render(); $('e-name').focus(); } }, 'Edit'),
			el('button', { type: 'button', 'aria-label': `Delete ${task.name}`, onclick: () => remove(task) }, 'Delete')));
}
function render() {
	const focus = document.activeElement?.id;
	const now = today();
	const open = tasks.filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
	const done = tasks.filter((t) => t.done).sort((a, b) => b.done.localeCompare(a.done));
	$('open').replaceChildren(...open.map((t, i) => row(t, i % 6)));
	$('donelist').replaceChildren(...done.map((t) => row(t, look(t.id))));
	$('empty').hidden = open.length > 0;
	$('empty').textContent = done.length ? 'All done. The dance floor is yours.' : 'Nothing here yet. Add your first task above.';
	$('finished').hidden = !done.length;
	$('donecount').textContent = `Done (${done.length})`;

	/* an overdue open task already missed its deadline, so it counts against the rate */
	const hit = done.filter((t) => t.done <= t.due).length;
	const settled = done.length + open.filter((t) => t.due < now).length;
	$('s-time').textContent = settled ? `On time ${Math.round((hit / settled) * 100)}%` : 'On time –';
	$('s-open').textContent = `To do ${open.length}`;
	$('s-done').textContent = `Done ${done.length}`;
	if (focus && document.activeElement?.id !== focus) $(focus)?.focus({ preventScroll: true });
}

/* ---------- actions ---------- */
function remove(task) {
	tasks = tasks.filter((t) => t.id !== task.id);
	removed = task;
	$('undotext').textContent = `Deleted “${task.name}”`;
	$('undo').hidden = false;
	clearTimeout(undoTimer);
	undoTimer = setTimeout(() => { $('undo').hidden = true; }, 9000);
	save('DELETE', `?id=${encodeURIComponent(task.id)}`);
}
$('undobtn').onclick = () => {
	$('undo').hidden = true;
	if (removed) put(removed);
	removed = null;
};
$('add').onsubmit = (e) => {
	e.preventDefault();
	const name = $('a-name').value.trim();
	const due = $('a-due').value;
	if (!name || !due) return;
	$('a-name').value = '';
	$('a-name').focus();
	put({ id: crypto.randomUUID(), name, due, done: null });
};
$('unlock').onsubmit = async (e) => {
	e.preventDefault();
	const field = $('pw');
	if (!field.value) return;
	$('pwmsg').textContent = '';
	const res = await fetch(`${API}/session`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ password: field.value }),
	}).catch(() => null);
	field.value = '';
	if (res?.ok) {
		await load();
		crew.cheer();
		return;
	}
	$('pwmsg').textContent = !res ? 'No connection' : res.status === 401 ? 'Wrong password' : res.status === 429 ? 'Too many tries. Wait a minute.' : 'Something went wrong. Try again.';
};
$('lock').onclick = async () => {
	await fetch(`${API}/session`, { method: 'DELETE' }).catch(() => null);
	load();
};
$('pause').onclick = () => {
	const paused = root.classList.toggle('paused');
	crew.pause(paused);
	$('pause').textContent = paused ? 'Play' : 'Pause';
};
document.addEventListener('visibilitychange', () => {
	if (!document.hidden && !editing && !root.classList.contains('locked')) load();
});
load();
