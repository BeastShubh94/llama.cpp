import { protectTablePipes } from '../../src/lib/components/app/content/MarkdownContent/plugins/remark/table-pipe-escapes';
import MarkdownContent from '#lib/components/app/content/MarkdownContent/MarkdownContent.svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

const slash = '\\';

describe('MarkdownContent tables', () => {
	it('keeps a single escaped pipe inside its table cell', async () => {
		const markdown = ['| Column 1 | Column 2 |', '| --- | --- |', '| Example | `\\|` |'].join('\n');
		const screen = render(MarkdownContent, { content: markdown });

		await vi.waitFor(() => {
			expect(screen.container.querySelector('table')).not.toBeNull();
		});

		const cells = screen.container.querySelectorAll('table tbody tr td');

		expect(cells).toHaveLength(2);
		expect(cells[1].textContent).toBe('|');
	});

	it('keeps two backslashes and a pipe inside inline code', async () => {
		const markdown = ['| Column 1 | Column 2 |', '| --- | --- |', '| Example | `\\\\|` |'].join(
			'\n'
		);
		const screen = render(MarkdownContent, { content: markdown });

		await vi.waitFor(() => {
			expect(screen.container.querySelector('table')).not.toBeNull();
		});

		const cells = screen.container.querySelectorAll('table tbody tr td');

		expect(cells).toHaveLength(2);
		expect(cells[1].querySelector('code')?.textContent).toBe('\\|');
	});

	it('matches the original three-column GitHub issue example', async () => {
		const markdown = [
			'||primary column|overflow column|',
			'|---|---|---|',
			'|What it should look like|`\\\\|`||',
			'|What does work|\\\\\\|| |'
		].join('\n');
		const screen = render(MarkdownContent, { content: markdown });

		await vi.waitFor(() => {
			expect(screen.container.querySelector('table')).not.toBeNull();
		});

		const rows = screen.container.querySelectorAll('table tbody tr');

		expect(rows).toHaveLength(2);
		expect(rows[0].querySelectorAll('td')).toHaveLength(3);
		expect(rows[0].querySelectorAll('td')[1].querySelector('code')?.textContent).toBe('\\|');
	});

	it('does not modify escaped pipes inside backtick-fenced code blocks', () => {
		const markdown = ['```text', '| Example | `\\\\|` |', '```'].join('\n');

		expect(protectTablePipes(markdown).markdown).toBe(markdown);
	});

	it('does not close a longer fenced code block with a shorter fence', () => {
		const markdown = [
			'````text',
			'| Example | `\\\\|` |',
			'```',
			'| Another example | `\\\\|` |',
			'````'
		].join('\n');

		expect(protectTablePipes(markdown).markdown).toBe(markdown);
	});

	it('handles table rows without leading pipes', () => {
		const markdown = ['Column 1 | Column 2', '--- | ---', 'Example | `\\\\|`'].join('\n');

		expect(protectTablePipes(markdown).markdown).not.toBe(markdown);
	});

	it('does not modify escaped pipes inside tilde-fenced code blocks', () => {
		const markdown = ['~~~text', '| Example | `\\\\|` |', '~~~'].join('\n');

		expect(protectTablePipes(markdown).markdown).toBe(markdown);
	});

	it('does not modify escaped pipes in ordinary text', () => {
		const markdown = `Ordinary text ${slash}${slash}| outside a table`;

		expect(protectTablePipes(markdown).markdown).toBe(markdown);
	});

	it('does not modify a single backslash before a pipe in a table', () => {
		const markdown = ['| A | B |', '| --- | --- |', `| Example | ${slash}| |`].join('\n');

		expect(protectTablePipes(markdown).markdown).toBe(markdown);
	});

	it('does not modify three backslashes before a pipe in a table', () => {
		const markdown = ['| A | B |', '| --- | --- |', `| Example | ${slash.repeat(3)}| |`].join('\n');

		expect(protectTablePipes(markdown).markdown).toBe(markdown);
	});

	it('protects a pipe preceded by four backslashes in a table', () => {
		const markdown = ['| A | B |', '| --- | --- |', `| Example | ${slash.repeat(4)}| |`].join('\n');
		const result = protectTablePipes(markdown);

		expect(result.markdown).not.toBe(markdown);
		expect(result.markdown).toContain(result.placeholder);
	});

	it('handles tables with leading and trailing pipes', () => {
		const markdown = ['| A | B |', '| --- | --- |', '| Example | \\\\| |'].join('\n');
		const result = protectTablePipes(markdown);

		expect(result.markdown).toContain(result.placeholder);
	});

	it('handles aligned table columns', () => {
		const markdown = [
			'| Left | Center | Right |',
			'| :--- | :---: | ---: |',
			'| Example | \\\\| | Value |'
		].join('\n');
		const result = protectTablePipes(markdown);

		expect(result.markdown).toContain(result.placeholder);
	});

	it('handles empty table cells', () => {
		const markdown = ['| A | B | C |', '| --- | --- | --- |', '| | \\\\| | |'].join('\n');
		const result = protectTablePipes(markdown);

		expect(result.markdown).toContain(result.placeholder);
	});

	it('protects multiple escaped pipes in one table row', () => {
		const markdown = ['| A | B | C |', '| --- | --- | --- |', '| \\\\| | \\\\| | Value |'].join(
			'\n'
		);
		const result = protectTablePipes(markdown);

		expect(result.markdown.split(result.placeholder)).toHaveLength(3);
	});

	it('avoids a placeholder collision with existing input text', () => {
		const originalPlaceholder = '\uE000';
		const markdown = ['| A | B |', '| --- | --- |', `| ${originalPlaceholder} | \\\\| |`].join(
			'\n'
		);
		const result = protectTablePipes(markdown);

		expect(result.placeholder).not.toBe(originalPlaceholder);
		expect(result.markdown).toContain(originalPlaceholder);
		expect(result.markdown).toContain(result.placeholder);
	});

	it('does not close a longer tilde fence with a shorter fence', () => {
		const markdown = [
			'~~~~text',
			'| Example | `\\\\|` |',
			'~~~',
			'| Another example | `\\\\|` |',
			'~~~~'
		].join('\n');

		expect(protectTablePipes(markdown).markdown).toBe(markdown);
	});

	it('handles multiple tables in one document', () => {
		const markdown = [
			'| A | B |',
			'| --- | --- |',
			'| First | \\\\| |',
			'',
			'| C | D |',
			'| --- | --- |',
			'| Second | \\\\| |'
		].join('\n');
		const result = protectTablePipes(markdown);

		expect(result.markdown.split(result.placeholder)).toHaveLength(3);
	});

	// Regression test 19
	it('does not detect a table inside a fenced code block', () => {
		const markdown = ['```text', '| A | B |', '| --- | --- |', '| Example | \\\\| |', '```'].join(
			'\n'
		);

		expect(protectTablePipes(markdown).markdown).toBe(markdown);
	});

	// Regression test 20
	it('does not treat a fence with trailing text as a closing fence', () => {
		const markdown = [
			'```text',
			'```javascript',
			'| A | B |',
			'| --- | --- |',
			'| Example | \\\\| |',
			'```'
		].join('\n');

		expect(protectTablePipes(markdown).markdown).toBe(markdown);
	});
});
