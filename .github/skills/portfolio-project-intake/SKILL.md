---
name: portfolio-project-intake
description: "Add or update one-project-per-file JSON entries in docs/data/projects/ from a user brief, repo links, screenshots, or local files. Use when user says add this project, write up what I built, update my portfolio project list, or extract project details from source materials."
argument-hint: "Project summary + where to find source details (repo/readme/files/images)"
user-invocable: true
disable-model-invocation: false
---

# Portfolio Project Intake

## What This Skill Does
Converts a plain-language project brief into a valid project entry for the data-driven projects page.

It updates project data files in:
- docs/data/projects/

One project = one JSON file.
To remove a project later, delete that file.

And, when needed, it can also:
- add a new image file under docs/data/projects/images/
- choose the right status/CTA values so filtering and labels work automatically

## Use When
- User says they built something and wants it added to Projects
- User provides repo/readme/files and asks for a project write-up
- User wants to update title/description/status/link/image for an existing project

## Required Output Contract
Always produce entries compatible with the renderer in docs/scripts/projects-tabs.js.

### Supported Values
- category: any slug-like key (tabs are dynamic)
- categoryLabel: optional; use for nicer tab text on first item of a new category
- codeStatus: one of public, soon, private, none
- ctaStyle: optional; mainly for non-link cards

### CTA/Status Guidance
- public: link present, code is available
- soon: link may be empty; use pending CTA style and coming-soon text
- private: confidential/non-public work; use confidential CTA style
- none: no public code and no coming-soon promise

## Procedure
1. Gather source facts.
Use the user brief plus any provided repo/readme/files/screenshots.

2. Decide whether to create or update.
If a matching project file exists, update it. Otherwise create a new JSON file.

3. Build normalized fields.
Create a unique id, clean description, imageAlt, sortOrder, and appropriate status/CTA.

Use filename convention:
- docs/data/projects/<id>.json

4. Place/update image if needed.
Store images in docs/data/projects/images/ and reference by relative path (data/projects/images/...).

5. Edit only project data files in docs/data/projects/.
Never hardcode project cards in HTML.

When adding:
- create one new file in docs/data/projects/

When updating:
- edit only the matching file

6. Validate.
Check JSON syntax and verify docs/projects.html + docs/scripts/projects-tabs.js still have no errors.

## Data Shape
Use this template: [project-entry-template.json](./assets/project-entry-template.json)

## Notes
- Do not hardcode project cards in docs/projects.html.
- Tabs are generated from project data categories.
- Prefer concise recruiter-friendly descriptions (1 sentence, impact-focused).
