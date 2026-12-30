# Contributing to GlowSec

We welcome code fixes, accessibility improvements and reproducible bug reports. For a lesson correction, identify the chapter, concept and problem in an issue. Link to a source if possible. Please leave student photos, exam scans and copyrighted textbook pages out of public discussions.

## Send a code change

1. Fork this repository on GitHub. Clone your fork and create a branch for one change.
2. Use Node.js 24.14.0 or later. Run `npm ci`, then `npm start`. Open the local address printed by the server.
3. Edit the source. For changes in [frontend/lab](frontend/lab/), run `npm ci --prefix frontend/lab` and `npm run build` from the repository root. Include the regenerated files with their source changes.
4. Run `npm test`. For interface changes, run `npm run test:browser` with Chrome installed. For local image recognition, use `npm run test:photo` on a Mac with Apple Vision. See the [test guide](tests/README.md) for details.
5. Open a pull request against the original repository. Describe the problem, what changed, which checks passed and any checks you could not run.

Use synthetic examples in tests. Check the diff for database files, account records, API keys, cookies, private photos and server credentials before pushing. Keep sensitive security details out of public issues.

## Contribution terms

Submit only code you have the right to contribute under the [MIT License](LICENSE). Keep applicable [third-party notices](THIRD-PARTY-NOTICES.md). The [teaching material policy](CONTENT-LICENSE.md) explains how to handle files containing both code and lesson content. Discuss new course material with the maintainer before including it in a pull request.

欢迎 Fork 后提交代码改进。请说明修改原因和测试结果。反馈课程错误时，可提供知识点编号和参考来源。请勿上传真实学生资料、账号数据库、密钥或试卷扫描件。
