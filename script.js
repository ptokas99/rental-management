const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycby9mgvaYaI-tjGuCvitY_Zke5468sQCqVlFiRUZjpyvlxYe3WTLKJDfv7SlOcxElfD-pQ/exec";

let tenants = [];

window.onload = function () {
  resetActionView();
  loadDashboard();
};

async function saveTenant() {
  const property = document.getElementById("property").value;

  if (!property) {
    alert("Please select a property before adding a tenant.");
    return;
  }
  const tenantId = document.getElementById("tenantId").value;

  const payment = getPaymentArrangement();

if (payment.error) {
  alert(payment.error);
  return;
}

if (payment.configured && payment.remaining !== 0) {

  alert(
    "Please check the Rent Payment Arrangement.\n\n" +
    "Monthly Rent: " +
    formatPaymentAmount(payment.rent) + "\n" +
    "Total Allocated: " +
    formatPaymentAmount(payment.allocated) + "\n\n" +
    "Cash and bank amounts must equal the monthly rent."
  );

  return;
}

  const aadharFile = document.getElementById("aadharDocument").files[0];
  const rentAgreementFile = document.getElementById("rentAgreementDocument").files[0];
  const policeFile = document.getElementById("policeVerificationDocument").files[0];

  const tenant = {
    action: tenantId ? "edit" : "add",
    id: tenantId,

    property: document.getElementById("property").value,
    flatNo: document.getElementById("flatNo").value,
    tenant: document.getElementById("tenant").value,
    mobile: document.getElementById("mobile").value,
    tenantType: document.getElementById("tenantType").value,
    rent: document.getElementById("rent").value,

cashAmount: payment.cashValue,

bankPaymentSplit: payment.bankPaymentSplit,

notes: document.getElementById("tenantNotes").value.trim(),
    rentDueDay: document.getElementById("rentDueDay").value,
    advance: document.getElementById("advance").value || 0,
    security: document.getElementById("security").value || 0,
    water: document.getElementById("water").value || 0,
    maintenance: document.getElementById("maintenance").value || 0,
    electricityType: document.getElementById("electricityType").value,
    electricityUnitCharge: document.getElementById("electricityUnitCharge").value || "",
    electricityCaNumber: document.getElementById("electricityCaNumber").value.trim(),
    rentAgreementDueDate: document.getElementById("rentAgreementDueDate").value,

    aadharBase64: await fileToBase64(aadharFile),
    aadharName: aadharFile ? aadharFile.name : "",
    aadharType: aadharFile ? aadharFile.type : "",

    rentAgreementBase64: await fileToBase64(rentAgreementFile),
    rentAgreementName: rentAgreementFile ? rentAgreementFile.name : "",
    rentAgreementType: rentAgreementFile ? rentAgreementFile.type : "",

    policeBase64: await fileToBase64(policeFile),
    policeName: policeFile ? policeFile.name : "",
    policeType: policeFile ? policeFile.type : "",

    removeAadhar: document.getElementById("removeAadhar").checked,
    removeRentAgreement: document.getElementById("removeRentAgreement").checked,
    removePoliceVerification: document.getElementById("removePoliceVerification").checked
  };

  console.log("Saving tenant with files:", tenant);

  await sendToGoogleSheets(tenant);

  clearForm();

  const selectedProperty = document.getElementById("selectedProperty").value;

  if (selectedProperty) {
    loadTenantsByProperty(selectedProperty);
  }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve("");
      return;
    }

    const reader = new FileReader();

    reader.onload = function () {
      resolve(reader.result.split(",")[1]);
    };

    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function loadTenantsByProperty(property) {
  const response = await fetch(GOOGLE_SCRIPT_URL);
  const allTenants = await response.json();

  tenants = allTenants.filter(t => t.property === property);

  renderTenants();
}

