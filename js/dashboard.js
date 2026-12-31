
// ==========================================
// DASHBOARD
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

    // ==========================================
    // ELEMENTS
    // ==========================================

    const currentDate = document.getElementById("currentDate");

    const totalWorkshopsElement = document.getElementById("totalWorkshops");
    const activeWorkshopsElement = document.getElementById("activeWorkshops");
    const pendingReportsElement = document.getElementById("pendingReports");
    const totalExpensesElement = document.getElementById("totalExpenses");

    const recentOperationsElement = document.getElementById("recentOperations");
    const workshopOverviewElement = document.getElementById("workshopOverview");

    const receivedReportsElement = document.getElementById("receivedReports");
    const processedReportsElement = document.getElementById("processedReports");
    const reportsNeedingReviewElement = document.getElementById("reportsNeedingReview");

    const logoutBtn = document.getElementById("logoutBtn");

    const language = localStorage.getItem("systemLanguage") || "en";

    const locale = language === "fr" ? "fr-FR" : "en-GB";

    // ==========================================
    // CURRENT DATE
    // ==========================================

    if (currentDate) {
        currentDate.textContent = new Date().toLocaleDateString(locale, {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    // ==========================================
    // LOGOUT
    // ==========================================

    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            const confirmLogout = confirm("Are you sure you want to log out?");

            if (confirmLogout) {
                localStorage.removeItem("loggedInUser");
                window.location.href = "index.html";
            }
        });
    }

    // ==========================================
    // HELPERS
    // ==========================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function getRelation(value) {
        if (Array.isArray(value)) {
            return value[0] || null;
        }

        return value || null;
    }

    function formatDate(date) {
        if (!date) return "—";

        const parsedDate = new Date(date + "T00:00:00");

        if (Number.isNaN(parsedDate.getTime())) {
            return escapeHTML(date);
        }

        return parsedDate.toLocaleDateString(locale, {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    function getOperationTotal(items = []) {
        const totals = {};

        items.forEach(item => {
            const currency = item.currency || "";
            const quantity = Number(item.quantity) || 0;
            const unitPrice = Number(item.unit_price) || 0;

            totals[currency] = (totals[currency] || 0) + quantity * unitPrice;
        });

        return Object.entries(totals)
            .map(([currency, amount]) => {
                return `${escapeHTML(currency)} ${amount.toLocaleString(locale, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                })}`.trim();
            })
            .join(" / ") || "—";
    }

    function getOperationSuppliers(items = []) {
        const names = [...new Set(
            items
                .map(item => getRelation(item.suppliers)?.name)
                .filter(Boolean)
        )];

        return names.length
            ? names.map(escapeHTML).join(", ")
            : "—";
    }

    function getOperationDescription(operation) {
        if (operation.description) {
            return escapeHTML(operation.description);
        }

        const products = [...new Set(
            (operation.operation_items || [])
                .map(item => getRelation(item.products)?.name)
                .filter(Boolean)
        )];

        return products.length
            ? products.map(escapeHTML).join(", ")
            : "—";
    }

    function getStatusClass(status) {
        const normalized = String(status || "").toLowerCase();

        if (
            normalized.includes("complete") ||
            normalized.includes("finish") ||
            normalized.includes("closed")
        ) {
            return "completed";
        }

        if (
            normalized.includes("progress") ||
            normalized.includes("active") ||
            normalized.includes("ongoing")
        ) {
            return "active";
        }

        if (
            normalized.includes("pending") ||
            normalized.includes("waiting")
        ) {
            return "pending";
        }

        return "default";
    }

    // ==========================================
    // LOAD WORKSHOPS
    // ==========================================

    async function loadWorkshops() {

        const { data, error } = await supabaseClient
            .from("workshops")
            .select("id, name, location, start_date, expected_end_date, status")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Error loading workshops:", error);

            if (totalWorkshopsElement) {
                totalWorkshopsElement.textContent = "!";
            }

            if (activeWorkshopsElement) {
                activeWorkshopsElement.textContent = "!";
            }

            if (workshopOverviewElement) {
                workshopOverviewElement.textContent = "Could not load workshops.";
            }

            return;
        }

        const workshops = data || [];

        // Total workshops
        if (totalWorkshopsElement) {
            totalWorkshopsElement.textContent = workshops.length;
        }

        // Active workshops
        const activeStatuses = [
            "active",
            "in progress",
            "in_progress",
            "ongoing"
        ];

        const activeWorkshops = workshops.filter(workshop => {
            return activeStatuses.includes(
                String(workshop.status || "").trim().toLowerCase()
            );
        });

        if (activeWorkshopsElement) {
            activeWorkshopsElement.textContent = activeWorkshops.length;
        }

        // Workshop overview
        if (workshopOverviewElement) {

            if (workshops.length === 0) {
                workshopOverviewElement.textContent = "No workshops available.";
                workshopOverviewElement.classList.add("empty-state");
                return;
            }

            workshopOverviewElement.classList.remove("empty-state");

            workshopOverviewElement.innerHTML = workshops
                .slice(0, 5)
                .map(workshop => {

                    const status = workshop.status || "Not specified";
                    const statusClass = getStatusClass(status);

                    return `
                        <div class="workshop-overview-item">
                            <div>
                                <strong>${escapeHTML(workshop.name)}</strong>
                                <p>${escapeHTML(workshop.location || "No location")}</p>
                            </div>

                            <span class="status-badge ${statusClass}">
                                ${escapeHTML(status)}
                            </span>
                        </div>
                    `;
                })
                .join("");
        }

        return workshops;
    }

    // ==========================================
    // LOAD RECENT OPERATIONS
    // ==========================================

    async function loadRecentOperations() {

        const { data, error } = await supabaseClient
            .from("operations")
            .select(`
                id,
                workshop_id,
                date,
                location,
                description,
                status,
                created_at,
                workshops (
                    name
                ),
                operation_items (
                    quantity,
                    unit,
                    unit_price,
                    currency,
                    suppliers (
                        name
                    ),
                    products (
                        name
                    )
                )
            `)
            .order("date", { ascending: false })
            .limit(10);

        if (error) {
            console.error("Error loading recent operations:", error);

            if (recentOperationsElement) {
                recentOperationsElement.innerHTML = `
                    <tr>
                        <td colspan="5" class="empty-state">
                            Could not load operations.
                        </td>
                    </tr>
                `;
            }

            return;
        }

        const operations = data || [];

        if (!recentOperationsElement) return;

        if (operations.length === 0) {
            recentOperationsElement.innerHTML = `
                <tr>
                    <td colspan="5" class="empty-state">
                        No operations available.
                    </td>
                </tr>
            `;

            return;
        }

        recentOperationsElement.innerHTML = operations.map(operation => {

            const workshop = getRelation(operation.workshops);
            const items = operation.operation_items || [];

            const workshopName = workshop?.name || "—";
            const suppliers = getOperationSuppliers(items);
            const description = getOperationDescription(operation);
            const amount = getOperationTotal(items);

            const status = operation.status || "Not specified";
            const statusClass = getStatusClass(status);

            return `
                <tr>
                    <td>${escapeHTML(workshopName)}</td>
                    <td>${suppliers}</td>
                    <td>${description}</td>
                    <td>${amount}</td>
                    <td>
                        <span class="status-badge ${statusClass}">
                            ${escapeHTML(status)}
                        </span>
                    </td>
                </tr>
            `;

        }).join("");
    }

    // ==========================================
    // LOAD CURRENT MONTH EXPENSES
    // ==========================================

    async function loadMonthlyExpenses() {

        const now = new Date();

        const firstDay = new Date(
            now.getFullYear(),
            now.getMonth(),
            1
        );

        const nextMonth = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            1
        );

        function toDateString(date) {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, "0");
            const day = String(date.getDate()).padStart(2, "0");

            return `${year}-${month}-${day}`;
        }

        const { data, error } = await supabaseClient
            .from("operations")
            .select(`
                id,
                operation_items (
                    quantity,
                    unit_price,
                    currency
                )
            `)
            .gte("date", toDateString(firstDay))
            .lt("date", toDateString(nextMonth));

        if (error) {
            console.error("Error loading monthly expenses:", error);

            if (totalExpensesElement) {
                totalExpensesElement.textContent = "!";
            }

            return;
        }

        // Keep currencies separate to avoid adding different currencies together.
        const totals = {};

        (data || []).forEach(operation => {

            (operation.operation_items || []).forEach(item => {

                const currency = item.currency || "Unspecified";
                const quantity = Number(item.quantity) || 0;
                const unitPrice = Number(item.unit_price) || 0;

                totals[currency] = (totals[currency] || 0)
                    + quantity * unitPrice;
            });
        });

        if (totalExpensesElement) {

            const formattedTotals = Object.entries(totals)
                .map(([currency, amount]) => {

                    return `${escapeHTML(currency)} ${amount.toLocaleString(locale, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    })}`;
                });

            totalExpensesElement.textContent =
                formattedTotals.length > 0
                    ? formattedTotals.join(" / ")
                    : "0.00";
        }
    }

    // ==========================================
    // WHATSAPP REPORT COUNTERS
    // ==========================================

    // No WhatsApp reports table has been confirmed yet.
    // Keep these values as unavailable instead of displaying
    // misleading numbers.

    if (pendingReportsElement) {
        pendingReportsElement.textContent = "—";
    }

    if (receivedReportsElement) {
        receivedReportsElement.textContent = "—";
    }

    if (processedReportsElement) {
        processedReportsElement.textContent = "—";
    }

    if (reportsNeedingReviewElement) {
        reportsNeedingReviewElement.textContent = "—";
    }

    // ==========================================
    // INITIALIZE DASHBOARD
    // ==========================================

    if (typeof supabaseClient === "undefined") {
        console.error("Supabase client is not initialized.");
        return;
    }

    console.log("Loading dashboard data...");

    try {

        await Promise.all([
            loadWorkshops(),
            loadRecentOperations(),
            loadMonthlyExpenses()
        ]);

        console.log("Dashboard data loading finished.");

    } catch (error) {
        console.error("Dashboard initialization error:", error);
    }

});
