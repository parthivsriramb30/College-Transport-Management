# College Transport Management System

A clean, responsive frontend web application for managing college transportation operations—built strictly with **HTML5**, **CSS3**, **Vanilla JavaScript**, and **browser LocalStorage** (no frameworks or external libraries).

---

## Project Structure

```text
college-transport-management/
│
├── index.html          # Semantic HTML5 layout, sidebar navigation, modules, and modals
├── css/
│   └── style.css       # Responsive CSS3 Grid/Flexbox dashboard styling
├── js/
│   └── script.js       # State management, LocalStorage persistence, CRUD, and allocations
└── README.md           # Documentation, module guide, JS reference, and test cases
```

---

## How to Run Using VS Code and Live Server

1. Open **Visual Studio Code**.
2. Go to **File > Open Folder...** and select the `college-transport-management` folder.
3. Install the **Live Server** extension (by Ritwick Dey) from the VS Code Extensions marketplace (`Ctrl+Shift+X`), if not already installed.
4. Open `index.html` in the editor.
5. Click **Go Live** in the bottom-right status bar (or right-click `index.html` and choose **Open with Live Server**).
6. The application will open in your default browser (for example, `http://127.0.0.1:5500/index.html`) ready for you to add routes, buses, drivers, and students.

---

## How Each Module Works

### 1. Dashboard (`#section-dashboard`)
- Displays 5 live summary cards: **Total Buses**, **Total Drivers**, **Registered Students**, **Transport Routes**, and **Students Using Transport**.
- Shows two summary tables: **Recently Added Buses** and **Recent Student Registrations**.
- Automatically recalculates statistics whenever records are added, edited, deleted, or allocated.

### 2. Bus Management (`#section-buses`)
- Supports creating, viewing, editing, and deleting college buses (`Bus ID`, `Registration Number`, `Bus Model`, `Seating Capacity`, `Assigned Route`, `Bus Status`).
- Includes live search by registration number/ID/model and dropdown filters for **Bus Status** (`Active` / `Maintenance`) and **Assigned Route**.
- Prevents duplicate bus IDs or registration numbers, blocks assigning a `Maintenance` bus to a route, and prevents assigning two buses to the same route.

### 3. Driver Management (`#section-drivers`)
- Manages driver records (`Driver ID`, `Driver Name`, `Phone Number`, `Driving Licence Number`, `Assigned Bus`).
- Supports searching by driver name/ID/licence and filtering by assignment status (`Assigned to Bus` / `Unassigned`).
- Enforces 10-digit phone number validation, unique licence numbers, and one-driver-per-bus rules.

### 4. Route Management (`#section-routes`)
- Manages transport routes (`Route ID`, `Route Name`, `Starting Point`, `Destination`, `Number of Stops`, `Departure Time`, `Arrival Time`).
- Validates that starting point and destination differ and that arrival time is later than departure time.
- Deleting a route cleanly unassigns any linked buses and students.

### 5. Student Management (`#section-students`)
- Manages student transport registrations (`Student ID`, `Student Name`, `Register Number`, `Department`, `Year of Study`, `Phone Number`, `Assigned Route`, `Assigned Bus`).
- Selecting a route automatically previews and links the active bus serving that route and enforces bus seating capacity.
- Supports searching by student name or register number and filtering by route.

### 6. Transport Allocation (`#section-allocations`)
- Provides three dedicated allocation forms:
  1. **Assign Bus to Route**
  2. **Assign Driver to Bus**
  3. **Assign Student to Route**
- Prevents invalid allocations:
  - Blocks assigning a bus that is already assigned to another route or in `Maintenance` status.
  - Blocks assigning a route that already has a bus.
  - Blocks assigning a driver already assigned to another bus, or assigning to a bus that already has a driver.
  - Blocks assigning a student already assigned to a route, assigning to a route without an active bus, or exceeding bus seating capacity.
- Displays live allocation overview tables with **Unassign** actions.

---

## Key JavaScript Functions (`js/script.js`)