function renderTenants() {
  const list = document.getElementById("tenantList");
  list.innerHTML = "";

  if (tenants.length === 0) {
    list.innerHTML = "<p>No tenants found for this property.</p>";
    return;
  }

  tenants.forEach((tenant) => {
    let actionButton = "";

    if (currentAction === "edit") {
      actionButton = `
        <button class="edit-btn" onclick="editTenant('${tenant.id}')">
          Edit This Tenant
        </button>
      `;
    }

    if (currentAction === "delete") {
      actionButton = `
        <button class="danger" onclick="deleteTenant('${tenant.id}')">
          Delete This Tenant
        </button>
      `;
    }

    list.innerHTML += `
      <div class="tenant">
        <h3>${tenant.tenant}</h3>
        <p><strong>Property:</strong> ${tenant.property}</p>
        <p><strong>Flat No:</strong> ${tenant.flatNo}</p>
        <p><strong>Rent:</strong> ₹${tenant.rent}</p>
        <p><strong>Rent Due:</strong> ${tenant.rentDueDay ? tenant.rentDueDay + getDaySuffix(tenant.rentDueDay) + " of every month" : "Not set"}</p>
        <p><strong>Onboarded:</strong> ${calculateOnboardedDate(tenant.rentAgreementDueDate)}</p>
        <p><strong>Agreement Due:</strong> ${tenant.rentAgreementDueDate || "N/A"}</p>
        <p><strong>Mobile:</strong> ${tenant.mobile || "N/A"}</p>
        <p><strong>Tenant Type:</strong> ${tenant.tenantType || "Residential"}</p>
        ${renderPaymentArrangement(tenant)}
        <div class="message-status">

  <div>
    👋 <strong>Welcome:</strong>
    ${formatWhatsAppStatus(
      tenant.messageStatus?.tenant_onboarding
    )}
  </div>

  <div>
    🔔 <strong>Rent:</strong>
    ${formatWhatsAppStatus(
      tenant.messageStatus?.rent_due_reminder
    )}
  </div>

  <div>
    ⚡ <strong>Electricity:</strong>
    ${formatWhatsAppStatus(
      tenant.messageStatus?.electricity_bill_reminder
    )}
  </div>

</div>

        <div class="action-buttons">

          ${actionButton}

          <button
            class="reminder-btn"
            onclick="activateRentReminder('${tenant.id}')">
            🔔 Send Reminder
          </button>

          <button
            class="paid-btn"
            onclick="stopRentReminder('${tenant.id}')">
            ✓ Mark Paid
          </button>

          <button
            class="agreement-btn"
            onclick="generateAgreement('${tenant.id}')">
            Generate Agreement
          </button>

          <button
            class="welcome-btn"
            onclick="sendOnboardingMessage('${tenant.id}')">
            👋 Send Welcome Message
          </button>

        </div>
      </div>
    `;
  });
}

function calculateOnboardedDate(dueDate) {
  if (!dueDate) return "N/A";

  const date = new Date(dueDate);
  date.setMonth(date.getMonth() - 11);

  return date.toLocaleDateString("en-IN");
}

function editTenant(id) {
  const tenant = tenants.find(t => String(t.id) === String(id));

  console.log("TENANT RECEIVED FOR EDIT:", tenant);

  document.getElementById("tenantId").value = tenant.id;
  document.getElementById("property").value = tenant.property;
  document.getElementById("flatNo").value = tenant.flatNo;
  document.getElementById("tenant").value = tenant.tenant;
  document.getElementById("mobile").value = tenant.mobile || "";
  document.getElementById("tenantType").value = tenant.tenantType || "Residential";
  document.getElementById("rent").value = tenant.rent;
  document.getElementById("rentDueDay").value = tenant.rentDueDay || "";
  document.getElementById("advance").value = tenant.advance || 0;
  document.getElementById("security").value = tenant.security || 0;
  document.getElementById("water").value = tenant.water || 0;
  document.getElementById("maintenance").value = tenant.maintenance || 0;
  document.getElementById("electricityType").value = tenant.electricityType || "Paid by tenant directly";
  document.getElementById("electricityCaNumber").value = tenant.electricityCaNumber || "";
  document.getElementById("electricityUnitCharge").value = tenant.electricityUnitCharge || "";
  document.getElementById("rentAgreementDueDate").value = tenant.rentAgreementDueDate || "";
  document.getElementById("tenantFormCard").style.display = "block";
  document.getElementById("tenantListCard").style.display = "none";
  document.getElementById("property").disabled = true;
  document.getElementById("formTitle").innerText = "Edit Tenant";

  document.getElementById("formTitle").innerText = "Edit Tenant";
  updateDocumentStatus(tenant);

loadPaymentArrangement(tenant);

toggleElectricityUnit();

window.scrollTo(0, 0);
}

async function deleteTenant(id) {
  const confirmDelete = confirm("Are you sure you want to delete this tenant?");

  if (!confirmDelete) return;

  await sendToGoogleSheets({
    action: "delete",
    id: id
  });

  const selectedProperty = document.getElementById("selectedProperty").value;

  if (selectedProperty) {
    loadTenantsByProperty(selectedProperty);
  }
}

