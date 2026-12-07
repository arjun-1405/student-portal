const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");
const { TextEncoder } = require("node:util");

const projectRoot = path.join(__dirname, "..");
const helperSource = fs.readFileSync(path.join(projectRoot, "js", "demo-auth.js"), "utf8");
const pageScriptSource = fs.readFileSync(path.join(projectRoot, "js", "script.js"), "utf8");
const supabaseAuthSource = fs.readFileSync(
    path.join(projectRoot, "js", "supabase-auth.js"),
    "utf8"
);
const dashboardSource = fs.readFileSync(path.join(projectRoot, "dashboard.html"), "utf8");

function makeStorage(initialValues) {
    const values = new Map(initialValues || []);
    return {
        values,
        getItem(key) { return values.has(key) ? values.get(key) : null; },
        setItem(key, value) { values.set(key, String(value)); },
        removeItem(key) { values.delete(key); }
    };
}

function makeElement(id, initial = {}) {
    const listeners = {};
    const classNames = new Set();
    const element = {
        id,
        children: [],
        hidden: false,
        value: initial.value || "",
        type: initial.type || "text",
        checked: false,
        disabled: false,
        textContent: "",
        attributes: {},
        style: {},
        listeners,
        classList: {
            add(...names) { names.forEach(function(name) { classNames.add(name); }); },
            remove(...names) { names.forEach(function(name) { classNames.delete(name); }); },
            contains(name) { return classNames.has(name); },
            toggle(name, force) {
                const shouldAdd = force === undefined ? !classNames.has(name) : Boolean(force);
                if (shouldAdd) classNames.add(name);
                else classNames.delete(name);
                return shouldAdd;
            }
        },
        addEventListener(type, handler) { listeners[type] = handler; },
        setAttribute(name, value) { this.attributes[name] = String(value); },
        getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null; },
        removeAttribute(name) { delete this.attributes[name]; },
        click() {
            if (listeners.click) listeners.click({ preventDefault() {}, target: this });
        },
        focus() { this.focused = true; },
        reset() {
            (initial.resetFields || []).forEach(function(field) { field.value = ""; });
        },
        append(...children) {
            this.children.push(...children);
        },
        appendChild(child) {
            this.children.push(child);
            return child;
        },
        replaceChildren(...children) {
            this.children = [...children];
        },
        reportValidity() {
            return true;
        }
    };
    Object.defineProperty(element, "className", {
        get() { return Array.from(classNames).join(" "); },
        set(value) {
            classNames.clear();
            String(value).split(/\s+/).filter(Boolean).forEach(function(name) { classNames.add(name); });
        }
    });
    return element;
}

