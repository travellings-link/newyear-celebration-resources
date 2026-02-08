import fs from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import Fastify from 'fastify';
import FastifyStatic from '@fastify/static';
import { fileURLToPath } from 'node:url';

/**
 * 模板语言 Polyglot 验证器
 */

class TemplatePolyglotValidator {
    constructor() {
        // 定义标准答案
        this.answers = {
            1: {
                flag: "cpu+",
                expected: {
                    html: 'Static HTML',
                    thymeleaf: 'Thymeleaf Rendered'
                }
            },
            2: {
                flag: "5qrg+",
                expected: {
                    html: 'Direct HTML',
                    ejs: 'EJS: Hello EJS',
                    thymeleaf: 'Thymeleaf: Hello Thymeleaf'
                },
                context: {
                    ejs: { message: 'Hello EJS' },
                    thymeleaf: { message: 'Hello Thymeleaf' }
                }
            },
            3: {
                flag: "AfK+",
                expected: {
                    html: 'Exam, Don\'t cheat!',
                    jinja2: 'Jinja2: From Jinja2',
                    ejs: 'EJS: From EJS',
                    thymeleaf: 'Thymeleaf: From Thymeleaf'
                },
                context: {
                    jinja2: { data: 'From Jinja2' },
                    ejs: { data: 'From EJS' },
                    thymeleaf: { data: 'From Thymeleaf' }
                }
            },
            4: {
                flag: "2A+",
                expected: {
                    html: '+1cAmHF8',
                    pug: 'Pug: From Pug',
                    jinja2: 'Jinja2: From Jinja2',
                    ejs: 'EJS: From EJS',
                    thymeleaf: 'Thymeleaf: From Thymeleaf'
                },
                context: {
                    pug: { value: 'From Pug' },
                    jinja2: { value: 'From Jinja2' },
                    ejs: { value: 'From EJS' },
                    thymeleaf: { value: 'From Thymeleaf' }
                }
            }
        };
    }

    /**
     * 从文件读取 HTML 并验证
     * @param {number} questionNumber
     * @param {string} filePath
     */
    checkFile(questionNumber, filePath) {
        try {
            const code = fs.readFileSync(filePath, 'utf8');
            return this.check(questionNumber, code);
        } catch (err) {
            return {
                success: false,
                error: `无法读取文件: ${err.message}`
            };
        }
    }

