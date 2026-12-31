
// ======================================
// LA REVE - VEHICLES MANAGEMENT
// ======================================

const vehiclesContainer = document.getElementById("vehiclesContainer");
const vehicleModal = document.getElementById("vehicleModal");

const addVehicleBtn = document.getElementById("addVehicleBtn");
const closeModalBtn = document.getElementById("closeModal");
const cancelModalBtn = document.getElementById("cancelModal");

const vehicleForm = document.getElementById("vehicleForm");
const searchVehicle = document.getElementById("searchVehicle");

const vehicleName = document.getElementById("vehicleName");
const plateNumber = document.getElementById("plateNumber");
const vehicleType = document.getElementById("vehicleType");
const vehicleNotes = document.getElementById("vehicleNotes");

const insuranceContainer = document.getElementById("insuranceContainer");
const oilContainer = document.getElementById("oilContainer");

const addInsuranceBtn = document.getElementById("addInsuranceBtn");
const addOilBtn = document.getElementById("addOilBtn");

let vehicles = [];


// ======================================
// TRANSLATIONS
// ======================================

function getVehicleText(key, fallback) {

    const language = localStorage.getItem("systemLanguage") || "en";

    if (
        typeof translations !== "undefined" &&
        translations[language] &&
        translations[language][key]
    ) {
        return translations[language][key];
    }

    return fallback;
}


// ======================================
// RESET DYNAMIC FIELDS
// ======================================

function resetDocumentFields() {

    insuranceContainer.innerHTML = `
        <div class="vehicle-record-row">
            <div class="form-group">
                <label data-translate="expiryDate">
                    ${getVehicleText("expiryDate", "Expiry Date")}
                </label>
                <input type="date" class="insurance-expiry">
            </div>
        </div>
    `;

    oilContainer.innerHTML = `
        <div class="vehicle-record-row">
            <div class="form-group">
                <label data-translate="oilRecord">
                    ${getVehicleText("oilRecord", "Oil Record")}
                </label>
                <input
                    type="text"
                    class="oil-record"
                    placeholder="${getVehicleText("enterOilRecord", "Enter oil record")}"
                >
            </div>
        </div>
    `;
}


// ======================================
// ADD ANOTHER INSURANCE
// ======================================

addInsuranceBtn.addEventListener("click", () => {

    const row = document.createElement("div");
    row.className = "vehicle-record-row";

    row.innerHTML = `
        <div class="form-group">
            <label data-translate="expiryDate">
                ${getVehicleText("expiryDate", "Expiry Date")}
            </label>
            <input type="date" class="insurance-expiry">
        </div>
    `;

    insuranceContainer.appendChild(row);
});


// ======================================
// ADD ANOTHER OIL RECORD
// ======================================

addOilBtn.addEventListener("click", () => {

    const row = document.createElement("div");
    row.className = "vehicle-record-row";

    row.innerHTML = `
        <div class="form-group">
            <label data-translate="oilRecord">
                ${getVehicleText("oilRecord", "Oil Record")}
            </label>
            <input
                type="text"
                class="oil-record"
                placeholder="${getVehicleText("enterOilRecord", "Enter oil record")}"
            >
        </div>
    `;

    oilContainer.appendChild(row);
});


// ======================================
// LOAD VEHICLES
// ======================================

async function loadVehicles() {

    vehiclesContainer.innerHTML = `
        <p>${getVehicleText("loadingVehicles", "Loading vehicles...")}</p>
    `;

    const { data, error } = await supabaseClient
        .from("vehicles")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {

        console.error("Error loading vehicles:", error);

        vehiclesContainer.innerHTML = `
            <p>${getVehicleText(
                "loadVehiclesError",
                "Could not load vehicles. Please try again."
            )}</p>
        `;

        return;
    }

    vehicles = data || [];

    displayVehicles(vehicles);
}


// ======================================
// DISPLAY VEHICLES
// ======================================