function createMockSupabaseClient(options = {}) {
    const user = options.user || {
        id: "test-user-001",
        email: "student@example.test",
        user_metadata: { full_name: "Test Student" }
    };

    const store = {
        student_marks: [],
        student_attendance: [],
        student_courses: [],
        student_assignments: []
    };

    let nextId = 1;
    const queryLog = [];

    function projectRecord(record, columns) {
        if (!columns) return { ...record };

        return Object.fromEntries(
            columns.split(",").map(column => column.trim())
                .filter(column => Object.hasOwn(record, column))
                .map(column => [column, record[column]])
        );
    }

    function createQuery(table) {
        if (!Object.hasOwn(store, table)) {
            throw new Error("Unknown mock table: " + table);
        }

        let operation = "select";
        let payload = null;
        let columns = null;
        const filters = [];
        const ordering = [];

        const query = {
            select(selection) {
                columns = selection || null;
                return query;
            },

            insert(values) {
                operation = "insert";
                payload = Array.isArray(values) ? values : [values];
                return query;
            },

            update(values) {
                operation = "update";
                payload = values;
                return query;
            },

            delete() {
                operation = "delete";
                return query;
            },

            eq(field, value) {
                filters.push({ field, value });
                return query;
            },

            order(field, settings = {}) {
                ordering.push({
                    field,
                    ascending: settings.ascending !== false
                });
                return query;
            },

            execute() {
                queryLog.push({
                    table,
                    operation,
                    filters: filters.map(filter => ({ ...filter }))
                });

                const rows = store[table];

                const matches = record =>
                    filters.every(filter =>
                        record[filter.field] === filter.value
                    );

                let result = [];

                if (operation === "insert") {
                    result = payload.map(values => ({
                        ...values,
                        id: "mock-row-" +
                            String(nextId++).padStart(4, "0"),
                        created_at: new Date().toISOString()
                    }));

                    rows.push(...result);
                } else if (operation === "select") {
                    result = rows.filter(matches);
                } else if (operation === "update") {
                    result = rows.filter(matches);

                    result.forEach(record => {
                        Object.assign(record, payload);
                    });
                } else if (operation === "delete") {
                    result = rows.filter(matches);

                    result.forEach(record => {
                        const index = rows.indexOf(record);
                        if (index !== -1) rows.splice(index, 1);
                    });
                }

                result = result.map(record => ({ ...record }));

                for (const sort of ordering) {
                    result.sort((a, b) => {
                        const left = a[sort.field];
                        const right = b[sort.field];

                        const comparison =
                            left < right ? -1 :
                            left > right ? 1 : 0;

                        return sort.ascending
                            ? comparison
                            : -comparison;
                    });
                }

                return {
                    data: result.map(record =>
                        projectRecord(record, columns)
                    ),
                    error: null
                };
            },

            then(resolve, reject) {
                return Promise.resolve(query.execute()).then(resolve, reject);
            },

            async single() {
                const result = query.execute();

                return {
                    data: result.data[0] || null,
                    error: result.data.length === 1
                        ? null
                        : { message: "Expected exactly one record." }
                };
            },

            async maybeSingle() {
                const result = query.execute();

                return {
                    data: result.data[0] || null,
                    error: result.data.length > 1
                        ? { message: "Expected at most one record." }
                        : null
                };
            }
        };

        return query;
    }

    return {
        __store: store,
        __queries: queryLog,

        auth: {
            async getSession() {
                return {
                    data: { session: { user } },
                    error: null
                };
            },

            async updateUser(attributes) {
                Object.assign(user, attributes);
                return { data: { user }, error: null };
            }
        },

        from(table) {
            return createQuery(table);
        }
    };
}
function createPage(options = {}) {
    const localStorage = options.localStorage || makeStorage();
    const sessionStorage = options.sessionStorage || makeStorage();
    const elements = new Map();
    const confirmCalls = [];
    const pathName = options.path || "/index.html";
    (options.elementIds || []).forEach(function(entry) {
        const id = typeof entry === "string" ? entry : entry.id;
        const config = typeof entry === "string" ? {} : entry;
        elements.set(id, makeElement(id, config));
    });
    if (options.elementMap) {
        options.elementMap.forEach(function(element, id) { elements.set(id, element); });
    }

    const bodyClassNames = new Set();
    const document = {
        body: {
            classList: {
                add(name) { bodyClassNames.add(name); },
                remove(name) { bodyClassNames.delete(name); },
                contains(name) { return bodyClassNames.has(name); },
                toggle(name) {
                    if (bodyClassNames.has(name)) bodyClassNames.delete(name);
                    else bodyClassNames.add(name);
                }
            }
        },
        createElement(tagName) {
            const element = makeElement(tagName);
            element.tagName = tagName.toUpperCase();
            element.children = [];

            element.append = function(...children) {
                this.children.push(...children);
            };

            element.appendChild = function(child) {
                this.children.push(child);
                return child;
            };

            return element;
        },
        getElementById(id) { return elements.get(id) || null; },
        querySelectorAll(selector) {
            return options.querySelectorAll ? options.querySelectorAll(selector) : [];
        },
        querySelector(selector) {
            return options.querySelector ? options.querySelector(selector) : null;
        }
    };
    const windowListeners = new Map();
    const window = {
        studentPortalSupabase: options.supabaseClient || createMockSupabaseClient(),
        studentPortalProfile: options.studentPortalProfile || {
            name: sessionStorage.getItem("studentName") || "",
            department: "Electrical and Electronics Engineering",
            semester: "7th Semester",
            email: sessionStorage.getItem("studentEmail") || "",
            registerNumber: "",
            dateOfBirth: "",
            gender: "",
            phone: "",
            section: "",
            academicYear: "",
            address: "",
            guardianName: "",
            guardianPhone: "",
            interests: ""
        },
        localStorage,
        crypto: webcrypto,
        TextEncoder,
        location: {
    pathname: pathName,
    href: pathName,
    assign(url) {
        this.href = url;
    }
},
        addEventListener(type, callback) {
            if (!windowListeners.has(type)) {
                windowListeners.set(type, []);
            }
            windowListeners.get(type).push(callback);
        },
        dispatchEvent(event) {
            (windowListeners.get(event.type) || []).forEach(function(callback) {
                callback(event);
            });
            return true;
        },
        setTimeout(callback) { callback(); }
    };
    const context = {
        window,
        document,
        localStorage,
        sessionStorage,
        TextEncoder,
        Uint8Array,
        confirm(message) { confirmCalls.push(message); return options.confirmResult !== false; },
        console,
        setTimeout(callback) { callback(); }
    };
    vm.runInNewContext(helperSource, context, { filename: "demo-auth.js" });
    vm.runInNewContext(pageScriptSource, context, { filename: "script.js" });
    return { context, elements, localStorage, sessionStorage, confirmCalls, window, document };
}

