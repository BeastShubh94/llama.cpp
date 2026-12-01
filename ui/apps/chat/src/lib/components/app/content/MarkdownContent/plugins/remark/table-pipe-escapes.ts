import type { Root as MdastRoot } from 'mdast';

const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;

interface ProtectedMarkdown {
	markdown: string;
	placeholder: string;
}

interface ActiveFence {
	char: string;
	length: number;
}

function isClosingFence(line: string, fence: ActiveFence): boolean {
	const match = FENCE.exec(line);

	return Boolean(
		match && match[1][0] === fence.char && match[1].length >= fence.length && match[2].trim() === ''
	);
}

function isDelimiterRow(line: string): boolean {
	const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|');

	return cells.length > 1 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

/** Protects escaped pipes in table rows before Markdown parsing. */
export function protectTablePipes(markdown: string): ProtectedMarkdown {
	let placeholder = '\uE000';

	while (markdown.includes(placeholder)) {
		placeholder += '\uE000';
	}

	if (!markdown.includes('\\\\|')) {
		return { markdown, placeholder: '' };
	}

	const lines = markdown.split('\n');
	const tableRows = new Set<number>();

	// Identify table rows while ignoring fenced code blocks.
	let activeFence: ActiveFence | null = null;

	for (let i = 0; i < lines.length; i++) {
		const fenceMatch = FENCE.exec(lines[i]);

		if (activeFence) {
			if (isClosingFence(lines[i], activeFence)) {
				activeFence = null;
			}

			continue;
		}

		if (fenceMatch) {
			activeFence = {
				char: fenceMatch[1][0],
				length: fenceMatch[1].length
			};

			continue;
		}

		if (i === 0 || !isDelimiterRow(lines[i])) {
			continue;
		}

		const header = lines[i - 1];

		if (!header.trim() || !header.includes('|')) {
			continue;
		}

		tableRows.add(i - 1);
		tableRows.add(i);

		for (let j = i + 1; j < lines.length; j++) {
			if (!lines[j].trim() || !lines[j].includes('|') || FENCE.test(lines[j])) {
				break;
			}

			tableRows.add(j);
		}
	}

	// Protect the pipes only in the identified table rows.
	activeFence = null;

	const protectedMarkdown = lines
		.map((line, index) => {
			const fenceMatch = FENCE.exec(line);

			if (activeFence) {
				if (isClosingFence(line, activeFence)) {
					activeFence = null;
				}

				return line;
			}

			if (fenceMatch) {
				activeFence = {
					char: fenceMatch[1][0],
					length: fenceMatch[1].length
				};

				return line;
			}

			if (!tableRows.has(index)) {
				return line;
			}

			return line.replace(/\\{2,}\|/g, (run) => {
				const backslashes = run.length - 1;

				return backslashes % 2 === 0 ? '\\'.repeat(backslashes - 1) + placeholder : run;
			});
		})
		.join('\n');

	return { markdown: protectedMarkdown, placeholder };
}

/** Restores protected pipes in the parsed Markdown tree. */
export function restoreTablePipes(tree: MdastRoot, placeholder: string): void {
	if (!placeholder) return;

	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	function restore(node: any): void {
		if (typeof node.value === 'string' && node.value.includes(placeholder)) {
			node.value = node.value.split(placeholder).join('|');
		}

		if (Array.isArray(node.children)) {
			node.children.forEach(restore);
		}
	}

	restore(tree);
}
