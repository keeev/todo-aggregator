import { TFile } from 'obsidian';

export interface TodoItem {
	file: TFile;
	/** 0-indexed line number within the file */
	line: number;
	/** Status character inside the checkbox, e.g. ' ' for open, 'x' for done */
	statusChar: string;
	checked: boolean;
	text: string;
}
