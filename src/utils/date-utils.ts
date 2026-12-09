export type DueDateState = 'overdue' | 'today' | 'future';

export function todayISO(): string {
	const now = new Date();
	const year = now.getFullYear();
	const month = String(now.getMonth() + 1).padStart(2, '0');
	const day = String(now.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

export function compareDueDate(dateIso: string, todayIso: string): DueDateState {
	if (dateIso < todayIso) return 'overdue';
	if (dateIso === todayIso) return 'today';
	return 'future';
}