async function sendToGoogleSheets(data) {
  console.log("Sending to Apps Script:", data);

  try {
    await fetch(GOOGLE_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors",
      body: JSON.stringify(data)
    });

    console.log("Request sent to Apps Script");
  } catch (error) {
    console.log("Fetch error:", error);
  }
}

function clearForm() {
  document.getElementById("tenantId").value = "";
  document.getElementById("property").value = "";
  document.getElementById("flatNo").value = "";
  document.getElementById("tenant").value = "";
  document.getElementById("rent").value = "";
  document.getElementById("rentDueDay").value = "";
  document.getElementById("advance").value = "0";
  document.getElementById("security").value = "0";
  document.getElementById("water").value = "0";
  document.getElementById("maintenance").value = "0";
  document.getElementById("electricityType").value = "Paid by tenant directly";
  document.getElementById("electricityUnitCharge").value = "";
  document.getElementById("rentAgreementDueDate").value = "";
  document.getElementById("formTitle").innerText = "Add Tenant";
  document.getElementById("property").disabled = false;
  document.getElementById("removeAadhar").checked = false;
  document.getElementById("removeRentAgreement").checked = false;
  document.getElementById("removePoliceVerification").checked = false;
  document.getElementById("documentStatusBox").style.display = "none";
  document.getElementById("tenantType").value = "Residential";
  document.getElementById("electricityCaNumber").value = "";

clearPaymentArrangement();

toggleElectricityUnit();
}

function toggleElectricityUnit() {
  const electricityType = document.getElementById("electricityType").value;
  const unitBox = document.getElementById("electricityUnitBox");
  const unitField = document.getElementById("electricityUnitCharge");

  if (electricityType === "Paid by tenant per unit charge") {
    unitBox.style.display = "block";
  } else {
    unitBox.style.display = "none";
    unitField.value = "";
  }
}

let currentAction = "";

function getSelectedProperty() {
  return document.getElementById("selectedProperty").value;
}

function resetActionView() {
  currentAction = "";
  document.getElementById("tenantFormCard").style.display = "none";
  document.getElementById("tenantListCard").style.display = "none";
  clearForm();
}

function showAddTenantForm() {
  const property = getSelectedProperty();

  if (!property) {
    alert("Please select a property first");
    return;
  }

  currentAction = "add";

  document.getElementById("tenantFormCard").style.display = "block";
  document.getElementById("tenantListCard").style.display = "none";

  clearForm();

  document.getElementById("property").value = property;
  document.getElementById("property").disabled = true;
  document.getElementById("formTitle").innerText = "Add Tenant";
}

function showEditTenants() {
  const property = getSelectedProperty();

  if (!property) {
    alert("Please select a property first");
    return;
  }

  currentAction = "edit";

  document.getElementById("tenantFormCard").style.display = "none";
  document.getElementById("tenantListCard").style.display = "block";
  document.getElementById("tenantListTitle").innerText = "Select Tenant to Edit";

  loadTenantsByProperty(property);
}

function showDeleteTenants() {
  const property = getSelectedProperty();

  if (!property) {
    alert("Please select a property first");
    return;
  }

  currentAction = "delete";

  document.getElementById("tenantFormCard").style.display = "none";
  document.getElementById("tenantListCard").style.display = "block";
  document.getElementById("tenantListTitle").innerText = "Select Tenant to Delete";

  loadTenantsByProperty(property);
}

async function loadDashboard() {
  const response = await fetch(GOOGLE_SCRIPT_URL);
  const allTenants = await response.json();

  const propertyTotals = {};

  allTenants.forEach((tenant) => {
    if (!tenant.tenant || !tenant.property) return;

    const property = tenant.property;

    const rent = Number(tenant.rent) || 0;
    const water = Number(tenant.water) || 0;
    const maintenance = Number(tenant.maintenance) || 0;

    const monthlyCollection = rent + water + maintenance;

    // Calculate rent payment distribution

const cashRent = Number(tenant.cashAmount) || 0;

const bankAccounts = Array.isArray(tenant.bankPaymentSplit)
  ? tenant.bankPaymentSplit
  : [];

const bankRent = bankAccounts.reduce(
  (sum, account) =>
    sum + (Number(account?.amount) || 0),
  0
);

const unallocatedRent = Math.round(
  (rent - cashRent - bankRent) * 100
) / 100;

    if (!propertyTotals[property]) {
      propertyTotals[property] = {
  totalCollection: 0,
  totalRent: 0,
  totalWater: 0,
  totalMaintenance: 0,
  totalCashRent: 0,
  totalBankRent: 0,
  totalUnallocatedRent: 0,
  tenantCount: 0
};
    }

    propertyTotals[property].totalCollection += monthlyCollection;
    propertyTotals[property].totalRent += rent;
    propertyTotals[property].totalWater += water;
    propertyTotals[property].totalMaintenance += maintenance;
    propertyTotals[property].totalCashRent += cashRent;

propertyTotals[property].totalBankRent += bankRent;

propertyTotals[property].totalUnallocatedRent += unallocatedRent;
    propertyTotals[property].tenantCount += 1;
  });

  renderDashboard(propertyTotals);
}

