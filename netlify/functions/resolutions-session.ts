import { resolutionsGate } from '../lib/gate';

export default (req: Request): Promise<Response> => resolutionsGate.session(req);

// Slows down password guessing: a few tries a minute per visitor.
export const config = {
	path: '/api/resolutions/session',
	rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
