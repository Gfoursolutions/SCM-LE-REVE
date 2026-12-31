
// ======================================
// LA REVE - SUPPLIERS MANAGEMENT
// ======================================

const supplierModal = document.getElementById("supplierModal");

const addSupplierBtn = document.getElementById("addSupplierBtn");
const closeModalBtn = document.getElementById("closeModal");
const cancelModalBtn = document.getElementById("cancelModal");

const supplierForm = document.getElementById("supplierForm");
const searchInput = document.getElementById("searchSupplier");
const suppliersTableBody = document.getElementById("suppliersTableBody");

const logoutBtn = document.getElementById("logoutBtn");

const supplierIdInput = document.getElementById("supplierId");
const supplierNameInput = document.getElementById("supplierName");
const contactPersonInput = document.getElementById("contactPerson");
const phoneNumberInput = document.getElementById("phoneNumber");
const emailInput = document.getElementById("email");
const addressInput = document.getElementById("address");
const supplierNotesInput = document.getElementById("supplierNotes");

let suppliers = [];

// CURRENT USER / PERMISSIONS
const supplierCurrentUser = JSON.parse(
    localStorage.getItem("loggedInUser") || "{}"
);

const isSupplierOwner =
    String(supplierCurrentUser.role || "").toLowerCase() === "owner";

// TRANSLATIONS
function getTranslations() {
    const language = localStorage.getItem("systemLanguage") || "en";
    return translations[language] || translations.en;
}

// ======================================
// OPEN ADD SUPPLIER MODAL
// ======================================

addSupplierBtn.addEventListener("click", () => {
    supplierForm.reset();
    supplierIdInput.value = "";

    const t = getTranslations();

    document.getElementById("modalTitle").textContent = t.addSupplier;

    supplierModal.classList.add("show");
});

// ======================================
// CLOSE MODAL
// ======================================

function closeSupplierModal() {
    supplierModal.classList.remove("show");
}

closeModalBtn.addEventListener("click", closeSupplierModal);
cancelModalBtn.addEventListener("click", closeSupplierModal);

supplierModal.addEventListener("click", (event) => {
    if (event.target === supplierModal) {
        closeSupplierModal();
    }
});

// ======================================
// ESCAPE HTML
// ======================================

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

// ======================================
// LOAD SUPPLIERS FROM SUPABASE
// ======================================

async function loadSuppliers() {
    suppliersTableBody.innerHTML = `
        <tr>
            <td colspan="6" class="empty-state">Loading suppliers...</td>
        </tr>
    `;

    const { data, error } = await supabaseClient
        .from("suppliers")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Error loading suppliers:", error);

        suppliersTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Could not load suppliers.
                </td>
            </tr>
        `;

        alert("Could not load suppliers: " + error.message);
        return;
    }

    suppliers = data || [];
    renderSuppliers();
}

// ======================================
// DISPLAY SUPPLIERS
// ======================================

function renderSuppliers(data = suppliers) {
    const t = getTranslations();

    suppliersTableBody.innerHTML = "";

    if (data.length === 0) {
        suppliersTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    ${escapeHTML(t.noSuppliers || "No suppliers added yet.")}
                </td>
            </tr>
        `;
        return;
    }

    data.forEach((supplier) => {
        const row = document.createElement("tr");

        let actionButtons = "";

        if (isSupplierOwner) {
            actionButtons = `
               <div class="action-buttons">
    <button
        type="button"
        class="action-btn edit-btn"
        data-id="${escapeHTML(supplier.id)}">
        ${escapeHTML(t.edit || "Edit")}
    </button>

    <button
        type="button"
        class="action-btn delete-btn"
        data-id="${escapeHTML(supplier.id)}">
        ${escapeHTML(t.delete || "Delete")}
    </button>
</div>
            `;
        }

        row.innerHTML = `
            <td>${escapeHTML(supplier.name)}</td>
            <td>${escapeHTML(supplier.contact_person)}</td>
            <td>${escapeHTML(supplier.phone)}</td>
            <td>${escapeHTML(supplier.email)}</td>
            <td>${escapeHTML(supplier.address)}</td>
            <td>${actionButtons}</td>
        `;

        suppliersTableBody.appendChild(row);
    });
}

