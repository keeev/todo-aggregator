import { App, PluginSettingTab, Setting } from 'obsidian';
import TodoAggregatorPlugin from './main';

export interface TodoAggregatorSettings {
	showCompleted: boolean;
	showTriaged: boolean;
	excludedFolders: string[];
}

export const DEFAULT_SETTINGS: TodoAggregatorSettings = {
	showCompleted: true,
	showTriaged: false,
	excludedFolders: [],
};

export class TodoAggregatorSettingTab extends PluginSettingTab {
	plugin: TodoAggregatorPlugin;

	constructor(app: App, plugin: TodoAggregatorPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;

		containerEl.empty();

		new Setting(containerEl)
			.setName('Show completed todos')
			.setDesc('Include checked-off items in the aggregated list.')
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.showCompleted).onChange(async (value) => {
					this.plugin.settings.showCompleted = value;
					await this.plugin.saveSettings();
					this.plugin.refreshTodoView();
				}),
			);

		new Setting(containerEl)
			.setName('Show triaged items')
			.setDesc('Include items marked "not actionable" or "deferred" in the aggregated list.')
			.addToggle((toggle) =>
				toggle.setValue(this.plugin.settings.showTriaged).onChange(async (value) => {
					this.plugin.settings.showTriaged = value;
					await this.plugin.saveSettings();
					this.plugin.refreshTodoView();
				}),
			);

		new Setting(containerEl)
			.setName('Excluded folders')
			.setDesc(
				'One folder path per line. Todos in these folders (and their subfolders) are skipped when scanning.',
			)
			.addTextArea((text) =>
				text
					.setPlaceholder('Templates\narchive/old')
					.setValue(this.plugin.settings.excludedFolders.join('\n'))
					.onChange(async (value) => {
						this.plugin.settings.excludedFolders = value
							.split('\n')
							.map((line) => line.trim())
							.filter((line) => line.length > 0);
						await this.plugin.saveSettings();
						this.plugin.refreshTodoView();
					}),
			);
	}
}
