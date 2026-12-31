
// ================================================
// OPERATIONS PAGE - SUPABASE INTEGRATION
// ================================================

(() => {
    "use strict";

    // --------------------------------------------
    // ELEMENTS
    // --------------------------------------------

    const operationModal = document.getElementById("operationModal");
    const addOperationBtn = document.getElementById("addOperationBtn");
    const closeModalBtn = document.getElementById("closeModal");
    const cancelModalBtn = document.getElementById("cancelModal");

    const operationForm = document.getElementById("operationForm");
    const operationIdInput = document.getElementById("operationId");
    const modalTitle = document.getElementById("modalTitle");

    const workshopSelect = document.getElementById("operationWorkshop");
    const dateInput = document.getElementById("operationDate");
    const locationInput = document.getElementById("operationLocation");
    const statusSelect = document.getElementById("operationStatus");
    const descriptionInput = document.getElementById("operationDescription");

    const itemsContainer = document.getElementById("operationItemsContainer");
    const addItemBtn = document.getElementById("addOperationItemBtn");

    const tableBody = document.getElementById("operationsTableBody");
    const searchInput = document.getElementById("searchOperation");
    const saveBtn = document.getElementById("saveOperationBtn");

    // --------------------------------------------
    // DATA
    // --------------------------------------------

    let workshops = [];
    let suppliers = [];
    let products = [];
    let productSupplierLinks = [];
    let operations = [];
    let operationItems = [];

    // --------------------------------------------
    // SUPABASE CHECK
    // --------------------------------------------

    function getSupabase() {
        if (typeof supabaseClient === "undefined" || !supabaseClient) {
            throw new Error(
                "Supabase client is not initialized. Check the supabase.js file path and script order."
            );
        }

        return supabaseClient;
    }

    // --------------------------------------------
    // HELPERS
    // --------------------------------------------

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function showError(message) {
        console.error(message);
        alert(message);
    }

    function today() {
        const date = new Date();
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function getWorkshopName(id) {
        const workshop = workshops.find(item => item.id === id);
        return workshop ? workshop.name : "Unknown workshop";
    }

    function getSupplierName(id) {
        const supplier = suppliers.find(item => item.id === id);
        return supplier ? supplier.name : "Unknown supplier";
    }

    function getProductName(id) {
        const product = products.find(item => item.id === id);
        return product ? product.name : "Unknown product";
    }

    function openModal() {
        operationModal.classList.add("active");
    }

    function closeModal() {
        operationModal.classList.remove("active");
        operationForm.reset();
        operationIdInput.value = "";
        itemsContainer.innerHTML = "";
        modalTitle.textContent = "Add Operation";
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Operation";
    }

    // --------------------------------------------
    // LOAD WORKSHOPS
    // --------------------------------------------

    async function loadWorkshops() {
        const { data, error } = await getSupabase()
            .from("workshops")
            .select("id, name")
            .order("name");

        if (error) throw new Error("Could not load workshops: " + error.message);

        workshops = data || [];

        workshopSelect.innerHTML = '<option value="">Select Workshop</option>';

        workshops.forEach(workshop => {
            const option = document.createElement("option");
            option.value = workshop.id;
            option.textContent = workshop.name;
            workshopSelect.appendChild(option);
        });

        if (workshops.length === 0) {
            workshopSelect.innerHTML =
                '<option value="">No workshops available</option>';
        }
    }

    // --------------------------------------------
    // LOAD SUPPLIERS
    // --------------------------------------------

    async function loadSuppliers() {
        const { data, error } = await getSupabase()
            .from("suppliers")
            .select("id, name")
            .order("name");

        if (error) throw new Error("Could not load suppliers: " + error.message);

        suppliers = data || [];
    }

    // --------------------------------------------
    // LOAD PRODUCTS
    // --------------------------------------------

    async function loadProducts() {
        const { data, error } = await getSupabase()
            .from("products")
            .select("id, name, unit")
            .order("name");

        if (error) throw new Error("Could not load products: " + error.message);

        products = data || [];
    }

    // --------------------------------------------
    // LOAD PRODUCT-SUPPLIER LINKS
    // --------------------------------------------

    async function loadProductSupplierLinks() {
        const { data, error } = await getSupabase()
            .from("product_suppliers")
            .select("supplier_id, product_id");

        if (error) {
            console.warn(
                "Could not load product_suppliers. Product filtering will be disabled:",
                error.message
            );

            productSupplierLinks = [];
            return;
        }

        productSupplierLinks = data || [];
    }

    // --------------------------------------------
    // LOAD OPERATIONS AND THEIR MATERIALS
    // --------------------------------------------

    async function loadOperations() {
        const client = getSupabase();

        const { data: operationData, error: operationError } = await client
            .from("operations")
            .select("id, workshop_id, date, location, description, status, created_at")
            .order("date", { ascending: false });

        if (operationError) {
            throw new Error("Could not load operations: " + operationError.message);
        }

        operations = operationData || [];

        const { data: itemData, error: itemError } = await client
            .from("operation_items")
            .select("id, operation_id, supplier_id, product_id, quantity, unit, unit_price, currency");

        if (itemError) {
            throw new Error("Could not load operation materials: " + itemError.message);
        }

        operationItems = itemData || [];

        renderOperations();
    }

    // --------------------------------------------
    // RENDER OPERATIONS TABLE
    // --------------------------------------------

    function renderOperations() {
        const searchTerm = (searchInput.value || "").trim().toLowerCase();

        const filteredOperations = operations.filter(operation => {
            const workshopName = getWorkshopName(operation.workshop_id);

            const materials = operationItems
                .filter(item => item.operation_id === operation.id)
                .map(item => getProductName(item.product_id))
                .join(" ");

            const searchableText = [
                workshopName,
                operation.location,
                operation.description,
                operation.status,
                materials
            ].join(" ").toLowerCase();

            return searchableText.includes(searchTerm);
        });

        tableBody.innerHTML = "";

        if (filteredOperations.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        No operations found.
                    </td>
                </tr>
            `;
            return;
        }

        filteredOperations.forEach(operation => {
            const items = operationItems.filter(
                item => item.operation_id === operation.id
            );

            const materialNames = items.length
                ? items.map(item =>
                    `${escapeHTML(getProductName(item.product_id))} (${escapeHTML(item.quantity)} ${escapeHTML(item.unit || "")})`
                  ).join(", ")
                : "No materials";

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${escapeHTML(operation.date || "")}</td>
                <td>${escapeHTML(getWorkshopName(operation.workshop_id))}</td>
                <td>${escapeHTML(operation.location || "")}</td>
                <td>${escapeHTML(operation.description || "-")}</td>
                <td>${materialNames}</td>
                <td>${escapeHTML(operation.status || "")}</td>
               <td>
    <div class="action-buttons">
        <button
            type="button"
            class="action-btn edit-btn edit-operation-btn"
            data-id="${escapeHTML(operation.id)}">
            Edit
        </button>

        <button
            type="button"
            class="action-btn delete-btn delete-operation-btn"
            data-id="${escapeHTML(operation.id)}">
            Delete
        </button>
    </div>
</td>
            `;

            tableBody.appendChild(row);
        });
    }

    // --------------------------------------------
    // CREATE MATERIAL ROW
    // --------------------------------------------

    function addMaterialRow(item = {}) {
        const row = document.createElement("div");
        row.className = "operation-item-row";

        const supplierOptions = suppliers.map(supplier => `
            <option value="${escapeHTML(supplier.id)}"
                ${item.supplier_id === supplier.id ? "selected" : ""}>
                ${escapeHTML(supplier.name)}
            </option>
        `).join("");

        row.innerHTML = `
            <div class="form-grid">

                <div class="form-group">
                    <label>Supplier *</label>
                    <select class="item-supplier" required>
                        <option value="">Select Supplier</option>
                        ${supplierOptions}
                    </select>
                </div>

                <div class="form-group">
                    <label>Product *</label>
                    <select class="item-product" required>
                        <option value="">Select Product</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>Quantity *</label>
                    <input
                        type="number"
                        class="item-quantity"
                        min="0.001"
                        step="any"
                        value="${escapeHTML(item.quantity ?? "")}"
                        required
                    >
                </div>

                <div class="form-group">
                    <label>Unit</label>
                    <input
                        type="text"
                        class="item-unit"
                        value="${escapeHTML(item.unit ?? "")}"
                        placeholder="e.g. kg, bag, piece"
                    >
                </div>

                <div class="form-group">
                    <label>Unit Price</label>
                    <input
                        type="number"
                        class="item-price"
                        min="0"
                        step="any"
                        value="${escapeHTML(item.unit_price ?? "")}"
                    >
                </div>

                <div class="form-group">
                    <label>Currency</label>
                   <select class="item-currency">
    <option value="USD" ${item.currency === "USD" || !item.currency ? "selected" : ""}>USD ($)</option>
   
    <option value="XOF" ${item.currency === "XOF" ? "selected" : ""}>FCFA (XOF)</option>
</select>
                </div>

            </div>

            <button type="button" class="remove-operation-item-btn">
                Remove Material
            </button>
        `;

        itemsContainer.appendChild(row);

        const supplierSelect = row.querySelector(".item-supplier");
        const productSelect = row.querySelector(".item-product");
        const unitInput = row.querySelector(".item-unit");

        function updateProducts() {
            const supplierId = supplierSelect.value;

            let availableProducts = products;

            if (supplierId && productSupplierLinks.length > 0) {
                const linkedProductIds = productSupplierLinks
                    .filter(link => link.supplier_id === supplierId)
                    .map(link => link.product_id);

                availableProducts = products.filter(product =>
                    linkedProductIds.includes(product.id)
                );
            }

            productSelect.innerHTML =
                '<option value="">Select Product</option>';

            availableProducts.forEach(product => {
                const option = document.createElement("option");
                option.value = product.id;
                option.textContent = product.name;
                option.dataset.unit = product.unit || "";
                productSelect.appendChild(option);
            });

            if (item.product_id &&
                availableProducts.some(product => product.id === item.product_id)) {
                productSelect.value = item.product_id;
            }
        }

        supplierSelect.addEventListener("change", updateProducts);

        productSelect.addEventListener("change", () => {
            const selectedOption = productSelect.selectedOptions[0];

            if (selectedOption && selectedOption.dataset.unit) {
                unitInput.value = selectedOption.dataset.unit;
            }
        });

        row.querySelector(".remove-operation-item-btn")
            .addEventListener("click", () => row.remove());

        updateProducts();
    }

    // --------------------------------------------
    // COLLECT MATERIAL DATA
    // --------------------------------------------

    function collectMaterialItems() {
        const rows = [...itemsContainer.querySelectorAll(".operation-item-row")];

        const result = [];

        for (const row of rows) {
            const supplierId = row.querySelector(".item-supplier").value;
            const productId = row.querySelector(".item-product").value;
            const quantity = Number(row.querySelector(".item-quantity").value);
            const unit = row.querySelector(".item-unit").value.trim();
            const unitPriceValue = row.querySelector(".item-price").value;
            const currency = row.querySelector(".item-currency").value;

            if (!supplierId || !productId || !Number.isFinite(quantity) || quantity <= 0) {
                throw new Error("Please select a supplier and product and enter a valid quantity for every material.");
            }

            const unitPrice = unitPriceValue === ""
                ? 0
                : Number(unitPriceValue);

            if (!Number.isFinite(unitPrice) || unitPrice < 0) {
                throw new Error("Please enter a valid unit price.");
            }

            result.push({
                supplier_id: supplierId,
                product_id: productId,
                quantity,
                unit: unit || null,
                unit_price: unitPrice,
                currency
            });
        }

        return result;
    }

    // --------------------------------------------
    // SAVE OPERATION
    // --------------------------------------------

    async function saveOperation(event) {
        event.preventDefault();

        if (!operationForm.reportValidity()) return;

        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";

        try {
            const client = getSupabase();

            const workshopId = workshopSelect.value;

            if (!workshopId) {
                throw new Error("Please select a workshop.");
            }

            const materialItems = collectMaterialItems();

            const operationData = {
                workshop_id: workshopId,
                date: dateInput.value,
                location: locationInput.value.trim(),
                description: descriptionInput.value.trim() || null,
                status: statusSelect.value
            };

            if (!operationData.date || !operationData.location) {
                throw new Error("Please complete the required operation details.");
            }

            const existingId = operationIdInput.value;
            let savedOperationId;

            if (existingId) {
                const { error } = await client
                    .from("operations")
                    .update(operationData)
                    .eq("id", existingId);

                if (error) throw error;

                savedOperationId = existingId;

                const { error: deleteItemsError } = await client
                    .from("operation_items")
                    .delete()
                    .eq("operation_id", existingId);

                if (deleteItemsError) throw deleteItemsError;

            } else {
                const { data, error } = await client
                    .from("operations")
                    .insert(operationData)
                    .select("id")
                    .single();

                if (error) throw error;

                savedOperationId = data.id;
            }

            if (materialItems.length > 0) {
                const rowsToInsert = materialItems.map(item => ({
                    operation_id: savedOperationId,
                    supplier_id: item.supplier_id,
                    product_id: item.product_id,
                    quantity: item.quantity,
                    unit: item.unit,
                    unit_price: item.unit_price,
                    currency: item.currency
                }));

                const { error: itemsInsertError } = await client
                    .from("operation_items")
                    .insert(rowsToInsert);

                if (itemsInsertError) throw itemsInsertError;
            }

            closeModal();

            await loadOperations();

            alert(existingId
                ? "Operation updated successfully."
                : "Operation saved successfully.");

        } catch (error) {
            console.error("Save operation error:", error);

            showError(
                "Could not save operation: " +
                (error.message || "Unknown database error")
            );

        } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = "Save Operation";
        }
    }

    // --------------------------------------------
    // EDIT OPERATION
    // --------------------------------------------

    function editOperation(id) {
        const operation = operations.find(item => item.id === id);

        if (!operation) {
            showError("Operation not found.");
            return;
        }

        operationIdInput.value = operation.id;
        workshopSelect.value = operation.workshop_id;
        dateInput.value = operation.date || "";
        locationInput.value = operation.location || "";
        statusSelect.value = operation.status || "Pending";
        descriptionInput.value = operation.description || "";

        itemsContainer.innerHTML = "";

        const existingItems = operationItems.filter(
            item => item.operation_id === operation.id
        );

        existingItems.forEach(item => addMaterialRow(item));

        modalTitle.textContent = "Edit Operation";
        saveBtn.textContent = "Update Operation";

        openModal();
    }

    // --------------------------------------------
    // DELETE OPERATION
    // --------------------------------------------

    async function deleteOperation(id) {
        if (!confirm("Are you sure you want to delete this operation?")) {
            return;
        }

        try {
            const client = getSupabase();

            const { error: itemsError } = await client
                .from("operation_items")
                .delete()
                .eq("operation_id", id);

            if (itemsError) throw itemsError;

            const { error: operationError } = await client
                .from("operations")
                .delete()
                .eq("id", id);

            if (operationError) throw operationError;

            await loadOperations();

            alert("Operation deleted successfully.");

        } catch (error) {
            console.error("Delete operation error:", error);
            showError("Could not delete operation: " + error.message);
        }
    }

    // --------------------------------------------
    // INITIALIZE PAGE
    // --------------------------------------------

    async function initializeOperationsPage() {
        try {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        Connecting to database...
                    </td>
                </tr>
            `;

            getSupabase();

            await Promise.all([
                loadWorkshops(),
                loadSuppliers(),
                loadProducts(),
                loadProductSupplierLinks()
            ]);

            await loadOperations();

            console.log("Operations page connected to Supabase successfully.");

        } catch (error) {
            console.error("Operations initialization error:", error);

            tableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        Database error: ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;

            showError("Operations page could not load: " + error.message);
        }
    }

    // --------------------------------------------
    // EVENT LISTENERS
    // --------------------------------------------

    addOperationBtn.addEventListener("click", () => {
        operationForm.reset();
        operationIdInput.value = "";
        itemsContainer.innerHTML = "";

        modalTitle.textContent = "Add Operation";
        saveBtn.textContent = "Save Operation";

        dateInput.value = today();

        openModal();
    });

    closeModalBtn.addEventListener("click", closeModal);
    cancelModalBtn.addEventListener("click", closeModal);

    addItemBtn.addEventListener("click", () => {
        if (suppliers.length === 0) {
            showError("No suppliers are available. Add suppliers first.");
            return;
        }

        if (products.length === 0) {
            showError("No products are available. Add products first.");
            return;
        }

        addMaterialRow();
    });

    operationForm.addEventListener("submit", saveOperation);

    searchInput.addEventListener("input", renderOperations);

    tableBody.addEventListener("click", event => {
        const editButton = event.target.closest(".edit-operation-btn");
        const deleteButton = event.target.closest(".delete-operation-btn");

        if (editButton) {
            editOperation(editButton.dataset.id);
        }

        if (deleteButton) {
            deleteOperation(deleteButton.dataset.id);
        }
    });

    operationModal.addEventListener("click", event => {
        if (event.target === operationModal) {
            closeModal();
        }
    });

    // --------------------------------------------
    // START
    // --------------------------------------------

    initializeOperationsPage();

})();
