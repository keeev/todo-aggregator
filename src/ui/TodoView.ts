import { ItemView, setIcon, setTooltip, TFile, WorkspaceLeaf } from 'obsidian';
import { VIEW_TYPE_TODO } from '../constants';
import { TodoItem, TodoStatus } from '../types';
import { scanVaultForTodos, setTodoStatusInFile } from '../utils/todo-scanner';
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

		const { showCompleted, showTriaged } = this.plugin.settings;
		const visible = this.todos.filter((item) => {
			if (item.status === 'done') return showCompleted;
			if (item.status === 'dismissed' || item.status === 'deferred') return showTriaged;
			return true;
		});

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
		const row = container.createDiv({ cls: `todo-aggregator-item is-${item.status}` });

		const checkbox = row.createEl('input', { type: 'checkbox' });
		checkbox.checked = item.status === 'done';
		checkbox.addEventListener('click', (evt) => {
			evt.stopPropagation();
			const newStatus: TodoStatus = checkbox.checked ? 'done' : 'open';
			void this.handleCheckboxToggle(item, checkbox, newStatus);
		});

		const label = row.createSpan({ text: item.text, cls: 'todo-aggregator-text' });
		label.addEventListener('click', () => void this.openTodoSource(item));

		const actions = row.createDiv({ cls: 'todo-aggregator-actions' });
		if (item.status === 'dismissed' || item.status === 'deferred') {
			this.createActionButton(actions, 'undo-2', 'Restore to open', item, 'open');
		} else {
			this.createActionButton(actions, 'ban', 'Not actionable', item, 'dismissed');
			this.createActionButton(actions, 'clock-4', 'Defer', item, 'deferred');
		}
	}

	private createActionButton(
		container: HTMLElement,
		icon: string,
		tooltip: string,
		item: TodoItem,
		targetStatus: TodoStatus,
	): void {
		const button = container.createEl('button', { cls: 'clickable-icon todo-aggregator-action' });
		setIcon(button, icon);
		setTooltip(button, tooltip);
		button.addEventListener('click', (evt) => {
			evt.stopPropagation();
			void this.applyStatus(item, targetStatus);
		});
	}

	private async handleCheckboxToggle(
		item: TodoItem,
		checkbox: HTMLInputElement,
		newStatus: TodoStatus,
	): Promise<void> {
		const previousStatus = item.status;
		item.status = newStatus;
		try {
			await setTodoStatusInFile(this.app, item.file, item.line, newStatus);
		} catch (e) {
			checkbox.checked = previousStatus === 'done';
			item.status = previousStatus;
			console.error('Todo Aggregator: failed to write checkbox change', e);
		}
	}

	private async applyStatus(item: TodoItem, newStatus: TodoStatus): Promise<void> {
		try {
			await setTodoStatusInFile(this.app, item.file, item.line, newStatus);
			item.status = newStatus;
			this.render();
		} catch (e) {
			console.error('Todo Aggregator: failed to update status', e);
		}
	}

	private async openTodoSource(item: TodoItem): Promise<void> {
		const leaf = this.app.workspace.getLeaf(false);
		await leaf.openFile(item.file, { eState: { line: item.line } });
	}
}
