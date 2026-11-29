import { ItemView, TFile, WorkspaceLeaf } from 'obsidian';
import { VIEW_TYPE_TODO } from '../constants';
import { TodoItem } from '../types';
import { scanVaultForTodos, toggleTodoInFile } from '../utils/todo-scanner';
import type TodoAggregatorPlugin from '../main';

function groupByFile(items: TodoItem[]): Map<TFile, TodoItem[]> {
	const map = new Map<TFile, TodoItem[]>();
	for (const item of items) {
		const list = map.get(item.file) ?? [];
		list.push(item);
		map.set(item.file, list);
	}
	return new Map([...map.entries()].sort((a, b) => a[0].path.localeCompare(b[0].path)));
}

export class TodoAggregatorView extends ItemView {
	private plugin: TodoAggregatorPlugin;
	private todos: TodoItem[] = [];

	constructor(leaf: WorkspaceLeaf, plugin: TodoAggregatorPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return VIEW_TYPE_TODO;
	}

	getDisplayText(): string {
		return 'Todo aggregator';
	}

	getIcon(): string {
		return 'list-checks';
	}

	async onOpen(): Promise<void> {
		this.addAction('refresh-cw', 'Refresh todo list', () => this.refresh());
		await this.refresh();
	}

	async refresh(): Promise<void> {
		this.todos = await scanVaultForTodos(this.app, this.plugin.settings.excludedFolders);
		this.render();
	}

	private render(): void {
		const container = this.contentEl;
		container.empty();
		container.addClass('todo-aggregator-view');

		const visible = this.plugin.settings.showCompleted
			? this.todos
			: this.todos.filter((item) => !item.checked);

		if (visible.length === 0) {
			container.createEl('p', { text: 'No todos found.', cls: 'todo-aggregator-empty' });
			return;
		}

		for (const [file, items] of groupByFile(visible)) {
			const section = container.createEl('details', { cls: 'todo-aggregator-file' });
			section.setAttr('open', '');
			section.createEl('summary', { text: file.path });
			const list = section.createDiv({ cls: 'todo-aggregator-items' });

			for (const item of items) {
				this.renderItem(list, item);
			}
		}
	}

	private renderItem(container: HTMLElement, item: TodoItem): void {
		const row = container.createDiv({ cls: 'todo-aggregator-item' });

		const checkbox = row.createEl('input', { type: 'checkbox' });
		checkbox.checked = item.checked;
		checkbox.addEventListener('click', (evt) => {
			evt.stopPropagation();
			const newChecked = checkbox.checked;
			void this.handleToggle(item, checkbox, newChecked);
		});

		const label = row.createSpan({ text: item.text, cls: 'todo-aggregator-text' });
		label.addEventListener('click', () => void this.openTodoSource(item));
	}

	private async handleToggle(
		item: TodoItem,
		checkbox: HTMLInputElement,
		newChecked: boolean,
	): Promise<void> {
		item.checked = newChecked;
		item.statusChar = newChecked ? 'x' : ' ';
		try {
			await toggleTodoInFile(this.app, item.file, item.line, newChecked);
		} catch (e) {
			checkbox.checked = !newChecked;
			item.checked = !newChecked;
			item.statusChar = item.checked ? 'x' : ' ';
			console.error('Todo Aggregator: failed to write checkbox change', e);
		}
	}

	private async openTodoSource(item: TodoItem): Promise<void> {
		const leaf = this.app.workspace.getLeaf(false);
		await leaf.openFile(item.file, { eState: { line: item.line } });
	}
}