function submit(element) {
    return element.listeners.submit({ preventDefault() {} });
}

test("Supabase authentication module owns login, registration, and password reset", function() {
    assert.match(supabaseAuthSource, /client\.auth\.signInWithPassword/);
    assert.match(supabaseAuthSource, /EMAIL_PATTERN\.test\(email\)/);
    assert.match(supabaseAuthSource, /password\.length\s*<\s*8/);

    assert.match(supabaseAuthSource, /localStorage\.setItem\("rememberedEmail", email\)/);
    assert.match(supabaseAuthSource, /localStorage\.removeItem\("rememberedEmail"\)/);

    assert.match(supabaseAuthSource, /togglePassword\.addEventListener\("click"/);
    assert.match(supabaseAuthSource, /client\.auth\.resetPasswordForEmail/);
    assert.match(supabaseAuthSource, /client\.auth\.updateUser/);

    assert.match(supabaseAuthSource, /client\.auth\.signUp/);
    assert.match(supabaseAuthSource, /data:\s*\{\s*full_name:\s*name\s*\}/);
    assert.match(supabaseAuthSource, /confirmInput\.value/);

    assert.doesNotMatch(pageScriptSource, /loginForm\.addEventListener/);
    assert.doesNotMatch(pageScriptSource, /registerForm\.addEventListener/);
});

test("Supabase dashboard access requires a verified session and student profile", function() {
    assert.match(supabaseAuthSource, /client\.auth\.getSession\(\)/);
    assert.match(supabaseAuthSource, /if\s*\(!session\s*\|\|\s*!session\.user\)/);
    assert.match(supabaseAuthSource, /window\.location\.replace\("index\.html"\)/);

    assert.match(supabaseAuthSource, /\.from\("student_profiles"\)/);
    assert.match(supabaseAuthSource, /\.eq\("id",\s*user\.id\)/);
    assert.match(supabaseAuthSource, /window\.studentPortalProfile\s*=\s*profileCache/);

    const sessionCheckPosition = supabaseAuthSource.indexOf("if (!session || !session.user)");
    const compatibilityPosition = supabaseAuthSource.indexOf(
        'sessionStorage.setItem("studentLoggedIn", "true")'
    );

    assert.ok(sessionCheckPosition >= 0, "Supabase session check must exist");
    assert.ok(
        compatibilityPosition > sessionCheckPosition,
        "Compatibility values must be written after session verification"
    );

    assert.doesNotMatch(supabaseAuthSource, /studentDemoAccounts/);
    assert.doesNotMatch(supabaseAuthSource, /studentDemoAuthType.*===.*"sample"/);
});
test("dashboard sections and existing feature hooks are still wired", function() {
    const sections = Array.from(dashboardSource.matchAll(/id="(dashboard|profile|marks|attendance|courses|assignments)"/g), function(match) {
        return match[1];
    });
    const navTargets = Array.from(dashboardSource.matchAll(/data-section="([^"]+)"/g), function(match) {
        return match[1];
    });
    assert.deepEqual(new Set(navTargets), new Set(sections));

    const shortcuts = Array.from(dashboardSource.matchAll(/data-go-section="([^"]+)"/g), function(match) {
        return match[1];
    });
    assert.ok(shortcuts.length > 0);
    shortcuts.forEach(function(target) { assert.ok(navTargets.includes(target), "shortcut resolves to a sidebar section"); });

    ["mobileMenuBtn", "themeToggle", "profileEditor", "marksTableBody", "attendanceList", "coursesContainer", "assignmentsContainer", "assignmentSearch", "activityContainer"].forEach(function(id) {
        assert.match(dashboardSource, new RegExp("id=\"" + id + "\""));
    });
    ["mobileMenuBtn.addEventListener(\"click\"", "themeToggle.addEventListener(\"click\"", "assignmentSearch.addEventListener(\"input\"", "filter.addEventListener(\"click\""] .forEach(function(hook) {
        assert.ok(pageScriptSource.includes(hook), "existing dashboard handler remains: " + hook);
    });
});

