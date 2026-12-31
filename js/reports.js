
const reportTabs = document.querySelectorAll(".report-tab");
const reportContents = document.querySelectorAll(".report-content");

const applyFiltersBtn = document.getElementById("applyFiltersBtn");
const resetFiltersBtn = document.getElementById("resetFiltersBtn");
const exportBtn = document.getElementById("exportBtn");

// Empty until Supabase integration.
let operations = [];
let workshops = [];
let suppliers = [];

// TRANSLATIONS
function getTranslations() {
    const language = localStorage.getItem("systemLanguage") || "en";
    return translations[language] || translations.en;
}

// SWITCH REPORT TABS
reportTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
        reportTabs.forEach((item) => item.classList.remove("active"));

        reportContents.forEach((content) =>
            content.classList.remove("active")
        );

        tab.classList.add("active");

        const selectedReport = tab.dataset.report;

        document
            .getElementById(`${selectedReport}Report`)
            .classList.add("active");
    });
});

// APPLY DATE FILTERS
applyFiltersBtn.addEventListener("click", () => {
    const startDate = document.getElementById("startDate").value;
    const endDate = document.getElementById("endDate").value;

    if (startDate && endDate && startDate > endDate) {
        alert(getTranslations().invalidDateRange);
        return;
    }

    updateReports();
});

// RESET FILTERS
resetFiltersBtn.addEventListener("click", () => {
    document.getElementById("startDate").value = "";
    document.getElementById("endDate").value = "";

    updateReports();
});

// FILTER OPERATIONS
function getFilteredOperations() {
    const startDate = document.getElementById("startDate").value;
    const endDate = document.getElementById("endDate").value;

    return operations.filter((operation) => {
        if (startDate && operation.date < startDate) return false;
        if (endDate && operation.date > endDate) return false;

        return true;
    });
}

// UPDATE ALL REPORTS
function updateReports() {
    const filteredOperations = getFilteredOperations();

    document.getElementById("totalOperations").textContent =
        filteredOperations.length;

    renderOperationsReport(filteredOperations);
    renderWorkshopsReport(filteredOperations);
    renderSuppliersReport(filteredOperations);
    calculateExpenses(filteredOperations);
}

// EMPTY REPORT MESSAGE
function emptyReportMessage(message = getTranslations().noReportData) {
    return `
        <tr>
            <td colspan="6" class="empty-state">
                ${escapeHTML(message)}
            </td>
        </tr>
    `;
}

// OPERATIONS REPORT
function renderOperationsReport(data) {
    const tbody = document.getElementById("operationsReportBody");

    tbody.innerHTML = "";

    if (data.length === 0) {
        tbody.innerHTML = emptyReportMessage();
        return;
    }

    data.forEach((operation) => {
        const row = document.createElement("tr");

        const status =
            operation.status === "Completed"
                ? getTranslations().completed
                : operation.status === "Pending"
                    ? getTranslations().pending
                    : operation.status;

        row.innerHTML = `
            <td>${escapeHTML(operation.date)}</td>
            <td>${escapeHTML(operation.workshopName)}</td>
            <td>${escapeHTML(operation.location)}</td>
            <td>${escapeHTML(operation.description || "—")}</td>
            <td>${escapeHTML(operation.materialCount)}</td>
            <td>${escapeHTML(status)}</td>
        `;

        tbody.appendChild(row);
    });
}

// WORKSHOPS REPORT
function renderWorkshopsReport(data) {
    const tbody = document.getElementById("workshopsReportBody");

    tbody.innerHTML = "";

    workshops.forEach((workshop) => {
        const workshopOperations = data.filter(
            (operation) =>
                String(operation.workshopId) === String(workshop.id)
        );

        if (workshopOperations.length === 0) return;

        const completed = workshopOperations.filter(
            (operation) => operation.status === "Completed"
        ).length;

        const pending = workshopOperations.filter(
            (operation) => operation.status === "Pending"
        ).length;

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(workshop.name)}</td>
            <td>${escapeHTML(workshop.location || "—")}</td>
            <td>${workshopOperations.length}</td>
            <td>${completed}</td>
            <td>${pending}</td>
        `;

        tbody.appendChild(row);
    });

    if (!tbody.children.length) {
        tbody.innerHTML = emptyReportMessage();
    }
}

// SUPPLIERS REPORT
function renderSuppliersReport(data) {
    const tbody = document.getElementById("suppliersReportBody");

    tbody.innerHTML = "";

    const supplierTotals = {};

    data.forEach((operation) => {
        (operation.items || []).forEach((item) => {
            const key = `${item.supplierId}-${item.productId}-${item.currency}`;

            if (!supplierTotals[key]) {
                supplierTotals[key] = {
                    supplierId: item.supplierId,
                    productId: item.productId,
                    quantity: 0,
                    total: 0,
                    currency: item.currency
                };
            }

            supplierTotals[key].quantity += Number(item.quantity);
            supplierTotals[key].total +=
                Number(item.quantity) * Number(item.price);
        });
    });

    Object.values(supplierTotals).forEach((item) => {
        const supplier = suppliers.find(
            (supplier) => String(supplier.id) === String(item.supplierId)
        );

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(supplier?.name || "—")}</td>
            <td>${escapeHTML(item.productName || item.productId)}</td>
            <td>${escapeHTML(item.quantity)}</td>
            <td>${formatNumber(item.total)}</td>
            <td>${escapeHTML(item.currency)}</td>
        `;

        tbody.appendChild(row);
    });

    if (!tbody.children.length) {
        tbody.innerHTML = emptyReportMessage();
    }
}

// EXPENSE SUMMARY
function calculateExpenses(data) {
    let totalUSD = 0;
    let totalLBP = 0;

    data.forEach((operation) => {
        (operation.items || []).forEach((item) => {
            const total = Number(item.quantity) * Number(item.price);

            if (item.currency === "USD") totalUSD += total;
            if (item.currency === "LBP") totalLBP += total;
        });
    });

    document.getElementById("totalUSD").textContent =
        formatNumber(totalUSD);

    document.getElementById("totalLBP").textContent =
        formatNumber(totalLBP);
}

// FORMAT NUMBERS
function formatNumber(value) {
    return Number(value).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

// SAFE HTML
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

// EXPORT
exportBtn.addEventListener("click", () => {
    alert(getTranslations().exportNotAvailable);
});

 // Logout
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            const confirmLogout = confirm("Are you sure you want to log out?");

            if (confirmLogout) {
                localStorage.removeItem("loggedInUser");
                window.location.href = "index.html";
            }
        });
    }

// INITIAL DISPLAY
updateReports();
