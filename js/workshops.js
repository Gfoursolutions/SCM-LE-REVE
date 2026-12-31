
// ======================================
// WORKSHOPS MANAGEMENT - SUPABASE
// ======================================

(() => {

// ======================================
// ELEMENTS
// ======================================

const workshopModal = document.getElementById("workshopModal");

const addWorkshopBtn = document.getElementById("addWorkshopBtn");
const closeModalBtn = document.getElementById("closeModal");
const cancelModalBtn = document.getElementById("cancelModal");

const workshopForm = document.getElementById("workshopForm");

const supplierMaterialsContainer = document.getElementById(
    "supplierMaterialsContainer"
);

const addSupplierBtn = document.getElementById("addSupplierBtn");

const workshopsTableBody = document.getElementById("workshopsTableBody");
const searchInput = document.getElementById("searchWorkshop");
const statusFilter = document.getElementById("statusFilter");

let workshops = [];
let suppliers = [];
let products = [];
let productSuppliers = [];

const workshopCurrentUser = JSON.parse(
    localStorage.getItem("loggedInUser") || "{}"
);

const workshopIsOwner = workshopCurrentUser.role === "owner";


// ======================================
// TRANSLATIONS
// ======================================

function getTranslations() {
    const language = localStorage.getItem("systemLanguage") || "en";
    return translations[language] || translations.en;
}


// ======================================
// SAFE HTML
// ======================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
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


// ======================================
// LOAD SUPPLIERS, PRODUCTS AND LINKS
// ======================================

async function loadSupplierMaterialOptions() {

    const [
        suppliersResult,
        productsResult,
        relationshipsResult
    ] = await Promise.all([

        supabaseClient
            .from("suppliers")
            .select("id, name")
            .order("name"),

        supabaseClient
            .from("products")
            .select("id, name, unit")
            .order("name"),

        supabaseClient
            .from("product_suppliers")
            .select("supplier_id, product_id")

    ]);

    if (suppliersResult.error) {
        console.error(
            "Error loading suppliers:",
            suppliersResult.error
        );
        alert("Could not load suppliers: " + suppliersResult.error.message);
        return;
    }

    if (productsResult.error) {
        console.error(
            "Error loading products:",
            productsResult.error
        );
        alert("Could not load materials: " + productsResult.error.message);
        return;
    }

    if (relationshipsResult.error) {
        console.error(
            "Error loading product suppliers:",
            relationshipsResult.error
        );
        alert(
            "Could not load supplier-material relationships: " +
            relationshipsResult.error.message
        );
        return;
    }

    suppliers = suppliersResult.data || [];
    products = productsResult.data || [];
    productSuppliers = relationshipsResult.data || [];

    console.log("Suppliers loaded:", suppliers);
    console.log("Products loaded:", products);
    console.log("Supplier-material relationships loaded:", productSuppliers);
}


// ======================================
// LOAD WORKSHOPS
// ======================================

async function loadWorkshops() {

    workshopsTableBody.innerHTML = `
        <tr>
            <td colspan="6" class="empty-state">Loading...</td>
        </tr>
    `;

    const { data, error } = await supabaseClient
        .from("workshops")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {

        console.error("Error loading workshops:", error);

        workshopsTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    ${escapeHTML(error.message)}
                </td>
            </tr>
        `;

        return;
    }

    workshops = data || [];

    renderWorkshops();
    updateWorkshopStatistics();
}


// ======================================
// DISPLAY WORKSHOPS
// ======================================

function renderWorkshops(data = workshops) {

    const t = getTranslations();

    workshopsTableBody.innerHTML = "";

    if (data.length === 0) {

        workshopsTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    ${escapeHTML(t.noWorkshopsAvailable)}
                </td>
            </tr>
        `;

        return;
    }

    data.forEach(workshop => {

        const row = document.createElement("tr");

        const statusClass = (workshop.status || "")
            .toLowerCase()
            .replace(/\s+/g, "-");

        row.innerHTML = `
            <td>${escapeHTML(workshop.name)}</td>

            <td>${escapeHTML(workshop.location)}</td>

            <td>${escapeHTML(workshop.start_date || "—")}</td>

            <td>${escapeHTML(workshop.expected_end_date || "—")}</td>

            <td>
                <span class="status-badge ${escapeHTML(statusClass)}">
                    ${escapeHTML(getStatusTranslation(workshop.status))}
                </span>
            </td>

            <td>
                ${
                    workshopIsOwner
                        ? `
                            <button
                                type="button"
                                class="action-btn edit-btn"
                                data-action="edit"
                                data-id="${escapeHTML(workshop.id)}"
                            >
                                ${escapeHTML(t.edit)}
                            </button>

                            <button
                                type="button"
                                class="action-btn delete-btn"
                                data-action="delete"
                                data-id="${escapeHTML(workshop.id)}"
                            >
                                ${escapeHTML(t.delete)}
                            </button>
                        `
                        : "—"
                }
            </td>
        `;

        workshopsTableBody.appendChild(row);
    });
}


// ======================================
// STATUS TRANSLATION
// ======================================

function getStatusTranslation(status) {

    const t = getTranslations();

    const statusTranslations = {
        "Active": t.active,
        "On Hold": t.onHold,
        "Completed": t.completed
    };

    return statusTranslations[status] || status;
}


// ======================================
// WORKSHOP STATISTICS
// ======================================

function updateWorkshopStatistics() {

    document.getElementById("totalWorkshops").textContent =
        workshops.length;

    document.getElementById("activeWorkshops").textContent =
        workshops.filter(w => w.status === "Active").length;

    document.getElementById("onHoldWorkshops").textContent =
        workshops.filter(w => w.status === "On Hold").length;

    document.getElementById("completedWorkshops").textContent =
        workshops.filter(w => w.status === "Completed").length;
}


// ======================================
// OPEN ADD WORKSHOP MODAL
// ======================================

addWorkshopBtn.addEventListener("click", async () => {

    if (!workshopIsOwner) return;

    // Refresh supplier and material options before opening.
    await loadSupplierMaterialOptions();

    workshopForm.reset();

    document.getElementById("workshopId").value = "";

    const t = getTranslations();

    document.getElementById("modalTitle").textContent =
        t.addWorkshop;

    supplierMaterialsContainer.innerHTML = "";

    workshopModal.classList.add("show");
});


// ======================================
// GET MATERIALS FOR SELECTED SUPPLIER
// ======================================

function getProductsForSupplier(supplierId) {

    const linkedProductIds = productSuppliers
        .filter(link => link.supplier_id === supplierId)
        .map(link => link.product_id);

    return products.filter(product =>
        linkedProductIds.includes(product.id)
    );
}


// ======================================
// POPULATE MATERIAL DROPDOWN
// ======================================

function populateMaterialDropdown(materialSelect, supplierId) {

    const t = getTranslations();

    materialSelect.innerHTML = `
        <option value="">${escapeHTML(t.selectMaterial || "Select Material")}</option>
    `;

    if (!supplierId) {
        return;
    }

    const availableProducts = getProductsForSupplier(supplierId);

    if (availableProducts.length === 0) {

        const option = document.createElement("option");

        option.value = "";
        option.textContent = "No materials linked to this supplier";

        materialSelect.appendChild(option);

        return;
    }

    availableProducts.forEach(product => {

        const option = document.createElement("option");

        option.value = product.id;
        option.textContent = product.name;

        materialSelect.appendChild(option);
    });
}


// ======================================
// ADD SUPPLIER AND MATERIAL ROW
// ======================================

function addSupplierMaterialRow() {

    const t = getTranslations();

    const row = document.createElement("div");

    row.className = "supplier-material-row";

    row.innerHTML = `
        <div class="supplier-material-fields">

            <div class="form-group">

                <label>${escapeHTML(t.supplier || "Supplier")}</label>

                <select class="supplier-select">

                    <option value="">
                        ${escapeHTML(t.selectSupplier || "Select Supplier")}
                    </option>

                </select>

            </div>

            <div class="form-group">

                <label>${escapeHTML(t.material || "Material")}</label>

                <select class="material-select" disabled>

                    <option value="">
                        ${escapeHTML(t.selectMaterial || "Select Material")}
                    </option>

                </select>

            </div>

            <button type="button" class="remove-supplier-btn">
                ${escapeHTML(t.remove || "Remove")}
            </button>

        </div>
    `;

    const supplierSelect = row.querySelector(".supplier-select");
    const materialSelect = row.querySelector(".material-select");

    // Populate saved suppliers.
    suppliers.forEach(supplier => {

        const option = document.createElement("option");

        option.value = supplier.id;
        option.textContent = supplier.name;

        supplierSelect.appendChild(option);
    });

    // When supplier changes, show only its linked materials.
    supplierSelect.addEventListener("change", () => {

        materialSelect.disabled = !supplierSelect.value;

        populateMaterialDropdown(
            materialSelect,
            supplierSelect.value
        );
    });

    // Remove row.
    row.querySelector(".remove-supplier-btn").addEventListener("click", () => {
        row.remove();
    });

    supplierMaterialsContainer.appendChild(row);
}


addSupplierBtn.addEventListener("click", addSupplierMaterialRow);


// ======================================
// CLOSE MODAL
// ======================================

function closeWorkshopModal() {
    workshopModal.classList.remove("show");
}

closeModalBtn.addEventListener("click", closeWorkshopModal);
cancelModalBtn.addEventListener("click", closeWorkshopModal);

workshopModal.addEventListener("click", event => {

    if (event.target === workshopModal) {
        closeWorkshopModal();
    }
});


// ======================================
// ADD / UPDATE WORKSHOP
// ======================================

workshopForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (!workshopIsOwner) {
        alert("You do not have permission to manage workshops.");
        return;
    }

    const t = getTranslations();

    const workshopId = document.getElementById("workshopId").value;

    const workshopData = {

        name: document.getElementById("workshopName").value.trim(),

        location: document.getElementById("workshopLocation").value.trim(),

        start_date: document.getElementById("startDate").value || null,

        expected_end_date: document.getElementById("endDate").value || null,

        status: document.getElementById("workshopStatus").value,

        notes: document.getElementById("workshopNotes").value.trim()

    };

    if (!workshopData.name || !workshopData.location) {
        alert("Please enter the workshop name and location.");
        return;
    }

    const saveButton = workshopForm.querySelector(
        'button[type="submit"]'
    );

    saveButton.disabled = true;

    try {

        let result;

        if (workshopId) {

            result = await supabaseClient
                .from("workshops")
                .update(workshopData)
                .eq("id", workshopId);

        } else {

            result = await supabaseClient
                .from("workshops")
                .insert([workshopData]);

        }

        if (result.error) {
            throw result.error;
        }

        closeWorkshopModal();

        await loadWorkshops();

        alert(t.savedSuccessfully || "Workshop saved successfully!");

    } catch (error) {

        console.error("Error saving workshop:", error);

        alert("Could not save workshop: " + error.message);

    } finally {

        saveButton.disabled = false;
    }
});


