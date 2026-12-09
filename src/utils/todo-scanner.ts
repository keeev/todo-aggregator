import { App, TFile } from 'obsidian';
import { STATUS_CHAR, TodoItem, TodoStatus, statusFromChar } from '../types';

const TODO_TEXT_PATTERN = /^\s*[-*+]\s*\[.\]\s*(.*)$/;
const TODO_CHECKBOX_PATTERN = /^(\s*[-*+]\s*\[)(.)(\])/;
const TODO_PREFIX_PATTERN = /^(\s*[-*+]\s*\[.\]\s*)(.*)$/;
/** Tasks-plugin-style trailing due date marker, e.g. " 📅 2025-12-01" */
const DUE_DATE_SUFFIX_PATTERN = /\s*📅\s*(\d{4}-\d{2}-\d{2})\s*$/;

export function isPathExcluded(path: string, excludedFolders: string[]): boolean {
	return excludedFolders.some(
		(folder) => path === folder || path.startsWith(`${folder}/`),
	);
}

function extractTodoText(lineText: string): string {
	const match = lineText.match(TODO_TEXT_PATTERN);
	return match?.[1] ?? lineText.trim();
}

function splitDueDate(text: string): { text: string; dueDate?: string } {
	const match = text.match(DUE_DATE_SUFFIX_PATTERN);
	if (!match) return { text };
	return { text: text.slice(0, match.index).trimEnd(), dueDate: match[1] };
}

export async function scanFileForTodos(app: App, file: TFile): Promise<TodoItem[]> {
	const listItems = app.metadataCache.getFileCache(file)?.listItems;
	if (!listItems || listItems.length === 0) return [];

	const taskItems = listItems.filter((item) => item.task !== undefined);
	if (taskItems.length === 0) return [];

	const lines = (await app.vault.cachedRead(file)).split('\n');

	return taskItems.map((item) => {
		const lineNo = item.position.start.line;
		const lineText = lines[lineNo] ?? '';
		const { text, dueDate } = splitDueDate(extractTodoText(lineText));
		return {
			file,
			line: lineNo,
			status: statusFromChar(item.task as string),
			text,
			dueDate,
		};
	});
}

export async function scanVaultForTodos(
	app: App,
	excludedFolders: string[],
): Promise<TodoItem[]> {
	const files = app.vault
		.getMarkdownFiles()
		.filter((file) => !isPathExcluded(file.path, excludedFolders));
	const results = await Promise.all(files.map((file) => scanFileForTodos(app, file)));
	return results.flat();
}

export async function setTodoStatusInFile(
	app: App,
	file: TFile,
	line: number,
	status: TodoStatus,
): Promise<void> {
	const statusChar = STATUS_CHAR[status];
	await app.vault.process(file, (data) => {
		const lines = data.split('\n');
		const target = lines[line];
		if (target === undefined) return data;
		lines[line] = target.replace(
			TODO_CHECKBOX_PATTERN,
			(_whole, pre: string, _status: string, post: string) => `${pre}${statusChar}${post}`,
		);
		return lines.join('\n');
	});
}

export async function setTodoTextInFile(
	app: App,
	file: TFile,
	line: number,
	newText: string,
): Promise<void> {
	await app.vault.process(file, (data) => {
		const lines = data.split('\n');
		const target = lines[line];
		if (target === undefined) return data;
		lines[line] = target.replace(TODO_PREFIX_PATTERN, (_whole, prefix: string, oldText: string) => {
			const dateMatch = oldText.match(DUE_DATE_SUFFIX_PATTERN);
			const suffix = dateMatch ? ` 📅 ${dateMatch[1]}` : '';
			return `${prefix}${newText}${suffix}`;
		});
		return lines.join('\n');
	});
}

export async function setTodoDueDateInFile(
	app: App,
	file: TFile,
	line: number,
	date: string | null,
): Promise<void> {
	await app.vault.process(file, (data) => {
		const lines = data.split('\n');
		const target = lines[line];
		if (target === undefined) return data;
		lines[line] = target.replace(TODO_PREFIX_PATTERN, (_whole, prefix: string, oldText: string) => {
			const withoutDate = oldText.replace(DUE_DATE_SUFFIX_PATTERN, '').trimEnd();
			const newText = date ? `${withoutDate} 📅 ${date}` : withoutDate;
			return `${prefix}${newText}`;
		});
		return lines.join('\n');
	});
}
