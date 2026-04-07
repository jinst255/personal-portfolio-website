function setTab(category) {
    const buttons = document.querySelectorAll(".tab-button");
    const cards = document.querySelectorAll(".project-card");
    const emptyState = document.getElementById("projects_empty");

    let visibleCount = 0;

    buttons.forEach((button) => {
        const active = button.dataset.category === category;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", active ? "true" : "false");
    });

    cards.forEach((card) => {
        const visible = card.dataset.category === category;
        card.hidden = !visible;
        if (visible) visibleCount += 1;
    });

    if (emptyState) {
        emptyState.hidden = visibleCount > 0;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const buttons = document.querySelectorAll(".tab-button");
    if (!buttons.length) return;

    buttons.forEach((button) => {
        button.addEventListener("click", () => {
            setTab(button.dataset.category);
        });
    });

    setTab("python");
});