test("sidebar shortcuts, mobile menu, theme, assignment search, and filters respond", async function() {
    const sectionNames = ["dashboard", "profile", "marks", "attendance", "courses", "assignments"];
    const sections = sectionNames.map(function(name) {
        const section = makeElement(name);
        section.id = name;
        if (name !== "dashboard") section.classList.add("d-none");
        return section;
    });
    const navLinks = sectionNames.map(function(name) {
        const link = makeElement("nav-" + name);
        link.setAttribute("data-section", name);
        if (name === "dashboard") link.classList.add("active");
        return link;
    });
    const shortcut = makeElement("attendanceShortcut");
    shortcut.setAttribute("data-go-section", "attendance");
    const sidebar = makeElement("sidebar");
    const mobileMenu = makeElement("mobileMenuBtn");
    const themeToggle = makeElement("themeToggle");
    const assignmentSearch = makeElement("assignmentSearch");
    const filters = ["All", "Pending", "Due Soon", "Completed"].map(function(status) {
        const filter = makeElement("filter-" + status);
        filter.setAttribute("data-status", status);
        if (status === "All") filter.classList.add("active");
        return filter;
    });
    const assignments = [
        { status: "Pending", text: "Database Systems" },
        { status: "Completed", text: "Computer Networks" }
    ].map(function(record) {
        const item = makeElement("assignment-" + record.status);
        item.setAttribute("data-status", record.status);
        item.textContent = record.text;
        return item;
    });
  const assignmentsContainer = makeElement("assignmentsContainer");

assignmentsContainer.querySelectorAll = function(selector) {
    if (selector === ".assignment") return assignments;
    return [];
};

assignmentsContainer.replaceChildren = function() {
    // Preserve the assignment elements created by this test.
};

assignmentsContainer.appendChild = function() {
    // Rendering is not the subject of this filtering test.
};

const elementMap = new Map([
    ["mobileMenuBtn", mobileMenu],
    ["themeToggle", themeToggle],
    ["assignmentSearch", assignmentSearch],
    ["assignmentsContainer", assignmentsContainer]
]);

sections.forEach(function(section) {
    elementMap.set(section.id, section);
});
    const localStorage = makeStorage();
    const sessionStorage = makeStorage();

    const accountSetupPage = createPage({
        path: "/register.html",
        localStorage,
        sessionStorage
    });
    const registration = await accountSetupPage.window.StudentPortalDemoAuth.registerAccount(
        "Feature Test Student",
        "feature.student@example.test",
        "FeatureTestPass123!"
    );
    assert.equal(registration.ok, true, "test account should be registered");

    sessionStorage.setItem("studentLoggedIn", "true");
    sessionStorage.setItem("studentEmail", "feature.student@example.test");
    sessionStorage.setItem("studentName", "Feature Test Student");
    sessionStorage.setItem("studentDemoAuthType", "registered");

    const page = createPage({
        path: "/dashboard.html",
        localStorage,
        sessionStorage,
        elementMap,
        querySelectorAll(selector) {
            if (selector === ".nav-link[data-section]") return navLinks;
            if (selector === ".page-section") return sections;
            if (selector === "[data-go-section]") return [shortcut];
            if (selector === ".assignment-filter") return filters;
            if (selector === "#assignmentsContainer .assignment") return assignments;
            return [];
        },
        querySelector(selector) {
            const navMatch = selector.match(/^\.nav-link\[data-section="([^"]+)"\]$/);
            if (navMatch) return navLinks.find(function(link) { return link.getAttribute("data-section") === navMatch[1]; }) || null;
            if (selector === ".sidebar") return sidebar;
            if (selector === ".assignment-filter.active") return filters.find(function(filter) { return filter.classList.contains("active"); }) || null;
            return null;
        }
    });

    mobileMenu.click();
    assert.equal(sidebar.classList.contains("mobile-open"), true);
    assert.equal(mobileMenu.attributes["aria-expanded"], "true");
    shortcut.click();
    assert.equal(sections.find(function(section) { return section.id === "attendance"; }).classList.contains("d-none"), false);
    assert.equal(navLinks.find(function(link) { return link.getAttribute("data-section") === "attendance"; }).classList.contains("active"), true);
    assert.equal(sidebar.classList.contains("mobile-open"), false, "section navigation closes the mobile menu");

    themeToggle.click();
    assert.equal(page.document.body.classList.contains("dark-mode"), true);
    assert.equal(localStorage.getItem("theme"), "dark");

    filters.find(function(filter) { return filter.getAttribute("data-status") === "Completed"; }).click();
    assert.equal(assignments[0].style.display, "none");
    assert.equal(assignments[1].style.display, "flex");
    assignmentSearch.value = "database";
    assignmentSearch.listeners.input();
    assert.equal(assignments[0].style.display, "none");
    assert.equal(assignments[1].style.display, "none");
    filters.find(function(filter) { return filter.getAttribute("data-status") === "All"; }).click();
    assert.equal(assignments[0].style.display, "flex");
    assert.equal(assignments[1].style.display, "none");
});

