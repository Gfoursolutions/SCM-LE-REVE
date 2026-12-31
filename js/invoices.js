
(() => {
    "use strict";

    // =====================================================
    // CONFIGURATION
    // =====================================================

    const INVOICE_LETTERHEAD = "../assets/le-reve-letterhead.jpg";

    let invoices = [];
    let suppliers = [];
    let workshops = [];
    let products = [];

    let editingInvoiceId = null;

    // =====================================================
    // SUPABASE CHECK
    // =====================================================

    if (typeof supabaseClient === "undefined" || !supabaseClient) {
        alert("Supabase is not initialized. Check your supabase.js file.");
        return;
    }

    // =====================================================
    // ELEMENTS
    // =====================================================

    const invoiceModal = document.getElementById("invoiceModal");
    const createInvoiceBtn = document.getElementById("createInvoiceBtn");
    const closeInvoiceModalBtn = document.getElementById("closeInvoiceModal");
    const cancelInvoiceModalBtn = document.getElementById("cancelInvoiceModal");

    const invoiceForm = document.getElementById("invoiceForm");
    const invoiceModalTitle = invoiceModal.querySelector(".modal-header h2");
    const invoiceSubmitButton = document.getElementById("saveInvoiceBtn");

    const invoiceSupplier = document.getElementById("invoiceSupplier");
    const invoiceDate = document.getElementById("invoiceDate");
    const invoiceCurrency = document.getElementById("invoiceCurrency");
    const invoiceWorkshop = document.getElementById("invoiceWorkshop");
    const supplierInvoiceNumber = document.getElementById("supplierInvoiceNumber");
    const invoiceNotes = document.getElementById("invoiceNotes");

    const invoiceItemsContainer = document.getElementById("invoiceItemsContainer");
    const addInvoiceItemBtn = document.getElementById("addInvoiceItemBtn");
    const invoiceGrandTotal = document.getElementById("invoiceGrandTotal");

    const invoicesTableBody = document.getElementById("invoicesTableBody");
    const searchInvoice = document.getElementById("searchInvoice");

    const totalInvoices = document.getElementById("totalInvoices");
    const totalExpensesUSD = document.getElementById("totalExpensesUSD");
    const totalExpensesXAF = document.getElementById("totalExpensesXAF");

    const logoutBtn = document.getElementById("logoutBtn");

    // =====================================================
    // HELPERS
    // =====================================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function formatMoney(amount, currency = "USD") {
        return `${Number(amount || 0).toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })} ${escapeHTML(currency)}`;
    }

    function formatDate(date) {
        if (!date) return "—";

        const parsedDate = new Date(`${date}T00:00:00`);

        if (Number.isNaN(parsedDate.getTime())) {
            return escapeHTML(date);
        }

        return parsedDate.toLocaleDateString("en-GB");
    }

    function getInvoiceNumber(invoice) {
        return invoice.supplier_invoice_number ||
            `INV-${String(invoice.id || "").slice(0, 8)}`;
    }

    function showError(message) {
        alert(message);
    }

    // =====================================================
    // LOAD DATA
    // =====================================================

    async function loadSuppliers() {
        const { data, error } = await supabaseClient
            .from("suppliers")
            .select("*")
            .order("name");

        if (error) throw error;

        suppliers = data || [];
    }

    async function loadWorkshops() {
        const { data, error } = await supabaseClient
            .from("workshops")
            .select("*")
            .order("name");

        if (error) throw error;

        workshops = data || [];
    }

    async function loadProducts() {
        const { data, error } = await supabaseClient
            .from("products")
            .select("*")
            .order("name");

        if (error) throw error;

        products = data || [];
    }

    async function loadInvoices() {
        const { data, error } = await supabaseClient
            .from("supplier_invoices")
            .select(`
                *,
                suppliers (name),
                workshops (name),
                supplier_invoice_items (
                    id,
                    product_id,
                    quantity,
                    unit,
                    unit_price,
                    line_total,
                    products (name)
                )
            `)
            .order("invoice_date", { ascending: false });

        if (error) throw error;

        invoices = data || [];

        renderInvoices();
        updateStatistics();
    }

    // =====================================================
    // DROPDOWNS
    // =====================================================

    function populateSupplierDropdown() {
        invoiceSupplier.innerHTML = `
            <option value="">Select supplier</option>
            ${suppliers.map(supplier => `
                <option value="${escapeHTML(supplier.id)}">
                    ${escapeHTML(supplier.name)}
                </option>
            `).join("")}
        `;
    }

    function populateWorkshopDropdown() {
        invoiceWorkshop.innerHTML = `
            <option value="">Select workshop (Optional)</option>
            ${workshops.map(workshop => `
                <option value="${escapeHTML(workshop.id)}">
                    ${escapeHTML(workshop.name)}
                </option>
            `).join("")}
        `;
    }

    // =====================================================
    // MODAL
    // =====================================================

    function openInvoiceModal() {
        editingInvoiceId = null;

        invoiceForm.reset();
        invoiceItemsContainer.innerHTML = "";

        populateSupplierDropdown();
        populateWorkshopDropdown();

        invoiceDate.value = new Date().toISOString().split("T")[0];
        invoiceCurrency.value = "USD";

        addInvoiceItemRow();

        invoiceModalTitle.textContent = "Create Supplier Invoice";
        invoiceSubmitButton.textContent = "Save Invoice";

        calculateGrandTotal();

        invoiceModal.classList.add("active");
    }

    function closeInvoiceModal() {
        invoiceModal.classList.remove("active");

        editingInvoiceId = null;

        invoiceForm.reset();
        invoiceItemsContainer.innerHTML = "";

        invoiceModalTitle.textContent = "Create Supplier Invoice";
        invoiceSubmitButton.textContent = "Save Invoice";
        invoiceSubmitButton.disabled = false;
    }

    // =====================================================
    // MATERIAL ROWS
    // =====================================================

    function addInvoiceItemRow(item = {}) {
        const row = document.createElement("div");

        row.className = "invoice-item-row";

        row.innerHTML = `
            <div class="invoice-item-field">
                <label>Material / Product</label>

                <select class="invoice-product" required>
                    <option value="">Select material</option>

                    ${products.map(product => `
                        <option value="${escapeHTML(product.id)}">
                            ${escapeHTML(product.name)}
                        </option>
                    `).join("")}
                </select>
            </div>

            <div class="invoice-item-field">
                <label>Quantity</label>

                <input
                    type="number"
                    class="invoice-quantity"
                    min="0.01"
                    step="0.01"
                    placeholder="Quantity"
                    required
                >
            </div>

            <div class="invoice-item-field">
                <label>Unit</label>

                <input
                    type="text"
                    class="invoice-unit"
                    placeholder="Unit"
                    required
                >
            </div>

            <div class="invoice-item-field">
                <label>Unit Price</label>

                <input
                    type="number"
                    class="invoice-price"
                    min="0"
                    step="0.01"
                    placeholder="Price"
                    required
                >
            </div>

            <div class="invoice-item-field">
                <label>Total</label>

                <input
                    type="text"
                    class="invoice-line-total"
                    value="0.00"
                    readonly
                >
            </div>

            <button
                type="button"
                class="remove-invoice-item"
                title="Remove item"
            >
                &times;
            </button>
        `;

        invoiceItemsContainer.appendChild(row);

        const productSelect = row.querySelector(".invoice-product");
        const quantityInput = row.querySelector(".invoice-quantity");
        const unitInput = row.querySelector(".invoice-unit");
        const priceInput = row.querySelector(".invoice-price");
        const removeBtn = row.querySelector(".remove-invoice-item");

        productSelect.value = item.product_id || "";
        quantityInput.value = item.quantity ?? "";
        unitInput.value = item.unit || "";
        priceInput.value = item.unit_price ?? "";

        quantityInput.addEventListener("input", () => {
            calculateRowTotal(row);
        });

        priceInput.addEventListener("input", () => {
            calculateRowTotal(row);
        });

        removeBtn.addEventListener("click", () => {
            row.remove();

            if (!invoiceItemsContainer.querySelector(".invoice-item-row")) {
                addInvoiceItemRow();
            }

            calculateGrandTotal();
        });

        calculateRowTotal(row);
    }

    // =====================================================
    // CALCULATIONS
    // =====================================================

    function calculateRowTotal(row) {
        const quantity = Number(
            row.querySelector(".invoice-quantity").value
        ) || 0;

        const price = Number(
            row.querySelector(".invoice-price").value
        ) || 0;

        row.querySelector(".invoice-line-total").value =
            (quantity * price).toFixed(2);

        calculateGrandTotal();
    }

    function calculateGrandTotal() {
        let total = 0;

        invoiceItemsContainer.querySelectorAll(".invoice-item-row")
            .forEach(row => {
                const quantity = Number(
                    row.querySelector(".invoice-quantity").value
                ) || 0;

                const price = Number(
                    row.querySelector(".invoice-price").value
                ) || 0;

                total += quantity * price;
            });

        invoiceGrandTotal.textContent = total.toFixed(2);

        return total;
    }

    // =====================================================
    // GET MATERIALS FROM FORM
    // =====================================================

    function getInvoiceItems() {
        const rows = [
            ...invoiceItemsContainer.querySelectorAll(".invoice-item-row")
        ];

        const items = [];

        for (const row of rows) {
            const productId = row.querySelector(".invoice-product").value;

            const quantity = Number(
                row.querySelector(".invoice-quantity").value
            );

            const unit = row.querySelector(".invoice-unit").value.trim();

            const unitPrice = Number(
                row.querySelector(".invoice-price").value
            );

            if (
                !productId ||
                !Number.isFinite(quantity) ||
                quantity <= 0 ||
                !unit ||
                !Number.isFinite(unitPrice) ||
                unitPrice < 0
            ) {
                throw new Error(
                    "Please complete all material fields with valid values."
                );
            }

            items.push({
                product_id: productId,
                quantity,
                unit,
                unit_price: unitPrice
            });
        }

        if (!items.length) {
            throw new Error("Please add at least one material.");
        }

        return items;
    }

    // =====================================================
    // SAVE / UPDATE INVOICE
    // =====================================================

    async function saveInvoice(event) {
        event.preventDefault();

        const wasEditing = Boolean(editingInvoiceId);
        const invoiceIdBeingEdited = editingInvoiceId;

        try {
            const items = getInvoiceItems();

            const supplierId = invoiceSupplier.value;
            const workshopId = invoiceWorkshop.value || null;
            const date = invoiceDate.value;
            const currency = invoiceCurrency.value;

            if (!supplierId || !date || !currency) {
                throw new Error(
                    "Please complete all required invoice fields."
                );
            }

            const total = items.reduce((sum, item) => {
                return sum + item.quantity * item.unit_price;
            }, 0);

            invoiceSubmitButton.disabled = true;
            invoiceSubmitButton.textContent = wasEditing
                ? "Updating..."
                : "Saving...";

            const invoiceData = {
                supplier_id: supplierId,
                workshop_id: workshopId,
                invoice_date: date,
                supplier_invoice_number:
                    supplierInvoiceNumber.value.trim() || null,
                currency,
                total_amount: total,
                notes: invoiceNotes.value.trim() || null
            };

            if (wasEditing) {

                // Update invoice information.
                const { error: updateError } = await supabaseClient
                    .from("supplier_invoices")
                    .update(invoiceData)
                    .eq("id", invoiceIdBeingEdited);

                if (updateError) throw updateError;

                // Delete the old material rows.
                const { error: deleteItemsError } = await supabaseClient
                    .from("supplier_invoice_items")
                    .delete()
                    .eq("invoice_id", invoiceIdBeingEdited);

                if (deleteItemsError) throw deleteItemsError;

                // Insert the edited material rows.
                const updatedItems = items.map(item => ({
                    invoice_id: invoiceIdBeingEdited,
                    product_id: item.product_id,
                    quantity: item.quantity,
                    unit: item.unit,
                    unit_price: item.unit_price
                }));

                const { error: insertItemsError } = await supabaseClient
                    .from("supplier_invoice_items")
                    .insert(updatedItems);

                if (insertItemsError) throw insertItemsError;

                alert("Invoice updated successfully!");

            } else {

                // Create invoice header.
                const { data: invoice, error: invoiceError } =
                    await supabaseClient
                        .from("supplier_invoices")
                        .insert([invoiceData])
                        .select()
                        .single();

                if (invoiceError) throw invoiceError;

                // Create invoice materials.
                const invoiceItems = items.map(item => ({
                    invoice_id: invoice.id,
                    product_id: item.product_id,
                    quantity: item.quantity,
                    unit: item.unit,
                    unit_price: item.unit_price
                }));

                const { error: itemsError } = await supabaseClient
                    .from("supplier_invoice_items")
                    .insert(invoiceItems);

                if (itemsError) {
                    // Attempt to remove the incomplete invoice.
                    const { error: rollbackError } = await supabaseClient
                        .from("supplier_invoices")
                        .delete()
                        .eq("id", invoice.id);

                    if (rollbackError) {
                        console.error("Invoice rollback failed:", rollbackError);
                    }

                    throw itemsError;
                }

                alert("Invoice saved successfully!");
            }

            closeInvoiceModal();

            await loadInvoices();

        } catch (error) {
            console.error("Error saving invoice:", error);
            showError(error.message || "Could not save invoice.");

        } finally {
            invoiceSubmitButton.disabled = false;
            invoiceSubmitButton.textContent = wasEditing
                ? "Save Changes"
                : "Save Invoice";
        }
    }

    // =====================================================
    // GET ONE COMPLETE INVOICE
    // =====================================================

    async function getInvoiceDetails(invoiceId) {
        const { data, error } = await supabaseClient
            .from("supplier_invoices")
            .select(`
                *,
                suppliers (name, address, phone, email),
                workshops (name, location),
                supplier_invoice_items (
                    id,
                    product_id,
                    quantity,
                    unit,
                    unit_price,
                    line_total,
                    products (name)
                )
            `)
            .eq("id", invoiceId)
            .single();

        if (error) throw error;

        return data;
    }

    // =====================================================
    // EDIT INVOICE
    // =====================================================

    async function editInvoice(invoiceId) {
        try {
            const invoice = await getInvoiceDetails(invoiceId);

            editingInvoiceId = invoiceId;

            invoiceForm.reset();
            invoiceItemsContainer.innerHTML = "";

            populateSupplierDropdown();
            populateWorkshopDropdown();

            invoiceSupplier.value = invoice.supplier_id || "";
            invoiceDate.value = invoice.invoice_date || "";
            invoiceCurrency.value = invoice.currency || "USD";
            invoiceWorkshop.value = invoice.workshop_id || "";

            supplierInvoiceNumber.value =
                invoice.supplier_invoice_number || "";

            invoiceNotes.value = invoice.notes || "";

            const items = invoice.supplier_invoice_items || [];

            if (items.length) {
                items.forEach(item => addInvoiceItemRow(item));
            } else {
                addInvoiceItemRow();
            }

            invoiceModalTitle.textContent = "Edit Supplier Invoice";
            invoiceSubmitButton.textContent = "Save Changes";

            calculateGrandTotal();

            invoiceModal.classList.add("active");

        } catch (error) {
            console.error("Error loading invoice for editing:", error);
            showError(error.message || "Could not load invoice.");
        }
    }

    // =====================================================
    // DELETE INVOICE
    // =====================================================

    async function deleteInvoice(invoiceId) {
        const invoice = invoices.find(item => item.id === invoiceId);

        if (!invoice) {
            showError("Invoice not found.");
            return;
        }

        const confirmed = confirm(
            `Are you sure you want to delete invoice ${getInvoiceNumber(invoice)}?\n\nIts material records will also be deleted. This action cannot be undone.`
        );

        if (!confirmed) return;

        try {
            // Delete invoice materials first.
            const { error: itemsError } = await supabaseClient
                .from("supplier_invoice_items")
                .delete()
                .eq("invoice_id", invoiceId);

            if (itemsError) throw itemsError;

            // Delete invoice header.
            const { error: invoiceError } = await supabaseClient
                .from("supplier_invoices")
                .delete()
                .eq("id", invoiceId);

            if (invoiceError) throw invoiceError;

            alert("Invoice deleted successfully!");

            await loadInvoices();

        } catch (error) {
            console.error("Error deleting invoice:", error);
            showError(error.message || "Could not delete invoice.");
        }
    }

    // =====================================================
    // RENDER INVOICES TABLE
    // =====================================================

    function renderInvoices() {
        const searchValue = searchInvoice.value.toLowerCase().trim();

        const filteredInvoices = invoices.filter(invoice => {
            const supplierName = invoice.suppliers?.name || "";
            const workshopName = invoice.workshops?.name || "";
            const invoiceNumber = getInvoiceNumber(invoice);

            return (
                supplierName.toLowerCase().includes(searchValue) ||
                workshopName.toLowerCase().includes(searchValue) ||
                invoiceNumber.toLowerCase().includes(searchValue)
            );
        });

        if (!filteredInvoices.length) {
            invoicesTableBody.innerHTML = `
                <tr>
                    <td colspan="7" class="empty-state">
                        No invoices found.
                    </td>
                </tr>
            `;

            return;
        }

        invoicesTableBody.innerHTML = filteredInvoices.map(invoice => {
            const supplierName = invoice.suppliers?.name || "—";
            const workshopName = invoice.workshops?.name || "—";

            return `
                <tr>
                    <td>${escapeHTML(getInvoiceNumber(invoice))}</td>
                    <td>${escapeHTML(supplierName)}</td>
                    <td>${formatDate(invoice.invoice_date)}</td>
                    <td>${escapeHTML(workshopName)}</td>
                    <td>${escapeHTML(invoice.currency || "—")}</td>

                    <td>
                        ${formatMoney(invoice.total_amount, invoice.currency)}
                    </td>

                    <td class="invoice-actions">

                        <button
                            type="button"
                            class="invoice-action-btn"
                            data-action="view"
                            data-id="${escapeHTML(invoice.id)}"
                        >
                            View
                        </button>

                        <button
                            type="button"
                            class="invoice-action-btn"
                            data-action="edit"
                            data-id="${escapeHTML(invoice.id)}"
                        >
                            Edit
                        </button>

                        <button
                            type="button"
                            class="invoice-action-btn"
                            data-action="print"
                            data-id="${escapeHTML(invoice.id)}"
                        >
                            Print
                        </button>

                        <button
                            type="button"
                            class="invoice-action-btn"
                            data-action="pdf"
                            data-id="${escapeHTML(invoice.id)}"
                        >
                            PDF
                        </button>

                        <button
                            type="button"
                            class="invoice-action-btn delete-invoice-btn"
                            data-action="delete"
                            data-id="${escapeHTML(invoice.id)}"
                        >
                            Delete
                        </button>

                    </td>
                </tr>
            `;
        }).join("");
    }

    // =====================================================
    // STATISTICS
    // =====================================================

    function updateStatistics() {
        totalInvoices.textContent = invoices.length;

        let usdTotal = 0;
        let xafTotal = 0;

        invoices.forEach(invoice => {
            const amount = Number(invoice.total_amount) || 0;
            const currency = (invoice.currency || "").toUpperCase();

            if (currency === "USD") {
                usdTotal += amount;
            }

            if (currency === "XAF" || currency === "XOF" || currency === "FCFA") {
                xafTotal += amount;
            }
        });

        totalExpensesUSD.textContent = usdTotal.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

        totalExpensesXAF.textContent = xafTotal.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    // =====================================================
    // BUILD BRANDED INVOICE HTML
    // =====================================================

    function buildInvoiceHTML(invoice) {
        const invoiceNumber = getInvoiceNumber(invoice);

        const supplierName = invoice.suppliers?.name || "—";
        const supplierAddress = invoice.suppliers?.address || "";
        const supplierPhone = invoice.suppliers?.phone || "";
        const supplierEmail = invoice.suppliers?.email || "";

        const workshopName = invoice.workshops?.name || "—";
        const workshopLocation = invoice.workshops?.location || "";

        const currency = invoice.currency || "USD";
        const items = invoice.supplier_invoice_items || [];

        const itemsHTML = items.map(item => {
            const quantity = Number(item.quantity) || 0;
            const unitPrice = Number(item.unit_price) || 0;

            const lineTotal = item.line_total != null
                ? Number(item.line_total)
                : quantity * unitPrice;

            return `
                <tr>
                    <td>${escapeHTML(item.products?.name || "—")}</td>
                    <td>${quantity.toLocaleString("en-US")}</td>
                    <td>${escapeHTML(item.unit || "")}</td>
                    <td>${formatMoney(unitPrice, currency)}</td>
                    <td>${formatMoney(lineTotal, currency)}</td>
                </tr>
            `;
        }).join("");

        const notesHTML = invoice.notes
            ? `
                <div class="invoice-notes">
                    <h3>Notes</h3>
                    <p>${escapeHTML(invoice.notes)}</p>
                </div>
            `
            : "";

        const letterheadURL = new URL(
            INVOICE_LETTERHEAD,
            window.location.href
        ).href;

        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <base href="${escapeHTML(window.location.href)}">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <title>${escapeHTML(invoiceNumber)} - LE RÊVE</title>

    <style>
        * { box-sizing: border-box; }

        body {
            margin: 0;
            padding: 0;
            background: #eeeeee;
            font-family: Arial, Helvetica, sans-serif;
            color: #202b38;
        }

        .invoice-page {
            position: relative;
            width: 210mm;
            min-height: 297mm;
            margin: 20px auto;
            background: white;
            overflow: hidden;
        }

        .letterhead {
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            object-fit: fill;
            z-index: 0;
        }

        .invoice-content {
            position: relative;
            z-index: 1;
            padding: 67mm 17mm 35mm;
        }

        .invoice-heading {
            text-align: center;
            margin-bottom: 25px;
        }

        .invoice-heading h1 {
            color: #142d49;
            font-size: 25px;
            letter-spacing: 2px;
            margin: 0 0 8px;
        }

        .gold-line {
            width: 75px;
            height: 3px;
            background: #c5a45e;
            margin: 0 auto;
        }

        .invoice-number {
            text-align: center;
            margin-top: 10px;
            color: #8c713b;
            font-size: 12px;
            font-weight: bold;
        }

        .invoice-details {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 18px;
            margin-bottom: 25px;
        }

        .detail-box {
            border-left: 3px solid #c5a45e;
            padding: 5px 10px;
        }

        .detail-box h3 {
            color: #142d49;
            font-size: 12px;
            margin: 0 0 8px;
            text-transform: uppercase;
        }

        .detail-box p {
            font-size: 11px;
            margin: 4px 0;
            line-height: 1.5;
            overflow-wrap: anywhere;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            font-size: 10px;
        }

        thead { display: table-header-group; }

        thead th {
            background: #142d49;
            color: white;
            padding: 11px 7px;
            text-align: left;
            font-size: 9px;
            text-transform: uppercase;
        }

        tbody td {
            padding: 10px 7px;
            border-bottom: 1px solid #dddddd;
            color: #333333;
        }

        tbody tr:nth-child(even) {
            background: #f7f7f7;
        }

        .total-section {
            margin-top: 20px;
            display: flex;
            justify-content: flex-end;
        }

        .total-box {
            min-width: 190px;
            padding: 12px 15px;
            background: #f5f2eb;
            border-top: 3px solid #c5a45e;
        }

        .total-box span {
            display: block;
            color: #142d49;
            font-size: 11px;
            font-weight: bold;
            margin-bottom: 7px;
        }

        .total-box strong {
            color: #142d49;
            font-size: 17px;
        }

        .invoice-notes {
            margin-top: 25px;
            padding: 12px;
            border: 1px solid #dddddd;
        }

        .invoice-notes h3 {
            color: #142d49;
            font-size: 11px;
            margin: 0 0 8px;
        }

        .invoice-notes p {
            font-size: 10px;
            line-height: 1.5;
            margin: 0;
            white-space: pre-wrap;
        }

        @media print {
            @page {
                size: A4;
                margin: 0;
            }

            html, body {
                width: 210mm;
                margin: 0;
                padding: 0;
                background: white;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
            }

            .invoice-page {
                width: 210mm;
                min-height: 297mm;
                margin: 0;
                box-shadow: none;
                page-break-after: always;
            }

            .letterhead {
                position: absolute;
                width: 210mm;
                height: 297mm;
            }
        }
    </style>
</head>

<body>
    <div class="invoice-page">

        <img
            src="${escapeHTML(letterheadURL)}"
            class="letterhead"
            alt="LE RÊVE Letterhead"
        >

        <main class="invoice-content">

            <div class="invoice-heading">
                <h1>SUPPLIER INVOICE</h1>
                <div class="gold-line"></div>

                <div class="invoice-number">
                    ${escapeHTML(invoiceNumber)}
                </div>
            </div>

            <section class="invoice-details">

                <div class="detail-box">
                    <h3>Supplier Information</h3>

                    <p><strong>Supplier:</strong> ${escapeHTML(supplierName)}</p>

                    ${supplierAddress
                        ? `<p><strong>Address:</strong> ${escapeHTML(supplierAddress)}</p>`
                        : ""}

                    ${supplierPhone
                        ? `<p><strong>Phone:</strong> ${escapeHTML(supplierPhone)}</p>`
                        : ""}

                    ${supplierEmail
                        ? `<p><strong>Email:</strong> ${escapeHTML(supplierEmail)}</p>`
                        : ""}
                </div>

                <div class="detail-box">
                    <h3>Invoice Information</h3>

                    <p><strong>Date:</strong> ${formatDate(invoice.invoice_date)}</p>
                    <p><strong>Workshop:</strong> ${escapeHTML(workshopName)}</p>

                    ${workshopLocation
                        ? `<p><strong>Location:</strong> ${escapeHTML(workshopLocation)}</p>`
                        : ""}

                    <p><strong>Currency:</strong> ${escapeHTML(currency)}</p>
                </div>

            </section>

            <table>
                <thead>
                    <tr>
                        <th>Material / Product</th>
                        <th>Quantity</th>
                        <th>Unit</th>
                        <th>Unit Price</th>
                        <th>Total</th>
                    </tr>
                </thead>

                <tbody>${itemsHTML}</tbody>
            </table>

            <div class="total-section">
                <div class="total-box">
                    <span>GRAND TOTAL</span>
                    <strong>${formatMoney(invoice.total_amount, currency)}</strong>
                </div>
            </div>

            ${notesHTML}

        </main>
    </div>
</body>
</html>
        `;
    }

    // =====================================================
    // VIEW INVOICE
    // =====================================================

    async function viewInvoice(invoiceId) {
        try {
            const invoice = await getInvoiceDetails(invoiceId);

            const invoiceWindow = window.open("", "_blank");

            if (!invoiceWindow) {
                throw new Error(
                    "Please allow pop-ups in your browser to view invoices."
                );
            }

            invoiceWindow.document.open();
            invoiceWindow.document.write(buildInvoiceHTML(invoice));
            invoiceWindow.document.close();

        } catch (error) {
            console.error("Error viewing invoice:", error);
            showError(error.message || "Could not open invoice.");
        }
    }

    // =====================================================
    // LETTERHEAD FOR PDF
    // =====================================================

    function loadInvoiceLetterhead() {
        return new Promise((resolve, reject) => {
            const image = new Image();

            image.onload = () => {
                const canvas = document.createElement("canvas");

                canvas.width = image.naturalWidth;
                canvas.height = image.naturalHeight;

                const context = canvas.getContext("2d");
                context.drawImage(image, 0, 0);

                resolve(canvas.toDataURL("image/jpeg", 0.95));
            };

            image.onerror = () => {
                reject(new Error("Could not load LE RÊVE letterhead image."));
            };

            image.src = INVOICE_LETTERHEAD;
        });
    }

    // =====================================================
    // DOWNLOAD PDF
    // =====================================================

    async function downloadInvoicePDF(invoiceId) {
        try {
            if (!window.jspdf || !window.jspdf.jsPDF) {
                throw new Error("PDF library is not loaded.");
            }

            const invoice = await getInvoiceDetails(invoiceId);

            const { jsPDF } = window.jspdf;

            const doc = new jsPDF({
                orientation: "portrait",
                unit: "mm",
                format: "a4"
            });

            const letterhead = await loadInvoiceLetterhead();

            const pageWidth = 210;
            const pageHeight = 297;

            function addLetterhead() {
                doc.addImage(
                    letterhead,
                    "JPEG",
                    0,
                    0,
                    pageWidth,
                    pageHeight
                );
            }

            addLetterhead();

            const invoiceNumber = getInvoiceNumber(invoice);
            const supplierName = invoice.suppliers?.name || "—";
            const workshopName = invoice.workshops?.name || "—";
            const currency = invoice.currency || "USD";

            // Heading
            doc.setTextColor(20, 45, 73);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(19);

            doc.text("SUPPLIER INVOICE", 105, 72, {
                align: "center"
            });

            doc.setDrawColor(197, 164, 94);
            doc.setLineWidth(1);
            doc.line(80, 76, 130, 76);

            doc.setTextColor(140, 113, 59);
            doc.setFontSize(10);

            doc.text(invoiceNumber, 105, 82, {
                align: "center"
            });

            // Supplier and invoice details
            doc.setTextColor(20, 45, 73);
            doc.setFontSize(10);
            doc.setFont("helvetica", "bold");

            doc.text("SUPPLIER INFORMATION", 17, 96);
            doc.text("INVOICE INFORMATION", 112, 96);

            doc.setFont("helvetica", "normal");
            doc.setTextColor(50, 50, 50);
            doc.setFontSize(9);

            doc.text(
                doc.splitTextToSize(`Supplier: ${supplierName}`, 85),
                17,
                103
            );

            if (invoice.suppliers?.address) {
                doc.text(
                    doc.splitTextToSize(
                        `Address: ${invoice.suppliers.address}`,
                        85
                    ),
                    17,
                    109
                );
            }

            if (invoice.suppliers?.phone) {
                doc.text(`Phone: ${invoice.suppliers.phone}`, 17, 115);
            }

            doc.text(
                `Date: ${formatDate(invoice.invoice_date)}`,
                112,
                103
            );

            doc.text(
                doc.splitTextToSize(`Workshop: ${workshopName}`, 80),
                112,
                109
            );

            doc.text(`Currency: ${currency}`, 112, 115);

            const tableRows = (
                invoice.supplier_invoice_items || []
            ).map(item => {
                const quantity = Number(item.quantity) || 0;
                const unitPrice = Number(item.unit_price) || 0;

                const lineTotal = item.line_total != null
                    ? Number(item.line_total)
                    : quantity * unitPrice;

                return [
                    item.products?.name || "—",
                    String(quantity),
                    item.unit || "",
                    `${unitPrice.toFixed(2)} ${currency}`,
                    `${lineTotal.toFixed(2)} ${currency}`
                ];
            });

            doc.autoTable({
                startY: 125,

                head: [[
                    "Material / Product",
                    "Quantity",
                    "Unit",
                    "Unit Price",
                    "Total"
                ]],

                body: tableRows,
                theme: "grid",

                margin: {
                    left: 17,
                    right: 17,
                    bottom: 40
                },

                styles: {
                    font: "helvetica",
                    fontSize: 8,
                    cellPadding: 4,
                    textColor: [50, 50, 50],
                    lineColor: [220, 220, 220],
                    lineWidth: 0.2
                },

                headStyles: {
                    fillColor: [20, 45, 73],
                    textColor: [255, 255, 255],
                    fontStyle: "bold"
                },

                alternateRowStyles: {
                    fillColor: [247, 247, 247]
                },

                didDrawPage: function () {
                    addLetterhead();
                }
            });

            let finalY = doc.lastAutoTable.finalY + 12;

            if (finalY > 245) {
                doc.addPage();
                addLetterhead();
                finalY = 80;
            }

            // Grand total
            doc.setFillColor(245, 242, 235);
            doc.setDrawColor(197, 164, 94);

            doc.rect(120, finalY, 73, 18, "FD");

            doc.setTextColor(20, 45, 73);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(10);

            doc.text("GRAND TOTAL", 124, finalY + 6);

            doc.setFontSize(12);

            doc.text(
                `${Number(invoice.total_amount || 0).toFixed(2)} ${currency}`,
                124,
                finalY + 13
            );

            finalY += 28;

            // Notes
            if (invoice.notes) {
                if (finalY > 250) {
                    doc.addPage();
                    addLetterhead();
                    finalY = 80;
                }

                doc.setTextColor(20, 45, 73);
                doc.setFontSize(10);
                doc.text("NOTES", 17, finalY);

                doc.setTextColor(50, 50, 50);
                doc.setFont("helvetica", "normal");
                doc.setFontSize(9);

                const notesLines = doc.splitTextToSize(
                    invoice.notes,
                    175
                );

                doc.text(notesLines, 17, finalY + 7);
            }

            const safeFileName = invoiceNumber.replace(
                /[^a-z0-9-_]/gi,
                "_"
            );

            doc.save(`${safeFileName}.pdf`);

        } catch (error) {
            console.error("Error downloading PDF:", error);
            showError(error.message || "Could not generate PDF.");
        }
    }

    // =====================================================
    // PRINT INVOICE
    // =====================================================

    async function printInvoice(invoiceId) {
        try {
            const invoice = await getInvoiceDetails(invoiceId);

            const printWindow = window.open("", "_blank");

            if (!printWindow) {
                throw new Error(
                    "Please allow pop-ups in your browser to print invoices."
                );
            }

            printWindow.document.open();
            printWindow.document.write(buildInvoiceHTML(invoice));
            printWindow.document.close();

            printWindow.onload = () => {
                setTimeout(() => {
                    printWindow.focus();
                    printWindow.print();
                }, 500);
            };

        } catch (error) {
            console.error("Error printing invoice:", error);
            showError(error.message || "Could not print invoice.");
        }
    }

    // =====================================================
    // TABLE ACTIONS
    // =====================================================

    invoicesTableBody.addEventListener("click", async event => {
        const button = event.target.closest("[data-action]");

        if (!button) return;

        const action = button.dataset.action;
        const invoiceId = button.dataset.id;

        if (!invoiceId) return;

        button.disabled = true;

        try {
            if (action === "view") {
                await viewInvoice(invoiceId);
            }

            if (action === "edit") {
                await editInvoice(invoiceId);
            }

            if (action === "print") {
                await printInvoice(invoiceId);
            }

            if (action === "pdf") {
                await downloadInvoicePDF(invoiceId);
            }

            if (action === "delete") {
                await deleteInvoice(invoiceId);
            }

        } finally {
            button.disabled = false;
        }
    });

    // =====================================================
    // EVENT LISTENERS
    // =====================================================

    createInvoiceBtn.addEventListener("click", openInvoiceModal);

    closeInvoiceModalBtn.addEventListener(
        "click",
        closeInvoiceModal
    );

    cancelInvoiceModalBtn.addEventListener(
        "click",
        closeInvoiceModal
    );

    addInvoiceItemBtn.addEventListener(
        "click",
        () => addInvoiceItemRow()
    );

    invoiceForm.addEventListener("submit", saveInvoice);

    searchInvoice.addEventListener("input", renderInvoices);

    invoiceModal.addEventListener("click", event => {
        if (event.target === invoiceModal) {
            closeInvoiceModal();
        }
    });

    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem("loggedInUser");
            window.location.href = "../index.html";
        });
    }

    // =====================================================
    // INITIALIZE
    // =====================================================

    async function initializeInvoicesPage() {
        try {
            await Promise.all([
                loadSuppliers(),
                loadWorkshops(),
                loadProducts()
            ]);

            await loadInvoices();

        } catch (error) {
            console.error("Error initializing invoices page:", error);

            showError(
                error.message || "Could not load invoice information."
            );
        }
    }

    initializeInvoicesPage();

})();
