async function loadPartial(targetId, partialPath) {
    const target = document.getElementById(targetId);
    if (!target) return;

    const response = await fetch(partialPath);
    if (!response.ok) throw new Error("Failed to load " + partialPath);
    target.innerHTML = await response.text();
}

function highlightCurrentNavLink() {
    const currentPage = window.location.pathname.split("/").pop() || "index.html";
    const navLinks = document.querySelectorAll("header nav a[href]");

    for (const link of navLinks) {
        const href = link.getAttribute("href");
        if (!href || href.includes("/") || href.startsWith("http")) continue;
        if (href === currentPage) {
            link.classList.add("active");
        }
    }
}

async function initSharedLayout() {
    try {
        await Promise.all([
            loadPartial("site-header", "partials/header.html"),
            loadPartial("site-footer", "partials/footer.html")
        ]);
        highlightCurrentNavLink();
    } catch (error) {
        console.error("Shared layout failed to load:", error);
    }
}

document.addEventListener("DOMContentLoaded", initSharedLayout);