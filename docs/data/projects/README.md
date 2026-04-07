# Projects Data (One File Per Project)

This folder is the project data source for docs/projects.html.

Rules:
- One project per file.
- File name should be: <id>.json
- Keep docs/data/projects/index.json updated with every project JSON file name.
- To delete a project, delete its JSON file.
- Project images belong in: docs/data/projects/images/
- Image paths in JSON should use: data/projects/images/<filename>

Required fields:
- id
- category
- codeStatus
- title
- description
- image
- imageAlt
- ctaText

Recommended fields:
- sortOrder
- link
- openInNewTab
- categoryLabel
- ctaStyle
- ctaAriaLabel