function displayVehicles(list) {

    vehiclesContainer.innerHTML = "";

    if (list.length === 0) {

        vehiclesContainer.innerHTML = `
            <div class="vehicle-empty">
                <h3>${getVehicleText("noVehiclesFound", "No Vehicles Found")}</h3>
                <p>${getVehicleText(
                    "addFirstVehicle",
                    "Add your first vehicle to start managing its documents."
                )}</p>
            </div>
        `;

        return;
    }

    list.forEach(vehicle => {

        const card = document.createElement("div");
        card.className = "vehicle-card";

        let translatedType = vehicle.vehicle_type || "";

        const typeTranslations = {
            Car: getVehicleText("car", "Car"),
            Truck: getVehicleText("truck", "Truck"),
            Van: getVehicleText("van", "Van"),
            Other: getVehicleText("other", "Other")
        };

        if (typeTranslations[vehicle.vehicle_type]) {
            translatedType = typeTranslations[vehicle.vehicle_type];
        }

        card.innerHTML = `
            <div class="vehicle-card-header">
                <h3>${escapeHTML(vehicle.vehicle_name)}</h3>

                <span class="vehicle-plate">
                    ${escapeHTML(vehicle.plate_number)}
                </span>
            </div>

            <p class="vehicle-type">
                ${escapeHTML(
                    translatedType ||
                    getVehicleText("notSpecified", "Not specified")
                )}
            </p>

            <p class="vehicle-notes">
                ${escapeHTML(
                    vehicle.notes ||
                    getVehicleText("noAdditionalNotes", "No additional notes")
                )}
            </p>

            <div class="vehicle-actions">

                <button
                    class="vehicle-details-btn"
                    data-id="${escapeHTML(vehicle.id)}">

                    ${getVehicleText("viewDocuments", "View Documents")}

                </button>

                <button
                    class="vehicle-delete-btn"
                    data-id="${escapeHTML(vehicle.id)}">

                    ${getVehicleText("delete", "Delete")}

                </button>

            </div>
        `;

        vehiclesContainer.appendChild(card);
    });
}


// ======================================
// PREVENT HTML INJECTION
// ======================================

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


// ======================================
// OPEN MODAL
// ======================================

addVehicleBtn.addEventListener("click", () => {

    if (!canManageData()) return;

    vehicleForm.reset();
    resetDocumentFields();

    vehicleModal.classList.add("show");
});


// ======================================
// CLOSE MODAL
// ======================================

function closeVehicleModal() {

    vehicleModal.classList.remove("show");
}

closeModalBtn.addEventListener("click", closeVehicleModal);
cancelModalBtn.addEventListener("click", closeVehicleModal);


// ======================================
// COLLECT VEHICLE DOCUMENTS
// ======================================

function collectVehicleDocuments(vehicleId) {

    const documents = [];

    // BUSINESS CARD

    const businessCardExpiry =
        document.getElementById("businessCardExpiry").value;

    if (businessCardExpiry) {

        documents.push({
            vehicle_id: vehicleId,
            document_type: "business_card",
            expiry_date: businessCardExpiry
        });
    }


    // INSURANCE - MULTIPLE RECORDS

    document.querySelectorAll(".insurance-expiry").forEach(input => {

        if (input.value) {

            documents.push({
                vehicle_id: vehicleId,
                document_type: "insurance",
                expiry_date: input.value
            });
        }
    });


    // PARKING CARD

    const parkingStart =
        document.getElementById("parkingStart").value;

    const parkingExpiry =
        document.getElementById("parkingExpiry").value;

    if (parkingStart || parkingExpiry) {

        documents.push({
            vehicle_id: vehicleId,
            document_type: "parking_card",
            start_date: parkingStart || null,
            expiry_date: parkingExpiry || null
        });
    }


    // BUSINESS LICENSE

    const licenseExpiry =
        document.getElementById("licenseExpiry").value;

    if (licenseExpiry) {

        documents.push({
            vehicle_id: vehicleId,
            document_type: "business_license",
            expiry_date: licenseExpiry
        });
    }


    // OIL - MULTIPLE RECORDS

    document.querySelectorAll(".oil-record").forEach(input => {

        const oilRecord = input.value.trim();

        if (oilRecord) {

            documents.push({
                vehicle_id: vehicleId,
                document_type: "oil",
                document_number: oilRecord
            });
        }
    });

    return documents;
}