function renderDashboard(propertyTotals) {
  const dashboard = document.getElementById("dashboardList");
  dashboard.innerHTML = "";

  let grandTotal = 0;

  Object.keys(propertyTotals).forEach((property) => {
    grandTotal += propertyTotals[property].totalCollection;
  });

  dashboard.innerHTML = `
    <div class="total-card">
      <h2>Total Monthly Collection</h2>
      <h1>₹${grandTotal.toLocaleString("en-IN")}</h1>
    </div>

    <div class="dashboard-grid">
      ${Object.keys(propertyTotals).map((property) => `
        <div class="property-card">
          <h3>${property}</h3>

          <div class="stat-row">
            <strong>Tenants</strong>
            <span>${propertyTotals[property].tenantCount}</span>
          </div>

          <div class="stat-row">
            <strong>Rent</strong>
            <span>₹${propertyTotals[property].totalRent.toLocaleString("en-IN")}</span>
          </div>

          <!-- RENT PAYMENT DISTRIBUTION -->

<div class="dashboard-payment-split">

  <h4>Rent Distribution</h4>

  <div class="stat-row cash-rent-row">
    <strong>💵 Cash Rent</strong>
    <span>
      ${formatPaymentAmount(
        propertyTotals[property].totalCashRent
      )}
    </span>
  </div>

  <div class="stat-row bank-rent-row">
    <strong>🏦 Bank Rent</strong>
    <span>
      ${formatPaymentAmount(
        propertyTotals[property].totalBankRent
      )}
    </span>
  </div>

  <div class="rent-distribution-bar">

    <div
      class="cash-rent-bar"
      style="width: ${
        propertyTotals[property].totalRent > 0
          ? Math.max(0, Math.min(100,
              propertyTotals[property].totalCashRent /
              propertyTotals[property].totalRent * 100
            ))
          : 0
      }%"
    ></div>

    <div
      class="bank-rent-bar"
      style="width: ${
        propertyTotals[property].totalRent > 0
          ? Math.max(0, Math.min(100,
              propertyTotals[property].totalBankRent /
              propertyTotals[property].totalRent * 100
            ))
          : 0
      }%"
    ></div>

  </div>

  ${
    Math.round(
      propertyTotals[property].totalUnallocatedRent * 100
    ) !== 0

    ? `
      <div class="unallocated-rent-row">
        ${
          propertyTotals[property].totalUnallocatedRent > 0
            ? "⚠ Unallocated Rent"
            : "⚠ Overallocated Rent"
        }

        <strong>
          ${formatPaymentAmount(
            Math.abs(
              propertyTotals[property].totalUnallocatedRent
            )
          )}
        </strong>
      </div>
    `

    : ""
  }

</div>

          <div class="stat-row">
            <strong>Water</strong>
            <span>₹${propertyTotals[property].totalWater.toLocaleString("en-IN")}</span>
          </div>

          <div class="stat-row">
            <strong>Maintenance</strong>
            <span>₹${propertyTotals[property].totalMaintenance.toLocaleString("en-IN")}</span>
          </div>

          <div class="collection-badge">
            ₹${propertyTotals[property].totalCollection.toLocaleString("en-IN")} / month
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