// ======================================
// SEARCH SUPPLIERS
// ======================================

searchInput.addEventListener("input", () => {
    const searchValue = searchInput.value.toLowerCase().trim();

    const filteredSuppliers = suppliers.filter((supplier) =>
        [
            supplier.name,
            supplier.contact_person,
            supplier.phone,
            supplier.email,
            supplier.address
        ]
            .some(value =>
                String(value || "").toLowerCase().includes(searchValue)
            )
    );

    renderSuppliers(filteredSuppliers);
});

// ======================================
// ADD / UPDATE SUPPLIER
// ======================================

supplierForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!isSupplierOwner) {
        alert("You do not have permission to modify suppliers.");
        return;
    }

    const supplierId = supplierIdInput.value;

    const supplierData = {
        name: supplierNameInput.value.trim(),
        contact_person: contactPersonInput.value.trim(),
        phone: phoneNumberInput.value.trim(),
        email: emailInput.value.trim(),
        address: addressInput.value.trim(),
        notes: supplierNotesInput.value.trim()
    };

    if (!supplierData.name) {
        alert("Please enter the supplier name.");
        return;
    }

    const saveButton = supplierForm.querySelector(
        'button[type="submit"]'
    );

    saveButton.disabled = true;

    let result;

    if (supplierId) {
        // UPDATE EXISTING SUPPLIER
        result = await supabaseClient
            .from("suppliers")
            .update(supplierData)
            .eq("id", supplierId);
    } else {
        // ADD NEW SUPPLIER
        result = await supabaseClient
            .from("suppliers")
            .insert([supplierData]);
    }

    saveButton.disabled = false;

    if (result.error) {
        console.error("Error saving supplier:", result.error);
        alert("Could not save supplier: " + result.error.message);
        return;
    }

    closeSupplierModal();
    supplierForm.reset();

    await loadSuppliers();
});

// ======================================
// EDIT / DELETE BUTTONS
// ======================================

suppliersTableBody.addEventListener("click", async (event) => {
    const editButton = event.target.closest(".edit-btn");
    const deleteButton = event.target.closest(".delete-btn");

    if (!isSupplierOwner) return;

    // EDIT SUPPLIER
    if (editButton) {
        const supplier = suppliers.find(
            item => item.id === editButton.dataset.id
        );

        if (!supplier) return;

        supplierForm.reset();

        supplierIdInput.value = supplier.id;
        supplierNameInput.value = supplier.name || "";
        contactPersonInput.value = supplier.contact_person || "";
        phoneNumberInput.value = supplier.phone || "";
        emailInput.value = supplier.email || "";
        addressInput.value = supplier.address || "";
        supplierNotesInput.value = supplier.notes || "";

        const t = getTranslations();

        document.getElementById("modalTitle").textContent =
            t.editSupplier || "Edit Supplier";

        supplierModal.classList.add("show");
    }

    // DELETE SUPPLIER
    if (deleteButton) {
        const supplier = suppliers.find(
            item => item.id === deleteButton.dataset.id
        );

        if (!supplier) return;

        const confirmed = confirm(
            `Are you sure you want to delete ${supplier.name}?`
        );

        if (!confirmed) return;

        const { error } = await supabaseClient
            .from("suppliers")
            .delete()
            .eq("id", supplier.id);

        if (error) {
            console.error("Error deleting supplier:", error);
            alert("Could not delete supplier: " + error.message);
            return;
        }

        await loadSuppliers();
    }
});

// ======================================
// LOGOUT
// ======================================

if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
        const confirmed = confirm("Are you sure you want to log out?");

        if (confirmed) {
            localStorage.removeItem("loggedInUser");
            window.location.href = "index.html";
        }
    });
}

// ======================================
// INITIALIZE PAGE
// ======================================

if (!isSupplierOwner) {
    addSupplierBtn.style.display = "none";
}

loadSuppliers();
