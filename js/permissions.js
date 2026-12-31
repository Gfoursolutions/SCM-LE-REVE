// ======================================
// LA REVE - USER PERMISSIONS
// ======================================

// Get logged-in user
const loggedInUser = JSON.parse(
    localStorage.getItem("loggedInUser") || "null"
);

// Redirect if user is not logged in
if (!loggedInUser) {
    window.location.href = "index.html";
}

// Current user role
const userRole = loggedInUser?.role;

// Pages each role can access
const pagePermissions = {
    owner: [
        "dashboard.html",
        "workshops.html",
        "suppliers.html",
        "products.html",
        "operations.html",
        "invoices.html",
        "reports.html",
        "settings.html",
        "users.html",
        "vehicles.html",
        "vehicle-details.html"

    ],

    accountant: [
        "suppliers.html",
        "invoices.html",
        "settings.html"
    ],

    workshop_viewer: [
        "workshops.html",
        "products.html",
        "operations.html",
        "settings.html"
    ],

    general_viewer: [
        "dashboard.html",
        "workshops.html",
        "suppliers.html",
        "products.html",
        "operations.html",
        "invoices.html",
        "reports.html",
        "settings.html"
    ]
};

// Check current page
const currentPage = window.location.pathname
    .split("/")
    .pop();

// Check whether user can access a page
function canViewPage(page) {
    return pagePermissions[userRole]?.includes(page) || false;
}

// Protect current page
if (currentPage !== "index.html" && !canViewPage(currentPage)) {
    const allowedPages = pagePermissions[userRole] || [];

    if (allowedPages.length > 0) {
        window.location.href = allowedPages[0];
    } else {
        window.location.href = "index.html";
    }
}

document.addEventListener("DOMContentLoaded", () => {

    document.querySelectorAll(".sidebar-nav a").forEach(link => {
        const page = link.getAttribute("href");

        if (!canViewPage(page)) {
            link.style.display = "none";
        } else {
            link.style.display = "";
        }
    });

});

// Permission checks for future buttons and actions
function canManageData() {
    return userRole === "owner";
}

function canManageUsers() {
    return userRole === "owner";
}

function canEditSettings() {
    return userRole === "owner";
}

function canViewUsers() {
    return userRole === "owner";
}

function canCreate() {
    return userRole === "owner";
}

function canEdit() {
    return userRole === "owner";
}

function canDelete() {
    return userRole === "owner";
}
// ======================================
// HIDE MANAGEMENT BUTTONS FOR VIEWERS
// ======================================

document.addEventListener("DOMContentLoaded", () => {

    if (userRole === "owner") return;

    const restrictedButtons = [
        "#addWorkshopBtn",
        "#addSupplierBtn",
        "#addProductBtn",
        "#addOperationBtn",
        "#createInvoiceBtn"
    ];

    restrictedButtons.forEach(selector => {
        document.querySelectorAll(selector).forEach(button => {
            button.style.display = "none";
        });
    });

});
// ======================================
// RESTRICT EDIT AND DELETE ACTIONS
// ======================================

document.addEventListener("DOMContentLoaded", () => {

    if (userRole === "owner") return;

    const restrictedSelectors = [
        ".edit-btn",
        ".delete-btn",
        ".edit-button",
        ".delete-button",
        ".btn-edit",
        ".btn-delete"
    ];

    function hideRestrictedButtons() {
        restrictedSelectors.forEach(selector => {
            document.querySelectorAll(selector).forEach(button => {
                button.style.display = "none";
            });
        });
    }

    hideRestrictedButtons();

    // Check again when JavaScript adds new records or buttons
    const observer = new MutationObserver(hideRestrictedButtons);

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

});
// ======================================
// SETTINGS PERMISSIONS
// ======================================

document.addEventListener("DOMContentLoaded", () => {

    if (userRole === "owner") return;

    const settingsControls = [
        "#saveSettingsBtn",
        "#saveLanguageBtn",
        "#saveChangesBtn",
        "#resetSettingsBtn"
    ];

    settingsControls.forEach(selector => {
        document.querySelectorAll(selector).forEach(button => {
            button.disabled = true;
            button.style.display = "none";
        });
    });

    document.querySelectorAll("#languageSelect, #settingsForm input, #settingsForm select, #settingsForm textarea")
        .forEach(field => {
            field.disabled = true;
        });

});