    /**
     * 模拟 HTML 直接打开的解析
     */
    parseAsHTML(code) {
        let result = code;

        // 移除面向后台模板引擎的块 <!--/*/ ... /*/-->
        result = result.replace(/<!--\/\*\/[\s\S]*?\/\*\/-->/g, '');

        // 解包仅 HTML 可见的占位标记
        result = result.replace(/<!--\/\*-->/g, '').replace(/<!--\*\/-->/g, '');

        // 移除或解包其他模板注释
        result = result.replace(/<%#[\s\S]*?(?:%>|#\})/g, '');
        result = result.replace(/<%[=-]?[\s\S]*?%>/g, '');
        result = result.replace(/\{#\s*/g, '').replace(/\s*#\}/g, '');

        // 去掉 Pug 注释与代码
        result = result.replace(/^\s*\/\/-.*$/gm, '');
        result = result.replace(/^\s*h1=\s.*$/gm, '');

        // 注意：HTML 模式不应移除 th:if="false" 内容，浏览器不会识别该属性。

        return this.extractVisibleText(result);
    }

    /**
     * 模拟 EJS 解析
     */
    parseAsEJS(code, context = {}) {
        let result = code;
        // 移除 EJS 注释
        result = result.replace(/<%#[\s\S]*?(?:%>|#\})/g, '');

        // 解包多模板注释标记，保留正文
        result = result.replace(/<!--\/\*-->/g, '').replace(/<!--\*\/-->/g, '');
        result = result.replace(/<!--\/\*\/\s*/g, '').replace(/\s*\/\*\/-->/g, '');
        result = result.replace(/\{#\s*/g, '').replace(/\s*#\}/g, '');

        // 去掉 Pug 注释与代码
        result = result.replace(/^\s*\/\/-.*$/gm, '');
        result = result.replace(/^\s*h1=\s.*$/gm, '');

        // 处理 EJS 条件渲染 <% if (cond) { %> ... <% } %>
        result = result.replace(/<%\s*if\s*\(([^)]*)\)\s*{\s*%>([\s\S]*?)<%\s*}\s*%>/g, (match, cond, inner) => {
            try {
                const func = new Function(...Object.keys(context), `return (${cond});`);
                const value = func(...Object.values(context));
                return value ? inner : '';
            } catch (e) {
                return '';
            }
        });

        // 执行 EJS 表达式 <%= ... %>
        result = result.replace(/<%=\s*([\s\S]*?)\s*%>/g, (match, expr) => {
            try {
                const func = new Function(...Object.keys(context), `return ${expr}`);
                const value = func(...Object.values(context));
                return value === undefined || value === null ? '' : String(value);
            } catch (e) {
                return '';
            }
        });

        // 移除剩余 EJS 脚本块
        result = result.replace(/<%[=-]?[\s\S]*?%>/g, '');

        return this.extractVisibleText(result);
    }

    /**
     * 模拟 Jinja2 解析
     */
    parseAsJinja2(code, context = {}) {
        let result = code;
        // 移除 Jinja2 注释
        result = result.replace(/{#[\s\S]*?#}/g, '');

        // 保留 <!--/*/ ... /*/--> 内容 (Thymeleaf/Jinja2 可见)
        result = result.replace(/<!--\/\*\/\s*/g, '').replace(/\s*\/\*\/-->/g, '');

        // 移除 EJS 语法
        result = result.replace(/<%[=-]?[\s\S]*?%>/g, '');

        // 移除 Pug 注释与代码
        result = result.replace(/^\s*\/\/-.*$/gm, '');
        result = result.replace(/^\s*h1=\s.*$/gm, '');

        // Jinja2 条件渲染 {% if cond %} ... {% endif %}
        result = result.replace(/{%\s*if\s+([^%]+?)\s*%}([\s\S]*?){%\s*endif\s*%}/g, (match, cond, inner) => {
            try {
                const func = new Function(...Object.keys(context), `return (${cond});`);
                const value = func(...Object.values(context));
                return value ? inner : '';
            } catch (e) {
                return '';
            }
        });

        // 替换 Jinja2 变量 {{ ... }}
        result = result.replace(/{{\s*([\w.]+)\s*}}/g, (match, varName) => {
            const value = this.getNestedValue(context, varName);
            return value !== undefined ? value : '';
        });

        return this.extractVisibleText(result);
    }

    /**
     * 模拟 Thymeleaf 解析
     */
    parseAsThymeleaf(code, context = {}) {
        let result = code;

        // 解包 Thymeleaf 可见块 <!--/*/ ... /*/-->
        // 将包裹内容展开为普通标签，便于后续 th:text 处理
        result = result.replace(/<!--\/\*\/\s*([\s\S]*?)\s*\/\*\/-->/g, '$1');

        // 移除仅 HTML 可见块 <!--/*--> ... <!--*/--> （避免误参与 Thymeleaf 解析）
        result = result.replace(/<!--\/\*-->[\s\S]*?<!--\*\/-->/g, '');

        // 移除其他模板注释
        result = result.replace(/<%#[\s\S]*?(?:%>|#\})/g, '');
        result = result.replace(/<%[=-]?[\s\S]*?%>/g, '');
        result = result.replace(/\{#\s*/g, '').replace(/\s*#\}/g, '');
        result = result.replace(/^\s*\/\/-.*$/gm, '');
        result = result.replace(/^\s*h1=\s.*$/gm, '');

        // 处理 th:if="false"，移除整个标签
        result = result.replace(/<([a-zA-Z0-9]+)([^>]*?)th:if="false"[^>]*>[\s\S]*?<\/\1>/g, '');

        // 处理 th:if="true"，保留标签（可选：移除 th:if 属性）
        result = result.replace(/(<[a-zA-Z0-9]+)([^>]*?)th:if="true"([^>]*>)/g, (match, tag, attrs, end) => {
            return `${tag}${attrs.replace(/th:if="true"/, '')}${end}`;
        });

        // 处理 th:text（包含 th:block 等带冒号的标签名）
        result = result.replace(/<([a-zA-Z0-9:]+)([^>]*)th:text="([^"]+)"([^>]*)>[\s\S]*?<\/\1>/g,
            (match, tag, beforeAttrs, expr) => {
                const text = this.evaluateThymeleafExpression(expr, context);
                return `<${tag}>${text}</${tag}>`;
            }
        );

        return this.extractVisibleText(result);
    }

    /**
     * 模拟 Pug 解析
     */
    parseAsPug(code, context = {}) {
        const lines = code.split(/\r?\n/);
        const commentStack = [];
        const outputs = [];

        const getIndent = (line) => line.match(/^\s*/)[0].length;

        let skipBlock = false;

        for (let i = 0; i < lines.length; i++) {
            const rawLine = lines[i];
            const indent = getIndent(rawLine);
            const trimmed = rawLine.trim();

            while (commentStack.length && indent <= commentStack[commentStack.length - 1]) {
                commentStack.pop();
            }

            if (!trimmed) {
                continue;
            }

            if (trimmed.startsWith('//-')) {
                commentStack.push(indent);
                continue;
            }

            if (commentStack.length) {
                continue;
            }

            // Pug 条件渲染：if/else
            if (trimmed.startsWith('if ')) {
                const cond = trimmed.slice(3).trim();
                try {
                    const func = new Function(...Object.keys(context), `return (${cond});`);
                    const value = func(...Object.values(context));
                    skipBlock = !value;
                } catch (e) {
                    skipBlock = true;
                }
                continue;
            }
            if (trimmed.startsWith('else')) {
                skipBlock = !skipBlock;
                continue;
            }
            if (skipBlock) {
                continue;
            }

            if (trimmed.startsWith('h1=')) {
                const expr = trimmed.slice(3).trim();
                const value = this.evaluatePugExpression(expr, context);
                if (value) {
                    outputs.push(value);
                }
            }
        }

        if (outputs.length === 0) {
            return this.extractVisibleText(code);
        }

        return outputs.join('\n');
    }

    /**
     * 提取可见文本
     */
    extractVisibleText(html) {
        // 移除所有 HTML 标签和多余空白
        let text = html.replace(/<script[\s\S]*?<\/script>/gi, '')
                       .replace(/<style[\s\S]*?<\/style>/gi, '')
                       .replace(/<!DOCTYPE[^>]*>/gi, '')
                       .replace(/<[^>]+>/g, '')
                       .replace(/\s+/g, ' ')
                       .trim();
        
        // 清理特殊注释残留
        text = text.replace(/\/\*[\s\S]*?\*\//g, '')
                   .replace(/<!--[\s\S]*?-->/g, '')
                   .trim();
        
        return text;
    }

    formatActualDisplay(parsed, expected, passed) {
        const cleaned = (parsed ?? '').trim();
        if (!cleaned) {
            return '(空)';
        }

        if (passed && (expected ?? '').trim().length > 0) {
            const expectedText = expected.trim();
            if (cleaned === expectedText) {
                return expectedText;
            }

            const matchIndex = cleaned.indexOf(expectedText);
            if (matchIndex !== -1) {
                return expectedText;
            }
        }

        if (!passed && cleaned.length > 160) {
            return `${cleaned.slice(0, 157)}...`;
        }

        return cleaned;
    }

    /**
     * 计算 Thymeleaf th:text 表达式
     */
    evaluateThymeleafExpression(expression, context) {
        const cleaned = expression.replace(/\\\$\{/g, '${').trim();

        const literalMatch = cleaned.match(/^'([^']*)'$/);
        if (literalMatch) {
            return literalMatch[1];
        }

        const concatMatch = cleaned.match(/^'([^']*)'\s*\+\s*\$\{([\w.]+)\}$/);
        if (concatMatch) {
            const prefix = concatMatch[1];
            const value = this.getNestedValue(context, concatMatch[2]) ?? '';
            return `${prefix}${value}`;
        }

        const variableMatch = cleaned.match(/^\$\{([\w.]+)\}$/);
        if (variableMatch) {
            const value = this.getNestedValue(context, variableMatch[1]);
            return value === undefined || value === null ? '' : String(value);
        }

        try {
            const normalized = cleaned.replace(/\$\{([^}]+)\}/g, (_, path) => {
                const value = this.getNestedValue(context, path.trim());
                return JSON.stringify(value === undefined || value === null ? '' : value);
            });
            // eslint-disable-next-line no-new-func
            const func = new Function(`return ${normalized};`);
            const result = func();
            return result === undefined || result === null ? '' : String(result);
        } catch (error) {
            return '';
        }
    }

    /**
     * 计算 Pug 表达式
     */
    evaluatePugExpression(expression, context) {
        try {
            // eslint-disable-next-line no-new-func
            const func = new Function(...Object.keys(context), `return ${expression};`);
            const result = func(...Object.values(context));
            return result === undefined || result === null ? '' : String(result);
        } catch (error) {
            return '';
        }
    }

    /**
     * 获取嵌套对象的值
     */
    getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => current?.[key], obj);
    }

    /**
     * 验证用户提交的答案
     */
    validate(questionNumber, userCode) {
        const question = this.answers[questionNumber];
        if (!question) {
            return {
                success: false,
                error: `题目 ${questionNumber} 不存在`
            };
        }

        const results = {
            questionNumber,
            parsedResults: {},
            expectedResults: question.expected,
            passed: {},
            allPassed: true,
            flag: question.flag
        };

        // 解析用户代码
        try {
            // HTML 模式
            const htmlResult = this.parseAsHTML(userCode);
            results.parsedResults.html = htmlResult;
            results.passed.html = htmlResult.includes(question.expected.html);

            // 根据题目级别解析不同的模板引擎
            if (questionNumber >= 1) {
                const thymeleafResult = this.parseAsThymeleaf(
                    userCode,
                    question.context?.thymeleaf || {}
                );
                results.parsedResults.thymeleaf = thymeleafResult;
                results.passed.thymeleaf = thymeleafResult.includes(question.expected.thymeleaf);
            }

            if (questionNumber >= 2) {
                const ejsResult = this.parseAsEJS(
                    userCode,
                    question.context?.ejs || {}
                );
                results.parsedResults.ejs = ejsResult;
                results.passed.ejs = ejsResult.includes(question.expected.ejs);
            }

            if (questionNumber >= 3) {
                const jinja2Result = this.parseAsJinja2(
                    userCode,
                    question.context?.jinja2 || {}
                );
                results.parsedResults.jinja2 = jinja2Result;
                results.passed.jinja2 = jinja2Result.includes(question.expected.jinja2);
            }

            if (questionNumber >= 4) {
                const pugResult = this.parseAsPug(
                    userCode,
                    question.context?.pug || {}
                );
                results.parsedResults.pug = pugResult;
                results.passed.pug = pugResult.includes(question.expected.pug);
            }

            // 检查是否全部通过
            results.allPassed = Object.values(results.passed).every(v => v);

        } catch (error) {
            results.success = false;
            results.error = error.message;
            results.allPassed = false;
        }

        return results;
    }

    /**
     * 格式化输出结果
     */
    formatResult(result) {
        let output = `\n========== 题目 ${result.questionNumber} 验证结果 ==========\n\n`;
        
        output += `总体结果: ${result.allPassed ? '✅ 通过' : '❌ 未通过'}\n\n`;
        
        output += `各环境解析结果:\n`;
        output += `${'='.repeat(50)}\n`;
        
        for (const [engine, parsed] of Object.entries(result.parsedResults)) {
            const expected = result.expectedResults[engine];
            const passed = result.passed[engine];
            const actualDisplay = this.formatActualDisplay(parsed, expected, passed);
            
            output += `\n[${engine.toUpperCase()}]\n`;
            output += `  预期: ${expected}\n`;
            output += `  实际: ${actualDisplay}\n`;
            output += `  状态: ${passed ? '✅ 通过' : '❌ 失败'}\n`;
        }
        
        output += `\n${'='.repeat(50)}\n`;
        
        return output;
    }

    /**
     * API 接口
     */
    check(questionNumber, userCode) {
        const result = this.validate(questionNumber, userCode);
        console.log(this.formatResult(result));
        return result;
    }
}

function normalizeQuestionNumber(raw) {
    const questionNumber = Number(raw);
    return Number.isInteger(questionNumber) && questionNumber >= 1 ? questionNumber : null;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function bootstrapServer() {
    const app = Fastify({
        logger: true
    });

    await app.register(FastifyStatic, {
        root: __dirname,
        serve: false,
        wildcard: false
    });

    const validator = new TemplatePolyglotValidator();

    const allowedStaticFiles = new Set([
        'client.html',
        'description.md',
        'base_ans1.html',
        'base_ans2.html',
        'base_ans3.html',
        'base_ans4.html'
    ]);

    app.get('/', async (request, reply) => {
        reply.type('text/html');
        return reply.sendFile('client.html');
    });

    app.get('/health', async () => ({ status: 'ok' }));

    app.get('/:file', async (request, reply) => {
        const file = String(request.params.file || '');
        if (!allowedStaticFiles.has(file)) {
            reply.code(404);
            return { error: 'Not Found' };
        }

        return reply.sendFile(file);
    });

    app.post('/validate', async (request, reply) => {
        const { questionNumber: rawQuestionNumber, code, filePath } = request.body || {};
        const questionNumber = normalizeQuestionNumber(rawQuestionNumber);

        if (!questionNumber) {
            reply.code(400);
            return { error: 'questionNumber must be an integer greater than or equal to 1' };
        }

        let sourceCode = typeof code === 'string' ? code : '';

        if (!sourceCode && typeof filePath === 'string' && filePath.trim().length > 0) {
            try {
                sourceCode = await readFile(filePath, 'utf8');
            } catch (error) {
                request.log.error(error, 'failed to read file');
                reply.code(500);
                return { error: `Unable to read file: ${error.message}` };
            }
        }

        if (!sourceCode) {
            reply.code(400);
            return { error: 'Either code or a valid filePath must be provided' };
        }

        try {
            const result = validator.validate(questionNumber, sourceCode);
            return {
                success: result.allPassed,
                result,
                formatted: validator.formatResult(result),
                flag: result.allPassed ? result.flag : null
            };
        } catch (error) {
            request.log.error(error, 'validation failed');
            reply.code(500);
            return { error: error.message };
        }
    });

    const port = Number(process.env.PORT || 4287);
    const host = process.env.HOST || '0.0.0.0';

    try {
        await app.listen({ port, host });
        app.log.info(`Template validator server started: http://${host}:${port}`);
    } catch (error) {
        app.log.error(error, 'server failed to start');
        process.exit(1);
    }
}

export { TemplatePolyglotValidator, bootstrapServer };

let isMainModule = false;
try {
    if (process?.argv?.[1]) {
        const executedPath = fs.realpathSync(process.argv[1]);
        const currentPath = fs.realpathSync(__filename);
        isMainModule = executedPath === currentPath;
    }
} catch (error) {
    // 忽略路径比较错误
}

if (isMainModule) {
    bootstrapServer().catch(error => {
        // 模块被直接执行时确保错误反馈
        console.error('Template validator server failed to start', error);
        process.exitCode = 1;
    });
}