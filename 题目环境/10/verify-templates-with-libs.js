import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ejs from 'ejs';
import nunjucks from 'nunjucks';
import pug from 'pug';

import { TemplatePolyglotValidator } from './main.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const answersDir = path.join(__dirname, 'ans');

const validator = new TemplatePolyglotValidator();
const nunEnv = new nunjucks.Environment(null, {
    autoescape: false,
    throwOnUndefined: false
});

const enginesWithRuntime = {
    html: 'native browser rendering',
    ejs: 'ejs',
    jinja2: 'nunjucks',
    pug: 'pug'
};

function normalizeOutput(output) {
    return validator.extractVisibleText(String(output ?? ''));
}

function summarize(engine, expected, actual, error) {
    return {
        engine,
        expected,
        actual,
        error,
        pass: !error && actual.includes(expected)
    };
}

async function renderWithEngine(engine, content, question, fileName) {
    const expected = question.expected[engine];

    try {
        switch (engine) {
            case 'html': {
                const actual = normalizeOutput(validator.parseAsHTML(content));
                return summarize(engine, expected, actual);
            }
            case 'ejs': {
                const ctx = question.context?.ejs ?? {};
                const rendered = ejs.render(content, ctx, {
                    async: false
                });
                const actual = normalizeOutput(rendered);
                return summarize(engine, expected, actual);
            }
            case 'jinja2': {
                const ctx = question.context?.jinja2 ?? {};
                const rendered = nunEnv.renderString(content, ctx);
                const actual = normalizeOutput(rendered);
                return summarize(engine, expected, actual);
            }
            case 'pug': {
                const ctx = question.context?.pug ?? {};
                const rendered = pug.render(content, {
                    filename: path.join(answersDir, fileName),
                    doctype: 'html',
                    ...ctx
                });
                const actual = normalizeOutput(rendered);
                return summarize(engine, expected, actual);
            }
            case 'thymeleaf': {
                const actual = normalizeOutput(
                    validator.parseAsThymeleaf(content, question.context?.thymeleaf ?? {})
                );
                return {
                    engine,
                    expected,
                    actual,
                    error: 'Thymeleaf has no JavaScript runtime; used custom simulator',
                    pass: actual.includes(expected)
                };
            }
            default:
                return {
                    engine,
                    expected,
                    actual: '',
                    error: 'Engine not handled',
                    pass: false
                };
        }
    } catch (error) {
        return {
            engine,
            expected,
            actual: '',
            error: error instanceof Error ? error.message : String(error),
            pass: false
        };
    }
}

async function main() {
    const files = await readdir(answersDir);
    const report = [];

    for (const fileName of files) {
        if (!fileName.endsWith('.html')) {
            continue;
        }
        const match = fileName.match(/ans(\d+)_/);
        if (!match) {
            continue;
        }
        const questionNumber = Number(match[1]);
        const question = validator.answers[questionNumber];
        if (!question) {
            continue;
        }

        const content = await readFile(path.join(answersDir, fileName), 'utf8');
        const perEngine = [];

        for (const engine of Object.keys(question.expected)) {
            const result = await renderWithEngine(engine, content, question, fileName);
            perEngine.push(result);
        }

        report.push({ fileName, questionNumber, perEngine });
    }

    for (const { fileName, questionNumber, perEngine } of report.sort((a, b) => a.questionNumber - b.questionNumber || a.fileName.localeCompare(b.fileName))) {
        console.log(`\n=== ${fileName} (Q${questionNumber}) ===`);
        for (const item of perEngine) {
            const runtime = enginesWithRuntime[item.engine] ?? 'simulated';
            const status = item.pass ? 'PASS' : 'FAIL';
            console.log(`\n[${item.engine.toUpperCase()} | ${runtime}] => ${status}`);
            console.log(`  Expected: ${item.expected}`);
            console.log(`  Actual:   ${item.actual}`);
            if (item.error) {
                console.log(`  Note:     ${item.error}`);
            }
        }
    }
}

main().catch(error => {
    console.error('Verification script failed:', error);
    process.exitCode = 1;
});