test("profile edits persist through Supabase and update the dashboard UI", async function() {
    const localStorage = makeStorage();
    const sessionStorage = makeStorage();

    sessionStorage.setItem("studentLoggedIn", "true");
    sessionStorage.setItem("studentEmail", "profile@example.test");
    sessionStorage.setItem("studentName", "Profile Student");
    sessionStorage.setItem("studentDemoAuthType", "registered");

    const ids = [
        "profileEditor", "editProfileButton", "cancelProfileEdit", "profileUpdateStatus",
        "editStudentName", "editStudentDepartment", "editStudentSemester", "editStudentEmail",
        "studentName", "studentDepartment", "studentSemester", "studentEmail",
        "sidebarStudentName", "sidebarStudentSemester", "profileInitials",
        "sidebarInitials", "welcomeName"
    ];

    const elementMap = new Map(
        ids.map(function(id) {
            return [id, makeElement(id)];
        })
    );

    const editor = elementMap.get("profileEditor");
    editor.reportValidity = function() { return true; };

    const saveButton = makeElement("profileSaveButton");
    editor.querySelector = function(selector) {
        assert.equal(selector, 'button[type="submit"]');
        return saveButton;
    };

    const profileUpdates = [];
    const authUpdates = [];

    const user = {
        id: "profile-user-test-id",
        email: "profile@example.test",
        user_metadata: {}
    };

    const supabaseClient = {
        auth: {
            getSession: async function() {
                return {
                    data: {
                        session: { user }
                    },
                    error: null
                };
            },

            updateUser: async function(payload) {
                authUpdates.push(payload);

                if (payload.data) {
                    user.user_metadata = {
                        ...user.user_metadata,
                        ...payload.data
                    };
                }

                return {
                    data: { user },
                    error: null
                };
            }
        },

        from: function(table) {
            assert.equal(table, "student_profiles");

            return {
                update: function(payload) {
                    profileUpdates.push(payload);

                    return {
                        eq: async function(column, value) {
                            assert.equal(column, "id");
                            assert.equal(value, user.id);

                            return { error: null };
                        }
                    };
                }
            };
        }
    };

    const dashboard = createPage({
        path: "/dashboard.html",
        localStorage,
        sessionStorage,
        elementMap
    });

    // Supply the mocked Supabase client before the user submits the form.
    dashboard.window.studentPortalSupabase = supabaseClient;

    elementMap.get("editStudentName").value = "Profile Student Updated";
    elementMap.get("editStudentDepartment").value = "Engineering";
    elementMap.get("editStudentSemester").value = "8th Semester";
    elementMap.get("editStudentEmail").value = "profile@example.test";

    await editor.listeners.submit({ preventDefault() {} });

    assert.equal(profileUpdates.length, 1);
    assert.equal(profileUpdates[0].name, "Profile Student Updated");
    assert.equal(profileUpdates[0].department, "Engineering");
    assert.equal(profileUpdates[0].semester, "8th Semester");

    assert.equal(authUpdates.length, 1);
    assert.equal(authUpdates[0].data.full_name, "Profile Student Updated");

    assert.equal(elementMap.get("sidebarStudentName").textContent, "Profile Student Updated");
    assert.equal(elementMap.get("welcomeName").textContent, "Profile Student Updated");
    assert.equal(elementMap.get("studentDepartment").textContent, "Engineering");
    assert.equal(elementMap.get("studentSemester").textContent, "8th Semester");

    assert.match(
        elementMap.get("profileUpdateStatus").textContent,
        /profile saved to your account/i
    );

    // Route protection is tested separately; this test focuses on profile persistence.
});



