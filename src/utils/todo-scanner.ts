import { App, TFile } from 'obsidian';
import { STATUS_CHAR, TodoItem, TodoStatus, statusFromChar } from '../types';

const TODO_TEXT_PATTERN = /^\s*[-*+]\s*\[.\]\s*(.*)$/;
const TODO_CHECKBOX_PATTERN = /^(\s*[-*+]\s*\[)(.)(\])/;
const TODO_PREFIX_PATTERN = /^(\s*[-*+]\s*\[.\]\s*)(.*)$/;

export function isPathExcluded(path: string, excludedFolders: string[]): boolean {
	return excludedFolders.some(
		(folder) => path === folder || path.startsWith(`${folder}/`),
	);
}

function extractTodoText(lineText: string): string {
	const match = lineText.match(TODO_TEXT_PATTERN);
	return match?.[1] ?? lineText.trim();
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
		return {
			file,
			line: lineNo,
			status: statusFromChar(item.task as string),
			text: extractTodoText(lineText),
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
		lines[line] = target.replace(
			TODO_PREFIX_PATTERN,
			(_whole, prefix: string) => `${prefix}${newText}`,
		);
		return lines.join('\n');
	});
}
