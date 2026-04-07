let activeCategory = "python";
let showCodeReadyOnly = false;
const FILTER_ANIMATION_MS = 240;
const REFLOW_ANIMATION_MS = 260;
const hideTimers = new WeakMap();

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
    const visibleCards = document.querySelectorAll(".project-card:not([hidden])");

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
        card.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
        card.style.willChange = "transform";

        window.requestAnimationFrame(() => {
            card.style.transition = `transform ${REFLOW_ANIMATION_MS}ms cubic-bezier(0.2, 0.7, 0.2, 1)`;
            card.style.transform = "";

            const cleanup = () => {
                card.style.transition = "";
                card.style.willChange = "";
            };

            card.addEventListener("transitionend", cleanup, { once: true });
        });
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
    card.classList.add("is-entering");

    window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
            card.classList.remove("is-entering");
        });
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

function applyProjectFilters(options = {}) {
    const { animate = true } = options;
    const buttons = document.querySelectorAll(".tab-button");
    const cards = document.querySelectorAll(".project-card");
    const emptyState = document.getElementById("projects_empty");
    const previousRects = captureVisibleRects(cards);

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

        if (animate) {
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

        if (visible) visibleCount += 1;
    });

    if (emptyState) {
        emptyState.hidden = visibleCount > 0;

        if (!showCodeReadyOnly) {
            emptyState.textContent = "No projects in this category yet.";
        } else {
            emptyState.textContent = "No public or coming-soon code projects in this category.";
        }
    }

    if (animate && pendingHides === 0) {
        runReflowAnimation();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const buttons = document.querySelectorAll(".tab-button");
    const codeFilterToggle = document.getElementById("code_filter_toggle");

    if (!buttons.length) return;

    buttons.forEach((button) => {
        button.addEventListener("click", () => {
            activeCategory = button.dataset.category;
            applyProjectFilters({ animate: true });
        });
    });

    if (codeFilterToggle) {
        codeFilterToggle.addEventListener("click", () => {
            showCodeReadyOnly = !showCodeReadyOnly;
            syncCodeFilterButton(codeFilterToggle);
            applyProjectFilters({ animate: true });
        });

        syncCodeFilterButton(codeFilterToggle);
    }

    applyProjectFilters({ animate: false });
});