// ======================================
// EDIT / DELETE WORKSHOPS
// ======================================

workshopsTableBody.addEventListener("click", async event => {

    const button = event.target.closest("button[data-action]");

    if (!button || !workshopIsOwner) return;

    const workshopId = button.dataset.id;

    const workshop = workshops.find(w => w.id === workshopId);

    if (!workshop) return;

    const action = button.dataset.action;

    if (action === "edit") {

        workshopForm.reset();

        document.getElementById("workshopId").value = workshop.id;

        document.getElementById("workshopName").value =
            workshop.name || "";

        document.getElementById("workshopLocation").value =
            workshop.location || "";

        document.getElementById("startDate").value =
            workshop.start_date || "";

        document.getElementById("endDate").value =
            workshop.expected_end_date || "";

        document.getElementById("workshopStatus").value =
            workshop.status || "Active";

        document.getElementById("workshopNotes").value =
            workshop.notes || "";

        supplierMaterialsContainer.innerHTML = "";

        document.getElementById("modalTitle").textContent =
            getTranslations().editWorkshop || "Edit Workshop";

        workshopModal.classList.add("show");
    }

    if (action === "delete") {

        const t = getTranslations();

        const confirmed = confirm(
            t.confirmDeleteWorkshop ||
            "Are you sure you want to delete this workshop?"
        );

        if (!confirmed) return;

        button.disabled = true;

        const { error } = await supabaseClient
            .from("workshops")
            .delete()
            .eq("id", workshopId);

        if (error) {

            console.error("Error deleting workshop:", error);

            alert("Could not delete workshop: " + error.message);

            button.disabled = false;

            return;
        }

        await loadWorkshops();
    }
});


// ======================================
// SEARCH WORKSHOPS
// ======================================

function filterWorkshops() {

    const searchValue = searchInput.value.toLowerCase().trim();

    const selectedStatus = statusFilter.value;

    const filtered = workshops.filter(workshop => {

        const matchesSearch =
            (workshop.name || "").toLowerCase().includes(searchValue) ||
            (workshop.location || "").toLowerCase().includes(searchValue);

        const matchesStatus =
            !selectedStatus || workshop.status === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    renderWorkshops(filtered);
}

searchInput.addEventListener("input", filterWorkshops);
statusFilter.addEventListener("change", filterWorkshops);


// ======================================
// LOGOUT
// ======================================

const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {

    logoutBtn.addEventListener("click", () => {

        if (confirm("Are you sure you want to log out?")) {

            localStorage.removeItem("loggedInUser");

            window.location.href = "index.html";
        }
    });
}


// ======================================
// INITIALIZE
// ======================================

async function initializeWorkshopsPage() {

    await Promise.all([
        loadSupplierMaterialOptions(),
        loadWorkshops()
    ]);

}

initializeWorkshopsPage();

})();
