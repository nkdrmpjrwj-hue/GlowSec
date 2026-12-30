# Frontend

[public](public/) contains the browser entry points. The Node service loads these files into memory and serves a subset to signed-out visitors. Run the server from the repository root instead of opening HTML files from disk.

- [index.html](public/index.html) loads the course, study dashboard and account UI.
- [photo.html](public/photo.html) handles experiment input. [read-groups.js](public/assets/read-groups.js) reconstructs rows from OCR coordinates or question text. [experiment.js](public/assets/experiment.js) links the measurements to the model and follow-up questions.
- [lab](lab/) holds the editable simulation and renderer. From the repository root run `npm ci --prefix frontend/lab` followed by `npm run build`. Commit both source changes and the regenerated standalone lab and vessel bundle.
- [specimens.html](public/specimens.html) connects concepts to the external specimen papers. It does not bundle the original papers.

[Content terms](../CONTENT-LICENSE.md) apply to lessons and test items even when they are embedded in scripts.