// ======================================
// ADD VEHICLE
// ======================================

vehicleForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (!canManageData()) {

        alert(getVehicleText(
            "unauthorized",
            "You are not authorized to add vehicles."
        ));

        return;
    }

    const newVehicle = {

        vehicle_name: vehicleName.value.trim(),

        plate_number: plateNumber.value.trim(),

        vehicle_type: vehicleType.value || null,

        notes: vehicleNotes.value.trim() || null

    };

    if (!newVehicle.vehicle_name || !newVehicle.plate_number) {

        alert(getVehicleText(
            "requiredVehicleFields",
            "Please enter the vehicle name and plate number."
        ));

        return;
    }

    const submitBtn = vehicleForm.querySelector(
        'button[type="submit"]'
    );

    submitBtn.disabled = true;

    try {

        // STEP 1: SAVE VEHICLE

        const { data: insertedVehicle, error: vehicleError } =
            await supabaseClient
                .from("vehicles")
                .insert([newVehicle])
                .select("id")
                .single();

        if (vehicleError) throw vehicleError;


        // STEP 2: COLLECT DOCUMENTS

        const documents = collectVehicleDocuments(insertedVehicle.id);


        // STEP 3: SAVE DOCUMENTS

        if (documents.length > 0) {

            const { error: documentsError } = await supabaseClient
                .from("vehicle_documents")
                .insert(documents);

            if (documentsError) {

                // Remove incomplete vehicle if its documents fail to save.

                await supabaseClient
                    .from("vehicles")
                    .delete()
                    .eq("id", insertedVehicle.id);

                throw documentsError;
            }
        }


        alert(getVehicleText(
            "vehicleAddedSuccessfully",
            "Vehicle added successfully!"
        ));

        closeVehicleModal();

        vehicleForm.reset();
        resetDocumentFields();

        await loadVehicles();

    } catch (error) {

        console.error("Error adding vehicle:", error);

        alert(error.message);

    } finally {

        submitBtn.disabled = false;
    }
});


// ======================================
// SEARCH VEHICLES
// ======================================

searchVehicle.addEventListener("input", () => {

    const searchValue = searchVehicle.value.toLowerCase().trim();

    const filteredVehicles = vehicles.filter(vehicle =>

        (vehicle.vehicle_name || "")
            .toLowerCase()
            .includes(searchValue) ||

        (vehicle.plate_number || "")
            .toLowerCase()
            .includes(searchValue)

    );

    displayVehicles(filteredVehicles);
});


// ======================================
// VEHICLE ACTIONS
// ======================================

vehiclesContainer.addEventListener("click", async (event) => {

    const detailsBtn = event.target.closest(".vehicle-details-btn");

    const deleteBtn = event.target.closest(".vehicle-delete-btn");


    // VIEW DOCUMENTS

    if (detailsBtn) {

        const vehicleId = detailsBtn.dataset.id;

        window.location.href =
            `vehicle-details.html?id=${encodeURIComponent(vehicleId)}`;
    }


    // DELETE VEHICLE

    if (deleteBtn) {

        if (!canManageData()) return;

        const vehicleId = deleteBtn.dataset.id;

        const confirmed = confirm(
            getVehicleText(
                "confirmDeleteVehicle",
                "Are you sure you want to delete this vehicle and its documents?"
            )
        );

        if (!confirmed) return;

        try {

            const { error } = await supabaseClient
                .from("vehicles")
                .delete()
                .eq("id", vehicleId);

            if (error) throw error;

            alert(getVehicleText(
                "vehicleDeletedSuccessfully",
                "Vehicle deleted successfully!"
            ));

            await loadVehicles();

        } catch (error) {

            console.error("Error deleting vehicle:", error);

            alert(error.message);
        }
    }
});


// ======================================
// INITIALIZE
// ======================================

resetDocumentFields();
loadVehicles();
