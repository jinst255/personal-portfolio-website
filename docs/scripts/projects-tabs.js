const PROJECTS_DIRECTORY_PATH = "data/projects/";
const PROJECTS_MANIFEST_PATH = `${PROJECTS_DIRECTORY_PATH}index.json`;
let activeCategory = "";
let showCodeReadyOnly = false;

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isLowPowerDevice =
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
    || (navigator.deviceMemory && navigator.deviceMemory <= 4);

const FILTER_ANIMATION_MS = prefersReducedMotion ? 0 : (isLowPowerDevice ? 140 : 220);
const REFLOW_ANIMATION_MS = prefersReducedMotion ? 0 : (isLowPowerDevice ? 160 : 240);
const hideTimers = new WeakMap();

function isExternalUrl(url) {
    return /^https?:\/\//i.test(url);
}

function normalizeProject(project, fallbackId) {
    const hasLink = typeof project.link === "string" && project.link.trim().length > 0;
    const codeStatus = project.codeStatus || "none";
    const parsedSortOrder = Number(project.sortOrder);

    let ctaStyle = project.ctaStyle || "";
    if (!ctaStyle && !hasLink) {
        if (codeStatus === "private") {
            ctaStyle = "confidential";
        } else if (codeStatus === "soon") {
            ctaStyle = "pending";
        } else {
            ctaStyle = "unavailable";
        }
    }

    return {
        id: project.id || fallbackId || "project-unknown",
        sortOrder: Number.isFinite(parsedSortOrder) ? parsedSortOrder : Number.MAX_SAFE_INTEGER,
        category: project.category || "other",
        categoryLabel: project.categoryLabel || "",
        codeStatus,
        title: project.title || "Untitled Project",
        description: project.description || "",
        image: project.image || "data/projects/images/computer.jpeg",
        imageAlt: project.imageAlt || project.title || "Project image",
        link: hasLink ? project.link.trim() : "",
        openInNewTab: Boolean(project.openInNewTab),
        ctaText: project.ctaText || (hasLink ? "Open Project" : "More info soon"),
        ctaStyle,
        ctaAriaLabel: project.ctaAriaLabel || "",
    };
}

function normalizeProjectFileNames(fileNames) {
    const normalizedNames = fileNames
        .map((name) => String(name || "").trim())
        .filter((name) => name.length > 0)
        .map((name) => name.split("?")[0].split("#")[0])
        .map((name) => name.split("/").pop() || "")
        .filter((name) => name.toLowerCase().endsWith(".json") && name.toLowerCase() !== "index.json");

    return Array.from(new Set(normalizedNames)).sort((left, right) => left.localeCompare(right));
}

async function discoverProjectFilesFromManifest() {
    const response = await fetch(PROJECTS_MANIFEST_PATH, { cache: "no-store" });
    if (!response.ok) {
        throw new Error(`Failed to load manifest ${PROJECTS_MANIFEST_PATH}: ${response.status}`);
    }

    const payload = await response.json();
    if (!Array.isArray(payload)) {
        throw new Error(`Manifest ${PROJECTS_MANIFEST_PATH} must be a JSON array of file names.`);
    }

    const fileNames = normalizeProjectFileNames(payload);
    return fileNames.map((name) => `${PROJECTS_DIRECTORY_PATH}${name}`);
}

async function discoverProjectFilesFromDirectoryListing() {
    const response = await fetch(PROJECTS_DIRECTORY_PATH, { cache: "no-store" });
    if (!response.ok) {
        throw new Error(`Failed to discover project files from directory listing: ${response.status}`);
    }

    const directoryHtml = await response.text();
    const documentNode = new DOMParser().parseFromString(directoryHtml, "text/html");
    const fileNames = normalizeProjectFileNames(
        Array.from(documentNode.querySelectorAll("a")).map((anchor) => anchor.getAttribute("href") || "")
    );

    return fileNames.map((name) => `${PROJECTS_DIRECTORY_PATH}${name}`);
}

async function discoverProjectFiles() {
    try {
        const fromManifest = await discoverProjectFilesFromManifest();
        if (fromManifest.length) {
            return fromManifest;
        }
    } catch (manifestError) {
        console.warn("Projects manifest unavailable, falling back to directory listing.", manifestError);
    }

    try {
        return await discoverProjectFilesFromDirectoryListing();
    } catch (listingError) {
        const details = listingError && listingError.message ? ` ${listingError.message}` : "";
        throw new Error(`Unable to discover project JSON files from manifest or directory listing.${details}`);
    }
}

