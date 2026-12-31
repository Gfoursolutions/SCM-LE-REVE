// ======================================
// LA REVE - VEHICLE DETAILS
// ======================================

const vehicleInformation = document.getElementById("vehicleInformation");
const vehicleDocuments = document.getElementById("vehicleDocuments");

// ======================================
// TRANSLATIONS
// ======================================

function getDetailsText(key, fallback) {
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
// GET VEHICLE ID
// ======================================

const urlParams = new URLSearchParams(window.location.search);
const vehicleId = urlParams.get("id");

// ======================================
// FORMAT DATE
// ======================================

function formatDate(date) {
    if (!date) return getDetailsText("notSpecified", "Not specified");

    const parts = date.split("-");
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

// ======================================
// DISPLAY VEHICLE INFORMATION
// ======================================

function displayVehicle(vehicle) {

    vehicleInformation.innerHTML = `

        <div class="vehicle-info-item">
            <span>${getDetailsText("vehicleName", "Vehicle Name")}</span>
            <strong>${escapeHTML(vehicle.vehicle_name)}</strong>
        </div>

        <div class="vehicle-info-item">
            <span>${getDetailsText("plateNumber", "Plate Number")}</span>
            <strong>${escapeHTML(vehicle.plate_number)}</strong>
        </div>

        <div class="vehicle-info-item">
            <span>${getDetailsText("vehicleType", "Vehicle Type")}</span>
            <strong>${escapeHTML(vehicle.vehicle_type || getDetailsText("notSpecified", "Not specified"))}</strong>
        </div>

        <div class="vehicle-info-item">
            <span>${getDetailsText("vehicleNotes", "Notes")}</span>
            <strong>${escapeHTML(vehicle.notes || getDetailsText("noAdditionalNotes", "No additional notes"))}</strong>
        </div>

    `;
}

// ======================================
// DOCUMENT TRANSLATIONS
// ======================================

const documentNames = {
    business_card: "businessCard",
    insurance: "insurance",
    parking_card: "parkingCard",
    business_license: "businessLicense",
    oil: "oil"
};

// ======================================
// DISPLAY DOCUMENTS
// ======================================

function displayDocuments(documents) {

    vehicleDocuments.innerHTML = "";

    const documentTypes = [
        "business_card",
        "insurance",
        "parking_card",
        "business_license",
        "oil"
    ];

    documentTypes.forEach(type => {

        const records = documents.filter(doc => doc.document_type === type);

        const card = document.createElement("div");
        card.className = "document-card";

        const title = getDetailsText(
            documentNames[type],
            type.replace("_", " ")
        );

        let content = `<h3>${title}</h3>`;

        if (records.length === 0) {

            content += `
                <p>${getDetailsText("noDocuments", "No records available.")}</p>
            `;

        } else {

            records.forEach(record => {

                if (type === "oil") {

                    content += `
                        <div class="document-record">
                            <span>${getDetailsText("oilRecord", "Oil Record")}</span>
                            <strong>${escapeHTML(record.document_number || "")}</strong>
                        </div>
                    `;

                } else if (type === "parking_card") {

                    content += `
                        <div class="document-record">
                            <span>${getDetailsText("startDate", "Start Date")}</span>
                            <strong>${formatDate(record.start_date)}</strong>
                        </div>

                        <div class="document-record">
                            <span>${getDetailsText("expiryDate", "Expiry Date")}</span>
                            <strong>${formatDate(record.expiry_date)}</strong>
                        </div>
                    `;

                } else {

                    content += `
                        <div class="document-record">
                            <span>${getDetailsText("expiryDate", "Expiry Date")}</span>
                            <strong>${formatDate(record.expiry_date)}</strong>
                        </div>
                    `;
                }

            });

        }

        card.innerHTML = content;
        vehicleDocuments.appendChild(card);

    });
}

// ======================================
// ESCAPE HTML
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
// LOAD VEHICLE DETAILS
// ======================================

async function loadVehicleDetails() {

    if (!vehicleId) {

        vehicleInformation.innerHTML =
            `<p>${getDetailsText("vehicleNotFound", "Vehicle not found.")}</p>`;

        vehicleDocuments.innerHTML = "";
        return;
    }

    try {

        // LOAD VEHICLE

        const { data: vehicle, error: vehicleError } =
            await supabaseClient
                .from("vehicles")
                .select("*")
                .eq("id", vehicleId)
                .single();

        if (vehicleError) throw vehicleError;

        displayVehicle(vehicle);

        // LOAD DOCUMENTS

        const { data: documents, error: documentsError } =
            await supabaseClient
                .from("vehicle_documents")
                .select("*")
                .eq("vehicle_id", vehicleId);

        if (documentsError) throw documentsError;

        displayDocuments(documents || []);

    } catch (error) {

        console.error("Error loading vehicle details:", error);

        vehicleInformation.innerHTML =
            `<p>${getDetailsText("loadVehicleDetailsError", "Could not load vehicle details.")}</p>`;

        vehicleDocuments.innerHTML = "";

    }

}

// ======================================
// INITIALIZE
// ======================================

loadVehicleDetails();