async function generateAgreement(id) {
  const confirmGenerate = confirm("Generate rent agreement for this tenant?");

  if (!confirmGenerate) return;

  const tenant = tenants.find(t => String(t.id) === String(id));

  const ownerName = prompt("Enter Owner / Lessor Name:");
  if (!ownerName) return;

  const ownerAddress = prompt("Enter Owner / Lessor Address:");
  if (!ownerAddress) return;

  const ownerAadhaar = prompt("Enter Owner Aadhaar:");
  if (!ownerAadhaar) return;

  const tenantAddress = prompt("Enter Tenant / Lessee Address:");
  const tenantAadhaar = prompt("Enter Tenant Aadhaar:");

  const propertyAddress = prompt(
    "Enter complete rented property address:\nExample: J-128, Third Floor Flat No. 303, Mohammad Pur, RK Puram, New Delhi - 110066"
  );
  if (!propertyAddress) return;

  const startDate = prompt("Enter Agreement Start Date:\nExample: 01/01/2026");
  if (!startDate) return;

  const fixtures = prompt(
    "Enter Fixtures & Fittings:\nExample: Geyser, Refrigerator, Almirah\nLeave blank if none."
  );

  let businessUse = "";

  if (tenant.tenantType === "Commercial") {
    businessUse = prompt(
      "Enter Business Use Number:\n\n" +
      "1. Office\n" +
      "2. Consultancy Office\n" +
      "3. Retail Shop\n" +
      "4. Boutique\n" +
      "5. Medical Clinic\n" +
      "6. Dental Clinic\n" +
      "7. Salon & Spa\n" +
      "8. Restaurant / Café\n" +
      "9. Warehouse\n" +
      "10. Coaching Institute\n" +
      "11. Pharmacy\n" +
      "12. Electronics Store\n" +
      "13. Other"
    );
  
    const businessOptions = {
      "1": "Office",
      "2": "Consultancy Office",
      "3": "Retail Shop",
      "4": "Boutique",
      "5": "Medical Clinic",
      "6": "Dental Clinic",
      "7": "Salon & Spa",
      "8": "Restaurant / Café",
      "9": "Warehouse",
      "10": "Coaching Institute",
      "11": "Pharmacy",
      "12": "Electronics Store"
    };
  
    if (businessUse === "13") {
      businessUse = prompt("Enter custom business use:");
    } else {
      businessUse = businessOptions[businessUse];
    }
  
    if (!businessUse) {
      alert("Business use is required for commercial agreement.");
      return;
    }
  }

  console.log("Tenant type:", tenant.tenantType);
  console.log("Business Use:", businessUse);

  await sendToGoogleSheets({
    action: "generateAgreement",
    id: id,
    ownerName: ownerName,
    ownerAddress: ownerAddress,
    ownerAadhaar: ownerAadhaar,
    tenantAddress: tenantAddress || "",
    tenantAadhaar: tenantAadhaar || "",
    propertyAddress: propertyAddress,
    startDate: startDate,
    fixtures: fixtures || "",
    businessUse: businessUse
  });

  alert("Rent agreement generated. Please refresh tenants after a few seconds.");

  const selectedProperty = document.getElementById("selectedProperty").value;

  if (selectedProperty) {
    loadTenantsByProperty(selectedProperty);
  }
}

function updateDocumentStatus(tenant) {
  document.getElementById("documentStatusBox").style.display = "block";

  setDocumentStatus(
    "aadharStatus",
    "Aadhar",
    tenant.aadharLink
  );

  setDocumentStatus(
    "rentAgreementStatus",
    "Rent Agreement",
    tenant.rentAgreementLink
  );

  setDocumentStatus(
    "policeStatus",
    "Police Verification",
    tenant.policeVerificationLink
  );
}

function setDocumentStatus(elementId, label, link) {
  const element = document.getElementById(elementId);

  if (link) {
    element.innerHTML = `${label}: Present ✅`;
    element.className = "doc-status doc-present";
  } else {
    element.innerHTML = `${label}: Missing ❌`;
    element.className = "doc-status doc-missing";
  }
}

function getDaySuffix(day) {
  const n = Number(day);

  if (n >= 11 && n <= 13) {
    return "th";
  }

  switch (n % 10) {
    case 1: return "st";
    case 2: return "nd";
    case 3: return "rd";
    default: return "th";
  }
}

async function activateRentReminder(id) {
  const tenant = tenants.find(
    t => String(t.id) === String(id)
  );

  if (!tenant) {
    alert("Tenant not found.");
    return;
  }

  await sendToGoogleSheets({
    action: "setRentStatus",
    id: tenant.id,
    tenant: tenant.tenant,
    property: tenant.property,
    flatNo: tenant.flatNo,
    status: "Not Paid"
  });

  alert(
    "Reminder activated for " +
    tenant.tenant +
    " for the current month."
  );
}

async function stopRentReminder(id) {
  const tenant = tenants.find(
    t => String(t.id) === String(id)
  );

  if (!tenant) {
    alert("Tenant not found.");
    return;
  }

  await sendToGoogleSheets({
    action: "setRentStatus",
    id: tenant.id,
    tenant: tenant.tenant,
    property: tenant.property,
    flatNo: tenant.flatNo,
    status: "Paid"
  });

  alert(
    tenant.tenant +
    " marked as paid for the current month. Reminders stopped."
  );
}

