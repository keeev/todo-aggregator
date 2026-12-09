import { TFile } from 'obsidian';

export type TodoStatus = 'open' | 'done' | 'dismissed' | 'deferred';

export const STATUS_CHAR: Record<TodoStatus, string> = {
	open: ' ',
	done: 'x',
	dismissed: '-',
	deferred: '>',
};

export function statusFromChar(statusChar: string): TodoStatus {
	switch (statusChar) {
		case ' ':
			return 'open';
		case '-':
			return 'dismissed';
		case '>':
			return 'deferred';
		default:
			return 'done';
	}
}

export interface TodoItem {
	file: TFile;
	/** 0-indexed line number within the file */
	line: number;
	status: TodoStatus;
	text: string;
	/** ISO date (YYYY-MM-DD), parsed from a trailing Tasks-plugin-style 📅 marker */
	dueDate?: string;
}
