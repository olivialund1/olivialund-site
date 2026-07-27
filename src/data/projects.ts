export interface ProjectEntry {
	slug: string;
	title: string;
	date: string; // ISO date string
	href: string;
}

// Published pieces only — see redesign-spec.md §4.
export const projects: ProjectEntry[] = [
	{
		slug: 'colors-are-vague',
		title: 'Colors are vague',
		date: '2026-07-06',
		href: '/projects/colors-are-vague',
	},
];
