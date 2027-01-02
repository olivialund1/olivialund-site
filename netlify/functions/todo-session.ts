import { todoGate } from '../lib/gate';

export default (req: Request): Promise<Response> => todoGate.session(req);

// Slows down password guessing: a few tries a minute per visitor.
export const config = {
	path: '/api/todo/session',
	rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