// CRUD TESTS - FOUR ACADEMIC MODULES

const crudElementIds = [
    "marksEditorForm", "marksEditIndex", "marksSubjectInput",
    "marksValueInput", "marksSaveButton", "marksCancelButton",
    "marksEditorMessage",

    "attendanceEditorForm", "attendanceEditIndex",
    "attendanceSubjectInput", "attendanceTotalInput",
    "attendancePresentInput", "attendanceSaveButton",
    "attendanceCancelButton", "attendanceEditorMessage",

    "coursesEditorForm", "coursesEditIndex", "courseCodeInput",
    "courseNameInput", "courseInstructorInput",
    "courseProgressInput", "courseSaveButton",
    "courseCancelButton", "coursesEditorMessage",

    "assignmentsEditorForm", "assignmentsEditIndex",
    "assignmentTitleInput", "assignmentSubjectInput",
    "assignmentDueDateInput", "assignmentStatusInput",
    "assignmentSaveButton", "assignmentCancelButton",
    "assignmentsEditorMessage"
];

function createCrudDashboard() {
    const sessionStorage = makeStorage();

    sessionStorage.setItem("studentLoggedIn", "true");
    sessionStorage.setItem("studentEmail", "crud@example.test");
    sessionStorage.setItem("studentName", "CRUD Test Student");
    sessionStorage.setItem("studentDemoAuthType", "registered");

    return createPage({
        path: "/dashboard.html",
        sessionStorage,
        elementIds: crudElementIds
    });
}

async function settleCrudInitialization() {
    for (let index = 0; index < 12; index += 1) {
        await Promise.resolve();
    }
}

async function submitCrudForm(page, formId) {
    const form = page.elements.get(formId);

    assert.ok(form, "Form exists: " + formId);
    assert.equal(typeof form.listeners.submit, "function",
        "Submit handler exists: " + formId);

    await form.listeners.submit({ preventDefault() {} });
    await settleCrudInitialization();
}

function assertOwnershipFilter(page, table, recordId) {
    const queries = page.window.studentPortalSupabase.__queries;
    const updateQuery = queries.find(query =>
        query.table === table && query.operation === "update"
    );

    assert.ok(updateQuery, "An update query was executed for " + table);

    assert.deepEqual(updateQuery.filters, [
        { field: "id", value: recordId },
        { field: "user_id", value: "test-user-001" }
    ]);
}

