import { debounce, Debouncer, Plugin } from 'obsidian';
import { COMMAND_OPEN_TODO_VIEW, RIBBON_ICON_ID, VIEW_TYPE_TODO } from './constants';
import {
	DEFAULT_SETTINGS,
	TodoAggregatorSettings,
	TodoAggregatorSettingTab,
} from './settings';
import { TodoAggregatorView } from './ui/TodoView';

export default class TodoAggregatorPlugin extends Plugin {
	settings!: TodoAggregatorSettings;
	private debouncedRefresh!: Debouncer<[], void>;

	async onload() {
		await this.loadSettings();

		this.registerView(VIEW_TYPE_TODO, (leaf) => new TodoAggregatorView(leaf, this));

		this.addRibbonIcon(RIBBON_ICON_ID, 'Open todo list', () => void this.activateView());

		this.addCommand({
			id: COMMAND_OPEN_TODO_VIEW,
			name: 'Open todo list',
			callback: () => void this.activateView(),
		});

		this.addSettingTab(new TodoAggregatorSettingTab(this.app, this));

		this.debouncedRefresh = debounce(() => this.refreshTodoView(), 1000, true);
		this.registerEvent(this.app.vault.on('modify', this.debouncedRefresh));
		this.registerEvent(this.app.vault.on('create', this.debouncedRefresh));
		this.registerEvent(this.app.vault.on('delete', this.debouncedRefresh));
		this.registerEvent(this.app.vault.on('rename', this.debouncedRefresh));
	}

	onunload() {}

	async loadSettings() {
		this.settings = Object.assign(
			{},
			DEFAULT_SETTINGS,
			(await this.loadData()) as Partial<TodoAggregatorSettings>,
		);
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	refreshTodoView(): void {
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_TODO)) {
			if (leaf.view instanceof TodoAggregatorView) {
				void leaf.view.refresh();
			}
		}
	}

	/** Re-render open views from already-scanned todos (no vault rescan). */
	rerenderTodoViews(): void {
		for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE_TODO)) {
			if (leaf.view instanceof TodoAggregatorView) {
				leaf.view.render();
			}
		}
	}

	private async activateView(): Promise<void> {
		const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE_TODO)[0];
		if (existing) {
			await this.app.workspace.revealLeaf(existing);
			return;
		}

		const leaf = this.app.workspace.getRightLeaf(false);
		if (!leaf) return;

		await leaf.setViewState({ type: VIEW_TYPE_TODO, active: true });
		await this.app.workspace.revealLeaf(leaf);
	}
}
