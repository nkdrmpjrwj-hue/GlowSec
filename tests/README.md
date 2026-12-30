# GlowSec test suites

Run these commands from the repository root with Node.js 24.14.0. Each test that needs persistence creates a temporary SQLite database, registers synthetic accounts and removes the database afterwards. HTTP tests bind only to 127.0.0.1 on an automatically selected port. They require no server credentials or running website.

| Command | Coverage | Additional requirements |
| --- | --- | --- |
| `node tests/run.cjs` | Registration, session lifecycle, progress, migrations, permissions and 43 checks of the bilingual experiment parser | None |
| `node --test backend/server.test.cjs` | Local operation and trusted proxy configuration | None |
| `node tests/run.cjs browser` | Account isolation, cross-tab sync, lesson routes, all 127 practice sets, dashboards, 3D controls, fallback diagrams and text-only mode | Run `npm ci` first. Install Google Chrome on the test machine. |
| `node tests/run.cjs photo` | Reading two languages from synthetic images, building scenes, editing conditions, checks and saved results | Chrome, installed dependencies and macOS with Apple Vision available |
| `node tests/run.cjs all` | All eleven scripts from the tests directory, including macOS photo recognition | Same as the photo suite |

The browser suite uses Playwright's Chrome channel with fresh browser contexts. Tests can be run individually, such as `node tests/browser.cjs`. The optional `--screenshots` flag on browser.cjs, workflow.cjs, photo.cjs and multi-photo.cjs writes demonstration captures under tests/screenshots/. Keep captures out of version control.

The parser suite runs without image recognition. It reads only normalized text boxes from the original three-beaker and four-tube practice questions in fixtures/beakers.json and fixtures/tubes.json. The fixture images are two original illustrations generated for testing, a four-tube exercise and a tilted Chinese potato mass question. The other example images are the English cell and beaker exercises shipped with the frontend. No student submissions or personal camera photos belong in this directory.

Photo tests call the local macOS framework. Results can vary with OS language support. The browser simulates file selection and touch events. Testing with real cameras and external HTTPS clients is a separate deployment check.