test("Marks CRUD creates and updates records with ownership filtering", async function() {
    const page = createCrudDashboard();
    await settleCrudInitialization();

    const elements = page.elements;
    const store = page.window.studentPortalSupabase.__store;

    elements.get("marksSubjectInput").value = "Power Systems";
    elements.get("marksValueInput").value = "87.5";

    await submitCrudForm(page, "marksEditorForm");

    assert.equal(store.student_marks.length, 1);
    assert.equal(store.student_marks[0].user_id, "test-user-001");
    assert.equal(store.student_marks[0].subject, "Power Systems");
    assert.equal(Number(store.student_marks[0].marks), 87.5);

    const record = store.student_marks[0];

    elements.get("marksEditIndex").value = record.id;
    elements.get("marksSubjectInput").value = "Advanced Power Systems";
    elements.get("marksValueInput").value = "91";

    await submitCrudForm(page, "marksEditorForm");

    assert.equal(store.student_marks.length, 1);
    assert.equal(record.subject, "Advanced Power Systems");
    assert.equal(Number(record.marks), 91);
    assertOwnershipFilter(page, "student_marks", record.id);
});

test("Marks validation rejects values outside the permitted range", async function() {
    const page = createCrudDashboard();
    await settleCrudInitialization();

    page.elements.get("marksSubjectInput").value = "Power Systems";
    page.elements.get("marksValueInput").value = "120";

    await submitCrudForm(page, "marksEditorForm");

    assert.equal(
        page.window.studentPortalSupabase.__store.student_marks.length,
        0
    );
    assert.match(
        page.elements.get("marksEditorMessage").textContent,
        /between 0 and 100/i
    );
});

test("Attendance CRUD creates and updates records with ownership filtering", async function() {
    const page = createCrudDashboard();
    await settleCrudInitialization();

    const elements = page.elements;
    const store = page.window.studentPortalSupabase.__store;

    elements.get("attendanceSubjectInput").value = "Electrical Machines";
    elements.get("attendanceTotalInput").value = "40";
    elements.get("attendancePresentInput").value = "35";

    await submitCrudForm(page, "attendanceEditorForm");

    assert.equal(store.student_attendance.length, 1);
    assert.equal(store.student_attendance[0].user_id, "test-user-001");
    assert.equal(store.student_attendance[0].subject, "Electrical Machines");
    assert.equal(store.student_attendance[0].total_classes, 40);
    assert.equal(store.student_attendance[0].present_classes, 35);

    const record = store.student_attendance[0];

    elements.get("attendanceEditIndex").value = record.id;
    elements.get("attendanceSubjectInput").value = "Electrical Machines II";
    elements.get("attendanceTotalInput").value = "45";
    elements.get("attendancePresentInput").value = "42";

    await submitCrudForm(page, "attendanceEditorForm");

    assert.equal(store.student_attendance.length, 1);
    assert.equal(record.subject, "Electrical Machines II");
    assert.equal(record.total_classes, 45);
    assert.equal(record.present_classes, 42);
    assertOwnershipFilter(page, "student_attendance", record.id);
});

test("Attendance validation rejects present classes exceeding total classes", async function() {
    const page = createCrudDashboard();
    await settleCrudInitialization();

    page.elements.get("attendanceSubjectInput").value = "Electrical Machines";
    page.elements.get("attendanceTotalInput").value = "5";
    page.elements.get("attendancePresentInput").value = "6";

    await submitCrudForm(page, "attendanceEditorForm");

    assert.equal(
        page.window.studentPortalSupabase.__store.student_attendance.length,
        0
    );
    assert.match(
        page.elements.get("attendanceEditorMessage").textContent,
        /present classes cannot exceed total classes/i
    );
});