| Function | Purpose |
| :--- | :--- |
| `createEmptyState()` | Returns an empty initial state object (`routes`, `buses`, `drivers`, `students`). |
| `loadState()` | Reads persisted JSON state from `localStorage` (`ctms_transport_records_v1`) or initializes empty arrays on first run. |
| `saveState(nextState)` | Saves the current `state` object back to `localStorage`. |
| `escapeHtml(value)` | Escapes special HTML characters before rendering dynamic table/form strings. |
| `generateNextId(list, prefix)` | Generates sequential IDs such as `BUS-101`, `DRV-101`, `RTE-101`, or `STU-101`. |
| `navigateToSection(sectionKey)` | Switches visible module sections and updates active sidebar navigation state without page reloads. |
| `showAlert(message, type)` | Displays dismissible success or error notification banners. |
| `openConfirmModal(options)` | Opens the reusable confirmation dialog before delete, unassign, or logout actions. |
| `renderAll()` | Re-renders the dashboard, filter dropdowns, module tables, and allocation views. |
| `renderDashboard()` | Updates the 5 statistic cards and recent buses/students tables. |
| `renderBusesTable()`, `renderDriversTable()`, `renderRoutesTable()`, `renderStudentsTable()` | Applies active search/filter criteria and renders each module's table rows. |
| `renderAllocations()` | Populates allocation form dropdowns and renders the Route-Bus-Driver and Student allocation tables. |
| `openRecordModal(entity, mode, recordId)` | Builds and opens the Add/Edit modal form dynamically for Bus, Driver, Route, or Student records. |

---

## Test Cases for Verification

| ID | Module | Test Scenario | Steps | Expected Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Initialization | First-time load | Clear `localStorage`, open `index.html` | Dashboard displays `0` for all 5 summary counters and empty-state messages in tables. |
| **TC-02** | Bus CRUD | Add a new bus | Open **Bus Management** > **+ Add New Bus** > enter valid details (`KA-01-CB-4055`, `Ashok Leyland`, `44`, `Unassigned`, `Active`) > **Save Record** | Bus appears in table, success alert displays, and Total Buses updates to `1`. |
| **TC-03** | Bus CRUD | Edit & delete a bus | Click **Edit** on the bus, change status to `Maintenance`, save; then click **Delete** and confirm | Status badge updates to `Maintenance`; after delete, bus is removed and Total Buses returns to `0`. |
| **TC-04** | Bus Search/Filter | Search & status filter | Add two buses, enter part of a registration number in bus search, and test status dropdown `Active` / `Maintenance` | Only matching buses render in the table. |
| **TC-05** | Driver CRUD | Add, validate phone, edit & delete | Try saving a driver with a 5-digit phone number; fix to 10 digits and save; edit name; delete | Invalid phone shows inline form error; valid save, edit, and delete update table and dashboard count. |
| **TC-06** | Route CRUD | Add & time validation | Try saving a route with arrival time earlier than departure time; fix arrival time > departure time and save | Validation blocks invalid times; valid route saves and appears in route dropdowns. |
| **TC-07** | Student CRUD | Register & search student | Register a student with unique Register No.; search by name and register number; edit & delete | Student saves with auto-linked bus if route has an active bus; search matches both name and register number. |
| **TC-08** | Allocation Rules | Prevent duplicate bus-to-route assignment | Create 2 routes (`RTE-101`, `RTE-102`) and 1 active bus (`BUS-101`), assign `BUS-101` to `RTE-101`, then try assigning `BUS-101` to `RTE-102` | Error alert blocks the duplicate assignment (`Bus ... is already assigned...`). |
| **TC-09** | Allocation Rules | Valid bus, driver, and student allocation | Assign an unassigned active bus to a route, an unassigned driver to that bus, and an unassigned student to that route | All three succeed; allocation tables update and Students Using Transport increments by 1. |
| **TC-10** | Persistence | LocalStorage retention | Refresh the browser (`F5`) after creating/allocating records | All added, edited, and allocated records remain intact after reload. |