async function sendOnboardingMessage(id) {
  const tenant = tenants.find(
    t => String(t.id) === String(id)
  );

  if (!tenant) {
    alert("Tenant not found.");
    return;
  }

  const confirmed = confirm(
    "Send welcome message to " +
    tenant.tenant +
    "?"
  );

  if (!confirmed) {
    return;
  }

  await sendToGoogleSheets({
    action: "sendOnboardingMessage",
    id: tenant.id,
    tenant: tenant.tenant,
    property: tenant.property,
    flatNo: tenant.flatNo,
    mobile: tenant.mobile
  });

  alert(
    "Welcome message sent to " +
    tenant.tenant +
    "."
  );
}

function formatWhatsAppStatus(status) {
  const value =
    String(status || "").toLowerCase();

  switch (value) {
    case "api accepted":
      return "Accepted";

    case "sent":
      return "Sent ✓";

    case "delivered":
      return "Delivered ✓✓";

    case "read":
      return "Read ✓✓";

    case "failed":
      return "Failed ❌";

    default:
      return "Not sent";
  }
}

async function openFestivalGreetingPopup() {
  const input = prompt(
    "🎉 Enter Festival Name:\n\nExample: Diwali, Holi, Christmas"
  );

  if (input === null) return;

  const festivalName = input.trim();

  if (!festivalName || festivalName.length > 100) {
    alert("Please enter a valid festival name.");
    return;
  }

  try {
    const previewUrl = new URL(GOOGLE_SCRIPT_URL);

    previewUrl.searchParams.set(
      "action",
      "festivalGreetingPreview"
    );

    previewUrl.searchParams.set(
      "festivalName",
      festivalName
    );

    const response = await fetch(previewUrl.toString());

    if (!response.ok) {
      throw new Error("Unable to load festival preview.");
    }

    const preview = await response.json();

    if (!preview.success) {
      throw new Error(preview.error || "Preview failed.");
    }

    const confirmed = confirm(
      "🎉 FESTIVAL GREETING PREVIEW\n\n" +
      "Festival: " + preview.festivalName + "\n" +
      "Total tenant records: " + preview.tenantRecords + "\n" +
      "Unique valid numbers: " + preview.uniqueValidNumbers + "\n" +
      "Duplicate numbers: " + preview.duplicateNumbers + "\n" +
      "Invalid numbers: " + preview.invalidNumbers + "\n" +
      "Previously attempted: " + preview.previouslyAttempted + "\n\n" +
      "ELIGIBLE RECIPIENTS: " + preview.eligibleRecipients + "\n\n" +
      "Click OK to send WhatsApp greetings.\n" +
      "Click Cancel to stop."
    );

    if (!confirmed) return;

    if (preview.eligibleRecipients === 0) {
      alert("No eligible recipients remain for this festival.");
      return;
    }

    const sendUrl = new URL(GOOGLE_SCRIPT_URL);

    sendUrl.searchParams.set(
      "action",
      "sendFestivalGreeting"
    );

    sendUrl.searchParams.set(
      "festivalName",
      festivalName
    );

    alert(
      "Sending festival greetings now.\n\n" +
      "Please keep this page open."
    );

    const sendResponse = await fetch(sendUrl.toString());

    if (!sendResponse.ok) {
      throw new Error("Unable to complete the sending request.");
    }

    const result = await sendResponse.json();

    if (!result.success) {
      throw new Error(result.error || "Sending failed.");
    }

    alert(
      "🎉 FESTIVAL GREETING RESULT\n\n" +
      "Festival: " + result.festivalName + "\n" +
      "Processed: " + result.processed + "\n" +
      "API Accepted: " + result.apiAccepted + "\n" +
      "Errors / Unconfirmed: " + result.errorsOrUnconfirmed + "\n\n" +
      "Check Festival Greeting Log for details."
    );

  } catch (error) {
    console.error("Festival Greeting Error:", error);

    alert(
      "Festival Greeting Error:\n\n" +
      error.message +
      "\n\nCheck Festival Greeting Log before retrying."
    );
  }
}

// =========================================
// RENT PAYMENT ARRANGEMENT
// =========================================

function formatPaymentAmount(amount) {
  return "₹" + Number(amount || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });
}