test("Courses CRUD creates and updates records with ownership filtering", async function() {
    const page = createCrudDashboard();
    await settleCrudInitialization();

    const elements = page.elements;
    const store = page.window.studentPortalSupabase.__store;

    elements.get("courseCodeInput").value = "EE701";
    elements.get("courseNameInput").value = "Power Electronics";
    elements.get("courseInstructorInput").value = "Dr. Kumar";
    elements.get("courseProgressInput").value = "60";

    await submitCrudForm(page, "coursesEditorForm");

    assert.equal(store.student_courses.length, 1);
    assert.equal(store.student_courses[0].user_id, "test-user-001");
    assert.equal(store.student_courses[0].course_code, "EE701");
    assert.equal(store.student_courses[0].progress, 60);

    const record = store.student_courses[0];

    elements.get("coursesEditIndex").value = String(record.id);
    elements.get("courseCodeInput").value = "EE702";
    elements.get("courseNameInput").value = "Advanced Power Electronics";
    elements.get("courseInstructorInput").value = "Dr. Ravi";
    elements.get("courseProgressInput").value = "75";

    await submitCrudForm(page, "coursesEditorForm");

    assert.equal(store.student_courses.length, 1);
    assert.equal(record.course_code, "EE702");
    assert.equal(record.course_name, "Advanced Power Electronics");
    assert.equal(record.instructor, "Dr. Ravi");
    assert.equal(record.progress, 75);
    assertOwnershipFilter(page, "student_courses", record.id);
});

test("Courses validation rejects progress outside the permitted range", async function() {
    const page = createCrudDashboard();
    await settleCrudInitialization();

    page.elements.get("courseCodeInput").value = "EE701";
    page.elements.get("courseNameInput").value = "Power Electronics";
    page.elements.get("courseInstructorInput").value = "Dr. Kumar";
    page.elements.get("courseProgressInput").value = "101";

    await submitCrudForm(page, "coursesEditorForm");

    assert.equal(
        page.window.studentPortalSupabase.__store.student_courses.length,
        0
    );
    assert.match(
        page.elements.get("coursesEditorMessage").textContent,
        /progress from 0 to 100/i
    );
});

test("Assignments CRUD creates and updates records with ownership filtering", async function() {
    const page = createCrudDashboard();
    await settleCrudInitialization();

    const elements = page.elements;
    const store = page.window.studentPortalSupabase.__store;

    elements.get("assignmentTitleInput").value = "Power Electronics Report";
    elements.get("assignmentSubjectInput").value = "Power Electronics";
    elements.get("assignmentDueDateInput").value = "2026-12-01";
    elements.get("assignmentStatusInput").value = "Pending";

    await submitCrudForm(page, "assignmentsEditorForm");

    assert.equal(store.student_assignments.length, 1);
    assert.equal(store.student_assignments[0].user_id, "test-user-001");
    assert.equal(store.student_assignments[0].title, "Power Electronics Report");
    assert.equal(store.student_assignments[0].status, "Pending");

    const record = store.student_assignments[0];

    elements.get("assignmentsEditIndex").value = String(record.id);
    elements.get("assignmentTitleInput").value = "Updated Power Electronics Report";
    elements.get("assignmentSubjectInput").value = "Advanced Power Electronics";
    elements.get("assignmentDueDateInput").value = "2026-12-15";
    elements.get("assignmentStatusInput").value = "Completed";

    await submitCrudForm(page, "assignmentsEditorForm");

    assert.equal(store.student_assignments.length, 1);
    assert.equal(record.title, "Updated Power Electronics Report");
    assert.equal(record.subject, "Advanced Power Electronics");
    assert.equal(record.due_date, "2026-12-15");
    assert.equal(record.status, "Completed");
    assertOwnershipFilter(page, "student_assignments", record.id);
});

test("Assignments validation rejects unsupported status values", async function() {
    const page = createCrudDashboard();
    await settleCrudInitialization();

    page.elements.get("assignmentTitleInput").value = "Test Assignment";
    page.elements.get("assignmentSubjectInput").value = "Power Electronics";
    page.elements.get("assignmentDueDateInput").value = "2026-12-01";
    page.elements.get("assignmentStatusInput").value = "Unknown";

    await submitCrudForm(page, "assignmentsEditorForm");

    assert.equal(
        page.window.studentPortalSupabase.__store.student_assignments.length,
        0
    );
    assert.match(
        page.elements.get("assignmentsEditorMessage").textContent,
        /complete all fields with valid values/i
    );
});