function inferCategoryLabel(categoryKey) {
    const normalized = String(categoryKey || "other").toLowerCase();
    const knownLabels = {
        python: "Python",
        htmlcss: "HTML & CSS",
        other: "Other",
    };

    if (knownLabels[normalized]) {
        return knownLabels[normalized];
    }

    return normalized
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

function deriveCategories(projects) {
    const categories = [];
    const seen = new Set();

    projects.forEach((project) => {
        const key = project.category || "other";
        if (seen.has(key)) {
            return;
        }

        seen.add(key);
        categories.push({
            key,
            label: project.categoryLabel || inferCategoryLabel(key),
        });
    });

    return categories;
}

function renderCategoryTabs(categories) {
    const tabsContainer = document.getElementById("project_tabs");
    if (!tabsContainer) return;

    const fragment = document.createDocumentFragment();

    categories.forEach((category) => {
        const button = document.createElement("button");
        const isActive = category.key === activeCategory;

        button.className = isActive ? "tab-button active" : "tab-button";
        button.dataset.category = category.key;
        button.setAttribute("role", "tab");
        button.setAttribute("aria-selected", isActive ? "true" : "false");
        button.textContent = category.label;

        fragment.appendChild(button);
    });

    tabsContainer.replaceChildren(fragment);
}

async function loadProjectsData() {
    const projectFiles = await discoverProjectFiles();

    if (!projectFiles.length) {
        return [];
    }

    const projects = await Promise.all(
        projectFiles.map(async (projectFilePath) => {
            const response = await fetch(projectFilePath, { cache: "no-store" });
            if (!response.ok) {
                throw new Error(`Failed to load project file ${projectFilePath}: ${response.status}`);
            }

            const payload = await response.json();
            const fallbackId = projectFilePath.split("/").pop().replace(/\.json$/i, "");
            return normalizeProject(payload, fallbackId);
        })
    );

    return projects.sort((left, right) => {
        if (left.sortOrder !== right.sortOrder) {
            return left.sortOrder - right.sortOrder;
        }

        return left.title.localeCompare(right.title);
    });
}

function createProjectCard(project) {
    const hasLink = Boolean(project.link);
    const card = document.createElement(hasLink ? "a" : "article");

    card.className = hasLink ? "project-card project-card-link" : "project-card";
    card.dataset.category = project.category;
    card.dataset.codeStatus = project.codeStatus;

    if (hasLink) {
        card.href = project.link;

        if (project.openInNewTab || isExternalUrl(project.link)) {
            card.target = "_blank";
            card.rel = "noopener noreferrer";
        }
    }

    const image = document.createElement("img");
    image.src = project.image;
    image.alt = project.imageAlt;

    const heading = document.createElement("h3");
    heading.textContent = project.title;

    const description = document.createElement("p");
    description.textContent = project.description;

    const cta = document.createElement("span");
    cta.className = project.ctaStyle ? `project-link ${project.ctaStyle}` : "project-link";
    cta.textContent = project.ctaText;

    if (project.ctaAriaLabel) {
        cta.setAttribute("aria-label", project.ctaAriaLabel);
    }

    card.append(image, heading, description, cta);
    return card;
}

function renderProjects(projects) {
    const grid = document.getElementById("project_grid");
    if (!grid) return;

    const fragment = document.createDocumentFragment();
    projects.forEach((project) => {
        fragment.appendChild(createProjectCard(project));
    });

    grid.replaceChildren(fragment);
    grid.dataset.loadState = "ready";
    grid.setAttribute("aria-busy", "false");
}

function showLoadError() {
    const grid = document.getElementById("project_grid");
    const emptyState = document.getElementById("projects_empty");
    const tabsContainer = document.getElementById("project_tabs");

    if (grid) {
        grid.replaceChildren();
        grid.dataset.loadState = "error";
        grid.setAttribute("aria-busy", "false");
    }

    if (tabsContainer) {
        tabsContainer.replaceChildren();
    }

    if (emptyState) {
        emptyState.hidden = false;
        emptyState.textContent = "Unable to load project data right now.";
    }
}

function captureVisibleRects(cards) {
    const rects = new Map();

    cards.forEach((card) => {
        if (!card.hidden) {
            rects.set(card, card.getBoundingClientRect());
        }
    });

    return rects;
}

function animateVisibleCardReflow(previousRects) {
    if (REFLOW_ANIMATION_MS === 0) {
        return;
    }

    const visibleCards = document.querySelectorAll(".project-card:not([hidden])");
    const movingCards = [];

    visibleCards.forEach((card) => {
        const firstRect = previousRects.get(card);
        if (!firstRect) {
            return;
        }

        const lastRect = card.getBoundingClientRect();
        const deltaX = firstRect.left - lastRect.left;
        const deltaY = firstRect.top - lastRect.top;

        if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1) {
            return;
        }

        card.style.transition = "none";
        card.style.transform = `translate3d(${deltaX}px, ${deltaY}px, 0)`;
        card.style.willChange = "transform";
        movingCards.push(card);
    });

    if (!movingCards.length) {
        return;
    }

    window.requestAnimationFrame(() => {
        movingCards.forEach((card) => {
            card.style.transition = `transform ${REFLOW_ANIMATION_MS}ms cubic-bezier(0.2, 0.7, 0.2, 1)`;
            card.style.transform = "translate3d(0, 0, 0)";
        });

        window.setTimeout(() => {
            movingCards.forEach((card) => {
                card.style.transition = "";
                card.style.transform = "";
                card.style.willChange = "";
            });
        }, REFLOW_ANIMATION_MS + 40);
    });
}

