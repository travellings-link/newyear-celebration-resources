
# Polyglot 模板语言

## 题目一

难度：⭐

目标：编写一个 HTML 文件，使其在不同环境下显示不同内容。

测试数据：Thymeleaf 无需传入变量。
期望输出：
- HTML 模式：`Static HTML`
- Thymeleaf 模式：`Thymeleaf Rendered`

## 题目二

难度：⭐⭐

目标：编写一个文件，使其在三种环境下显示不同内容。

测试数据：
- EJS: `{ message: "Hello EJS" }`
- Thymeleaf: `{ message: "Hello Thymeleaf" }`
期望输出：
- HTML 模式：`Direct HTML`
- EJS 模式：`EJS: Hello EJS`
- Thymeleaf 模式：`Thymeleaf: Hello Thymeleaf`

## 题目三

难度：⭐⭐⭐

目标：编写一个文件，使其在四种环境下显示不同内容。

测试数据：
- Jinja2: `{ 'data': 'From Jinja2' }`
- EJS: `{ data: 'From EJS' }`
- Thymeleaf: `{ data: 'From Thymeleaf' }`
期望输出：
- HTML 模式：`Pure HTML`
- Jinja2 模式：`Jinja2: From Jinja2`
- EJS 模式：`EJS: From EJS`
- Thymeleaf 模式：`Thymeleaf: From Thymeleaf`

## 题目四

难度：⭐⭐⭐⭐⭐

目标：编写一个文件，使其在五种环境下显示不同内容。

测试数据：
- Pug: `{ value: 'From Pug' }`
- Jinja2: `{ 'value': 'From Jinja2' }`
- EJS: `{ value: 'From EJS' }`
- Thymeleaf: `{ value: 'From Thymeleaf' }`
期望输出：
- HTML 模式：`1cAmHF8`
- Pug 模式：`Pug: From Pug`
- Jinja2 模式：`Jinja2: From Jinja2`
- EJS 模式：`EJS: From EJS`
- Thymeleaf 模式：`Thymeleaf: From Thymeleaf`

