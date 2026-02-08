import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TemplatePolyglotValidator } from './main.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const answersDir = path.join(__dirname, 'ans');

const validator = new TemplatePolyglotValidator();

const formatHeading = (title) => `${'='.repeat(10)} ${title} ${'='.repeat(10)}`;

const summarizeResult = (name, result) => {
    const status = result.allPassed ? 'PASS' : 'FAIL';
    console.log(`${name}: ${status}`);
    if (result.allPassed) {
        return;
    }

    console.log(formatHeading('Parsed Outputs'));
    for (const [engine, output] of Object.entries(result.parsedResults)) {
        console.log(`${engine}: ${output}`);
    }

    console.log(formatHeading('Checks'));
    for (const [engine, ok] of Object.entries(result.passed)) {
        console.log(`${engine}: ${ok ? '✅' : '❌'}`);
    }

    console.log(formatHeading('Expected'));
    for (const [engine, expected] of Object.entries(result.expectedResults)) {
        console.log(`${engine}: ${expected}`);
    }

    console.log('\n');
};

async function main() {
    const entries = await readdir(answersDir, { withFileTypes: true });
    let anyFailed = false;

    for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith('.html')) {
            continue;
        }

        const match = entry.name.match(/ans(\d+)_/);
        if (!match) {
            continue;
        }

        const questionNumber = Number(match[1]);
        const filePath = path.join(answersDir, entry.name);
        const code = await readFile(filePath, 'utf8');
        const result = validator.validate(questionNumber, code);
        summarizeResult(entry.name, result);
        anyFailed ||= !result.allPassed;
    }

    if (anyFailed) {
        process.exitCode = 1;
    }
}

main().catch(error => {
    console.error('Validation script failed:', error);
    process.exitCode = 1;
});