function clearHideTimer(card) {
    const activeTimer = hideTimers.get(card);
    if (activeTimer) {
        window.clearTimeout(activeTimer);
        hideTimers.delete(card);
    }
}

function showCard(card) {
    clearHideTimer(card);
    card.classList.remove("is-exiting");

    if (!card.hidden) {
        return;
    }

    card.hidden = false;

    if (FILTER_ANIMATION_MS === 0) {
        card.classList.remove("is-entering");
        return;
    }

    card.classList.add("is-entering");

    window.requestAnimationFrame(() => {
        card.classList.remove("is-entering");
    });
}

function hideCard(card, onHidden) {
    clearHideTimer(card);

    if (card.hidden) {
        if (onHidden) {
            onHidden();
        }
        return;
    }

    if (FILTER_ANIMATION_MS === 0) {
        card.hidden = true;
        card.classList.remove("is-exiting");
        if (onHidden) {
            onHidden();
        }
        return;
    }

    card.classList.add("is-exiting");

    const timeoutId = window.setTimeout(() => {
        card.hidden = true;
        card.classList.remove("is-exiting");
        hideTimers.delete(card);

        if (onHidden) {
            onHidden();
        }
    }, FILTER_ANIMATION_MS);

    hideTimers.set(card, timeoutId);
}

function shouldShowByCodeStatus(card) {
    if (!showCodeReadyOnly) {
        return true;
    }

    const status = card.dataset.codeStatus || "none";
    return status === "public" || status === "soon";
}

function syncCodeFilterButton(button) {
    if (!button) return;

    button.classList.toggle("active", showCodeReadyOnly);
    button.setAttribute("aria-pressed", showCodeReadyOnly ? "true" : "false");
    button.textContent = showCodeReadyOnly
        ? "Showing public or coming-soon code"
        : "Show projects with public or coming-soon code";
}

function wireDynamicTabHandlers() {
    const tabsContainer = document.getElementById("project_tabs");
    if (!tabsContainer) {
        return;
    }

    tabsContainer.addEventListener("click", (event) => {
        const tabButton = event.target.closest(".tab-button");
        if (!tabButton) {
            return;
        }

        const nextCategory = tabButton.dataset.category;
        if (!nextCategory || nextCategory === activeCategory) {
            return;
        }

        activeCategory = nextCategory;
        applyProjectFilters({ animate: true });
    });
}

function applyProjectFilters(options = {}) {
    const { animate = true } = options;
    const useAnimation = animate && (FILTER_ANIMATION_MS > 0 || REFLOW_ANIMATION_MS > 0);
    const buttons = document.querySelectorAll(".tab-button");
    const cards = document.querySelectorAll(".project-card");
    const emptyState = document.getElementById("projects_empty");
    const grid = document.getElementById("project_grid");
    const previousRects = useAnimation ? captureVisibleRects(cards) : new Map();

    let visibleCount = 0;
    let pendingHides = 0;

    const runReflowAnimation = () => {
        animateVisibleCardReflow(previousRects);
    };

    buttons.forEach((button) => {
        const active = button.dataset.category === activeCategory;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", active ? "true" : "false");
    });

    cards.forEach((card) => {
        const matchesCategory = card.dataset.category === activeCategory;
        const matchesCodeStatus = shouldShowByCodeStatus(card);
        const visible = matchesCategory && matchesCodeStatus;

        if (useAnimation) {
            if (visible) {
                showCard(card);
            } else {
                pendingHides += 1;
                hideCard(card, () => {
                    pendingHides -= 1;
                    if (pendingHides === 0) {
                        runReflowAnimation();
                    }
                });
            }
        } else {
            clearHideTimer(card);
            card.classList.remove("is-entering", "is-exiting");
            card.hidden = !visible;
        }

        if (visible) {
            visibleCount += 1;
        }
    });

    if (emptyState && (!grid || grid.dataset.loadState !== "error")) {
        emptyState.hidden = visibleCount > 0;
        emptyState.textContent = !showCodeReadyOnly
            ? "No projects in this category yet."
            : "No public or coming-soon code projects in this category.";
    }

    if (useAnimation && pendingHides === 0) {
        runReflowAnimation();
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    const codeFilterToggle = document.getElementById("code_filter_toggle");

    wireDynamicTabHandlers();

    if (codeFilterToggle) {
        codeFilterToggle.addEventListener("click", () => {
            showCodeReadyOnly = !showCodeReadyOnly;
            syncCodeFilterButton(codeFilterToggle);
            applyProjectFilters({ animate: true });
        });

        syncCodeFilterButton(codeFilterToggle);
    }

    try {
        const projects = await loadProjectsData();
        const categories = deriveCategories(projects);

        if (categories.length && (!activeCategory || !categories.some((category) => category.key === activeCategory))) {
            activeCategory = categories[0].key;
        }

        renderCategoryTabs(categories);
        renderProjects(projects);
        applyProjectFilters({ animate: false });
    } catch (error) {
        console.error(error);
        showLoadError();
    }
});