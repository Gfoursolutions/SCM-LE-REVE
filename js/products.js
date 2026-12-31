
// ======================================
// LA REVE - PRODUCTS MANAGEMENT
// SUPABASE INTEGRATION
// ======================================

const productModal = document.getElementById("productModal");

const addProductBtn = document.getElementById("addProductBtn");
const closeModalBtn = document.getElementById("closeModal");
const cancelModalBtn = document.getElementById("cancelModal");

const productForm = document.getElementById("productForm");
const searchInput = document.getElementById("searchProduct");
const productsTableBody = document.getElementById("productsTableBody");

const productSuppliersContainer = document.getElementById(
    "productSuppliersContainer"
);

const addProductSupplierBtn = document.getElementById(
    "addProductSupplierBtn"
);

const logoutBtn = document.getElementById("logoutBtn");

const productIdInput = document.getElementById("productId");
const productNameInput = document.getElementById("productName");
const productCategoryInput = document.getElementById("productCategory");
const productUnitInput = document.getElementById("productUnit");
const productDescriptionInput = document.getElementById("productDescription");

let products = [];
let suppliers = [];

const currentUser = JSON.parse(
    localStorage.getItem("loggedInUser") || "{}"
);

const isOwner = currentUser.role === "owner";

// ======================================
// INITIALIZATION
// ======================================

initializeProductsPage();

async function initializeProductsPage() {
    if (!isOwner) {
        if (addProductBtn) addProductBtn.style.display = "none";
        if (addProductSupplierBtn) addProductSupplierBtn.style.display = "none";
    }

    await loadSuppliers();
    await loadProducts();
}

// ======================================
// OPEN ADD PRODUCT MODAL
// ======================================

if (addProductBtn) {
    addProductBtn.onclick = function (event) {
        event.preventDefault();

        if (!isOwner) {
            alert("You do not have permission to add products.");
            return;
        }

        productForm.reset();
        productIdInput.value = "";

        document.getElementById("modalTitle").textContent =
            "Add Material / Product";

        productSuppliersContainer.innerHTML = "";

        addProductSupplierRow();

        productModal.classList.add("show");
    };
}

// ======================================
// LOAD SUPPLIERS
// ======================================

async function loadSuppliers() {
    const { data, error } = await supabaseClient
        .from("suppliers")
        .select("id, name")
        .order("name");

    if (error) {
        console.error("Error loading suppliers:", error);
        alert("Could not load suppliers.");
        return;
    }

    suppliers = data || [];
}

// ======================================
// LOAD PRODUCTS
// ======================================

async function loadProducts() {
    productsTableBody.innerHTML = `
        <tr>
            <td colspan="6" class="empty-state">Loading products...</td>
        </tr>
    `;

    const { data, error } = await supabaseClient
        .from("products")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Error loading products:", error);

        productsTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Could not load products.
                </td>
            </tr>
        `;
        return;
    }

    products = data || [];

    const { data: relationships, error: relationshipError } =
        await supabaseClient
            .from("product_suppliers")
            .select("product_id, supplier_id");

    if (relationshipError) {
        console.error("Error loading product suppliers:", relationshipError);
        productsTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    Could not load supplier relationships.
                </td>
            </tr>
        `;
        return;
    }

    const relationshipList = relationships || [];

    products = products.map(product => {
        const supplierIds = relationshipList
            .filter(item => item.product_id === product.id)
            .map(item => item.supplier_id);

        const supplierNames = supplierIds
            .map(id => suppliers.find(supplier => supplier.id === id)?.name)
            .filter(Boolean);

        return {
            ...product,
            supplierIds,
            supplierNames: supplierNames.join(", ")
        };
    });

    renderProducts();
}

// ======================================
// DISPLAY PRODUCTS
// ======================================

function renderProducts(data = products) {
    productsTableBody.innerHTML = "";

    if (data.length === 0) {
        productsTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state">
                    No materials or products added yet.
                </td>
            </tr>
        `;
        return;
    }

    data.forEach(product => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(product.name)}</td>
            <td>${escapeHTML(product.category)}</td>
            <td>${escapeHTML(product.unit)}</td>
            <td>${escapeHTML(product.supplierNames || "—")}</td>
            <td>${escapeHTML(product.description || "—")}</td>
            ${
    isOwner
        ? `
            <div class="action-buttons">
                <button
                    type="button"
                    class="action-btn edit-btn"
                    data-id="${escapeHTML(product.id)}">
                    Edit
                </button>

                <button
                    type="button"
                    class="action-btn delete-btn"
                    data-id="${escapeHTML(product.id)}">
                    Delete
                </button>
            </div>
        `
        : "—"
}
        `;

        productsTableBody.appendChild(row);
    });
}

// ======================================
// ESCAPE HTML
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
// ADD SUPPLIER ROW
// ======================================

function addProductSupplierRow(selectedSupplierId = "") {
    const row = document.createElement("div");
    row.className = "product-supplier-row";

    const select = document.createElement("select");
    select.className = "product-supplier-select";

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select Supplier";

    select.appendChild(placeholder);

    suppliers.forEach(supplier => {
        const option = document.createElement("option");

        option.value = supplier.id;
        option.textContent = supplier.name;

        if (supplier.id === selectedSupplierId) {
            option.selected = true;
        }

        select.appendChild(option);
    });

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-supplier-btn";
    removeButton.textContent = "Remove";

    removeButton.addEventListener("click", () => row.remove());

    row.appendChild(select);
    row.appendChild(removeButton);

    productSuppliersContainer.appendChild(row);
}