function addBankPaymentRow(owner = "", amount = "") {

  const container = document.getElementById("bankPaymentRows");

  const row = document.createElement("div");

  row.className = "bank-payment-row";

  row.innerHTML = `
    <div class="form-group">
      <label>Account Holder / Owner</label>
      <input
        type="text"
        class="bank-owner"
        placeholder="Enter owner name"
      >
    </div>

    <div class="form-group">
      <label>Amount (₹)</label>
      <input
        type="number"
        class="bank-amount"
        min="0"
        step="0.01"
        placeholder="Enter amount"
      >
    </div>

    <button
      type="button"
      class="remove-account-btn"
    >
      Remove
    </button>
  `;

  const ownerInput = row.querySelector(".bank-owner");
  const amountInput = row.querySelector(".bank-amount");

  ownerInput.value = owner;
  amountInput.value = amount;

  ownerInput.addEventListener(
    "input",
    updatePaymentArrangement
  );

  amountInput.addEventListener(
    "input",
    updatePaymentArrangement
  );

  row.querySelector(".remove-account-btn")
    .addEventListener("click", function () {
      row.remove();
      updatePaymentArrangement();
    });

  container.appendChild(row);

  updatePaymentArrangement();
}


// =========================================
// READ PAYMENT ARRANGEMENT
// =========================================

function getPaymentArrangement() {

  const rentInput = document.getElementById("rent");
  const cashInput = document.getElementById("cashAmount");

  const rent = Number(rentInput.value || 0);
  const cashAmount = Number(cashInput.value || 0);

  const bankPaymentSplit = [];

  let error = "";

  function validAmount(value) {
    return Number.isFinite(value) &&
      value >= 0 &&
      Math.abs(value * 100 - Math.round(value * 100)) < 0.000001 &&
      Number.isSafeInteger(Math.round(value * 100));
  }

  if (!validAmount(cashAmount) || cashInput.validity.badInput) {
    error = "Please enter a valid cash amount.";
  }

  const rows = document.querySelectorAll(
    "#bankPaymentRows .bank-payment-row"
  );

  rows.forEach(row => {

    const owner = row.querySelector(".bank-owner").value.trim();

    const amountInput = row.querySelector(".bank-amount");
    const amountText = amountInput.value;
    const amount = Number(amountText || 0);

    // Ignore completely empty account rows
    if (!owner && !amountText && !amountInput.validity.badInput) return;

    if (!owner) {
      error = "Please enter the account holder name.";
    }

    if (!validAmount(amount) || amount <= 0 || amountInput.validity.badInput) {
      error = "Please enter a valid positive bank amount.";
    }

    bankPaymentSplit.push({
      owner: owner,
      amount: amount
    });

  });

  // Calculate in paise to avoid decimal rounding issues
  const bankPaise = bankPaymentSplit.reduce(
    (sum, account) => sum + Math.round(account.amount * 100),
    0
  );

  const cashPaise = Math.round(cashAmount * 100);
  const rentPaise = Math.round(rent * 100);

  const allocatedPaise = cashPaise + bankPaise;

  const configured =
    cashInput.value !== "" ||
    bankPaymentSplit.length > 0;

  if (configured && (!validAmount(rent) || rent <= 0 || rentInput.validity.badInput)) {
    error = "Please enter a valid monthly rent.";
  }

  return {
    rent: rent,
    cashAmount: cashAmount,
    cashValue: cashInput.value === "" ? "" : cashAmount,
    bankPaymentSplit: bankPaymentSplit,
    bankTotal: bankPaise / 100,
    allocated: allocatedPaise / 100,
    remaining: (rentPaise - allocatedPaise) / 100,
    configured: configured,
    error: error
  };
}


// =========================================
// AUTOMATIC PAYMENT CALCULATIONS
// =========================================

function updatePaymentArrangement() {

  const payment = getPaymentArrangement();

  document.getElementById("paymentTotalRent").textContent =
    formatPaymentAmount(payment.rent);

  document.getElementById("paymentTotalCash").textContent =
    formatPaymentAmount(payment.cashAmount);

  document.getElementById("paymentTotalBank").textContent =
    formatPaymentAmount(payment.bankTotal);

  document.getElementById("paymentTotalAllocated").textContent =
    formatPaymentAmount(payment.allocated);

  document.getElementById("paymentRemaining").textContent =
    formatPaymentAmount(payment.remaining);

  const message = document.getElementById(
    "paymentValidationMessage"
  );

  message.className = "payment-validation";

  if (payment.error) {

    message.classList.add("invalid");
    message.textContent = payment.error;

  } else if (!payment.configured) {

    message.textContent =
      "Payment arrangement not configured (optional).";

  } else if (payment.remaining === 0) {

    message.classList.add("valid");

    message.textContent =
      "✓ Payment arrangement matches monthly rent.";

  } else if (payment.remaining > 0) {

    message.classList.add("warning");

    message.textContent =
      formatPaymentAmount(payment.remaining) +
      " rent amount is still unallocated.";

  } else {

    message.classList.add("invalid");

    message.textContent =
      "Allocated amount exceeds monthly rent by " +
      formatPaymentAmount(Math.abs(payment.remaining)) + ".";

  }

}