if (addProductSupplierBtn) {
    addProductSupplierBtn.addEventListener("click", event => {
        event.preventDefault();
        if (isOwner) addProductSupplierRow();
    });
}

// ======================================
// EDIT AND DELETE PRODUCTS
// ======================================

productsTableBody.addEventListener("click", async event => {
    const editButton = event.target.closest(".edit-btn");
    const deleteButton = event.target.closest(".delete-btn");

    if (!isOwner) return;

    if (editButton) {
        const product = products.find(
            item => item.id === editButton.dataset.id
        );

        if (!product) return;

        productForm.reset();

        productIdInput.value = product.id;
        productNameInput.value = product.name || "";
        productCategoryInput.value = product.category || "";
        productUnitInput.value = product.unit || "";
        productDescriptionInput.value = product.description || "";

        document.getElementById("modalTitle").textContent =
            "Edit Material / Product";

        productSuppliersContainer.innerHTML = "";

        if (product.supplierIds.length) {
            product.supplierIds.forEach(id => addProductSupplierRow(id));
        } else {
            addProductSupplierRow();
        }

        productModal.classList.add("show");
    }

    if (deleteButton) {
        const confirmed = confirm(
            "Are you sure you want to delete this product?"
        );

        if (confirmed) {
            await deleteProduct(deleteButton.dataset.id);
        }
    }
});

// ======================================
// SAVE PRODUCT
// ======================================

productForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!isOwner) return;

    const productId = productIdInput.value;

    const productData = {
        name: productNameInput.value.trim(),
        category: productCategoryInput.value,
        unit: productUnitInput.value,
        description: productDescriptionInput.value.trim()
    };

    if (!productData.name) {
        alert("Please enter a product name.");
        return;
    }

    const selectedSupplierIds = [
        ...new Set(
            Array.from(
                productSuppliersContainer.querySelectorAll(
                    ".product-supplier-select"
                )
            )
                .map(select => select.value)
                .filter(Boolean)
        )
    ];

    const submitButton = productForm.querySelector(
        'button[type="submit"]'
    );

    if (submitButton) submitButton.disabled = true;

    try {
        let savedProductId = productId;

        if (productId) {
            const { error } = await supabaseClient
                .from("products")
                .update(productData)
                .eq("id", productId);

            if (error) throw error;
        } else {
            const { data, error } = await supabaseClient
                .from("products")
                .insert([productData])
                .select()
                .single();

            if (error) throw error;

            savedProductId = data.id;
        }

        const { error: deleteError } = await supabaseClient
            .from("product_suppliers")
            .delete()
            .eq("product_id", savedProductId);

        if (deleteError) throw deleteError;

        if (selectedSupplierIds.length > 0) {
            const links = selectedSupplierIds.map(supplierId => ({
                product_id: savedProductId,
                supplier_id: supplierId
            }));

            const { error: insertError } = await supabaseClient
                .from("product_suppliers")
                .insert(links);

            if (insertError) throw insertError;
        }

        alert(productId ? "Product updated successfully!" : "Product added successfully!");

        closeProductModal();
        await loadProducts();

    } catch (error) {
        console.error("Error saving product:", error);
        alert("Could not save product: " + error.message);

    } finally {
        if (submitButton) submitButton.disabled = false;
    }
});

// ======================================
// DELETE PRODUCT
// ======================================

async function deleteProduct(productId) {
    try {
        const { error: relationshipError } = await supabaseClient
            .from("product_suppliers")
            .delete()
            .eq("product_id", productId);

        if (relationshipError) throw relationshipError;

        const { error: productError } = await supabaseClient
            .from("products")
            .delete()
            .eq("id", productId);

        if (productError) throw productError;

        alert("Product deleted successfully!");
        await loadProducts();

    } catch (error) {
        console.error("Error deleting product:", error);
        alert("Could not delete product: " + error.message);
    }
}

// ======================================
// SEARCH
// ======================================

searchInput.addEventListener("input", () => {
    const value = searchInput.value.toLowerCase().trim();

    const filtered = products.filter(product =>
        (product.name || "").toLowerCase().includes(value) ||
        (product.category || "").toLowerCase().includes(value) ||
        (product.supplierNames || "").toLowerCase().includes(value)
    );

    renderProducts(filtered);
});

// ======================================
// CLOSE MODAL
// ======================================

function closeProductModal() {
    productModal.classList.remove("show");
}

closeModalBtn.addEventListener("click", closeProductModal);
cancelModalBtn.addEventListener("click", closeProductModal);

productModal.addEventListener("click", event => {
    if (event.target === productModal) {
        closeProductModal();
    }
});

// ======================================
// LOGOUT
// ======================================

if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
        if (confirm("Are you sure you want to log out?")) {
            localStorage.removeItem("loggedInUser");
            window.location.href = "index.html";
        }
    });
}