// =========================================
// CLEAR PAYMENT ARRANGEMENT
// =========================================

function clearPaymentArrangement() {

  document.getElementById("cashAmount").value = "";

  document.getElementById("bankPaymentRows").innerHTML = "";

  document.getElementById("tenantNotes").value = "";

  updatePaymentArrangement();

}


// =========================================
// LOAD SAVED PAYMENT ARRANGEMENT
// =========================================

function loadPaymentArrangement(tenant) {

  document.getElementById("cashAmount").value =
    tenant.cashAmount ?? "";

  document.getElementById("tenantNotes").value =
    tenant.notes || "";

  document.getElementById("bankPaymentRows").innerHTML = "";

  const accounts = Array.isArray(tenant.bankPaymentSplit)
    ? tenant.bankPaymentSplit
    : [];

  accounts.forEach(account => {

    if (!account || typeof account !== "object") return;

    addBankPaymentRow(
      account.owner || "",
      account.amount ?? ""
    );

  });

  updatePaymentArrangement();

}

// =========================================
// SAFE DISPLAY OF PAYMENT DETAILS
// =========================================

function escapePaymentText(value) {

  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

}

// =========================================
// RENDER SAVED PAYMENT ARRANGEMENT
// =========================================

function renderPaymentArrangement(tenant) {

  const rent = Number(tenant.rent) || 0;

  const cash = Number(tenant.cashAmount) || 0;

  const accounts = Array.isArray(tenant.bankPaymentSplit)
    ? tenant.bankPaymentSplit.filter(
        account => account && typeof account === "object"
      )
    : [];

  const notes = String(tenant.notes || "").trim();

  const bankTotal = accounts.reduce(
    (sum, account) =>
      sum + Math.round((Number(account.amount) || 0) * 100),
    0
  ) / 100;

  const allocated = (
    Math.round(cash * 100) +
    Math.round(bankTotal * 100)
  ) / 100;

  const remaining = (
    Math.round(rent * 100) -
    Math.round(allocated * 100)
  ) / 100;

  const configured =
    (
      tenant.cashAmount !== undefined &&
      tenant.cashAmount !== null &&
      tenant.cashAmount !== ""
    ) ||
    accounts.length > 0;

  let html = `
    <div class="tenant-payment-details">

      <h4>Rent Payment Arrangement</h4>
  `;

  if (!configured) {

    html += `
      <div class="payment-validation">
        Payment arrangement not configured.
      </div>
    `;

  } else {

    html += `
      <div class="tenant-payment-row">
        <span>💵 Cash</span>
        <strong>${formatPaymentAmount(cash)}</strong>
      </div>
    `;

    accounts.forEach(account => {

      html += `
        <div class="tenant-payment-row">
          <span>🏦 ${escapePaymentText(account.owner)}</span>
          <strong>
            ${formatPaymentAmount(account.amount)}
          </strong>
        </div>
      `;

    });

    html += `
      <div class="tenant-payment-row">
        <span>Total Bank Amount</span>
        <strong>${formatPaymentAmount(bankTotal)}</strong>
      </div>

      <div class="tenant-payment-row tenant-payment-total">
        <span>Total Allocated Rent</span>
        <strong>${formatPaymentAmount(allocated)}</strong>
      </div>
    `;

    if (remaining === 0) {

      html += `
        <div class="payment-validation valid">
          ✓ Fully allocated
        </div>
      `;

    } else if (remaining > 0) {

      html += `
        <div class="payment-validation warning">
          ${formatPaymentAmount(remaining)} unallocated
        </div>
      `;

    } else {

      html += `
        <div class="payment-validation invalid">
          ${formatPaymentAmount(Math.abs(remaining))}
          overallocated
        </div>
      `;

    }

  }

  html += `</div>`;

  if (notes) {

    html += `
      <div class="tenant-notes-display"><strong>📝 Tenant Notes</strong><br>${escapePaymentText(notes)}</div>
    `;

  }

  return html;

}
