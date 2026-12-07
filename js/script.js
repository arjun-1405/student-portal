/* ================= LOCAL ACCOUNT AUTHENTICATION ================= */

const DemoAuth = window.StudentPortalDemoAuth;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ================= DASHBOARD PROTECTION ================= */

const isDashboardPage = window.location.pathname.includes("dashboard.html");
const currentDemoEmail = DemoAuth.normalizeEmail(sessionStorage.getItem("studentEmail"));
const currentDemoAuthType = sessionStorage.getItem("studentDemoAuthType");

let activeStudentStorageEmail = currentDemoEmail;

function getAccountStorageKey(key, email = activeStudentStorageEmail) {
    return `studentPortal:${encodeURIComponent(email)}:${key}`;
}

function readAccountData(key) {
    return localStorage.getItem(getAccountStorageKey(key));
}

function writeAccountData(key, value) {
    localStorage.setItem(getAccountStorageKey(key), value);
}

function migrateAccountData(previousEmail, nextEmail) {
    const keys = ["profile", "marks", "attendance", "courses", "assignments", "section"];
    const previousPrefix = `studentPortal:${encodeURIComponent(previousEmail)}:`;
    const nextPrefix = `studentPortal:${encodeURIComponent(nextEmail)}:`;
    const values = keys.map(key => ({
        key,
        value: localStorage.getItem(previousPrefix + key)
    }));
    const copiedKeys = [];

    try {
        values.forEach(entry => {
            if (entry.value === null) return;
            const destinationKey = nextPrefix + entry.key;
            if (localStorage.getItem(destinationKey) !== null) {
                throw new Error("The destination account already has saved student data.");
            }
            localStorage.setItem(destinationKey, entry.value);
            copiedKeys.push(destinationKey);
        });
    } catch (error) {
        copiedKeys.forEach(key => localStorage.removeItem(key));
        throw error;
    }

    keys.forEach(key => localStorage.removeItem(previousPrefix + key));
}
const hasRegisteredDemoSession =
    currentDemoAuthType === "supabase" ||
    (currentDemoAuthType === "registered" &&
        Boolean(DemoAuth.findAccount(currentDemoEmail)));

if (isDashboardPage && (
    sessionStorage.getItem("studentLoggedIn") !== "true" ||
    !hasRegisteredDemoSession
)) {
    window.location.href = "index.html";
}
/* ================= LOGOUT ================= */

async function logout() {
    if (!confirm("Are you sure you want to logout?")) return;

    try {
        if (window.StudentPortalAuth && currentDemoAuthType === "supabase") {
            const result = await window.StudentPortalAuth.logout();
            if (result && result.error) throw result.error;
        }
    } catch (error) {
        console.error("Supabase sign-out failed:", error);
        window.alert("Could not complete sign out. Check your connection and try again.");
        return;
    }

    ["studentLoggedIn", "studentEmail", "studentName", "studentDemoAuthType"].forEach(function(key) {
        sessionStorage.removeItem(key);
    });
    window.location.href = "index.html";
}


/* ================= MOBILE MENU ================= */

const mobileMenuBtn =
    document.getElementById("mobileMenuBtn");

const sidebar =
    document.querySelector(".sidebar");

if (mobileMenuBtn && sidebar) {

    mobileMenuBtn.addEventListener("click", function() {

        const isOpen = sidebar.classList.toggle("mobile-open");
        mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));

    });

}


/* ================= STUDENT DATA ================= */

const defaultStudentData = {
    name: sessionStorage.getItem("studentName") || "",
    department: "",
    semester: "",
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
};

function loadStudentData() {
    const source = window.studentPortalProfile;

    if (!source || typeof source !== "object" || Array.isArray(source)) {
        throw new Error("Verified Supabase student profile is unavailable.");
    }

    const profile = { ...defaultStudentData };

    Object.keys(defaultStudentData).forEach(function(key) {
        const value = source[key];

        if (typeof value === "string") {
            profile[key] = value.trim();
        }
    });

    return profile;
}
const studentData = loadStudentData();

function getStudentInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map(function(part) {
        return part.charAt(0);
    }).join("").toUpperCase() || "S";
}

function renderStudentProfile() {
    const initials = getStudentInitials(studentData.name);
    const profileFields = [
        ["studentName", studentData.name],
        ["studentDepartment", studentData.department || "Not provided"],
        ["studentSemester", studentData.semester || ""],
        ["studentEmail", studentData.email || "Not provided"],
        ["studentRegisterNumber", studentData.registerNumber || "Not provided"],
        ["studentDateOfBirth", studentData.dateOfBirth || "Not provided"],
        ["studentGender", studentData.gender || "Not provided"],
        ["studentPhone", studentData.phone || "Not provided"],
        ["studentSection", studentData.section || "Not provided"],
        ["studentAcademicYear", studentData.academicYear || "Not provided"],
        ["studentAddress", studentData.address || "Not provided"],
        ["studentGuardianName", studentData.guardianName || "Not provided"],
        ["studentGuardianPhone", studentData.guardianPhone || "Not provided"],
        ["studentInterests", studentData.interests || "Not provided"],
        ["sidebarStudentName", studentData.name],
        ["sidebarStudentSemester", studentData.semester],
        ["profileInitials", initials],
        ["sidebarInitials", initials],
        ["welcomeName", studentData.name]
    ];

    profileFields.forEach(function(entry) {
        const element = document.getElementById(entry[0]);
        if (element) {
            element.textContent = entry[1];
        }
    });
}

renderStudentProfile();

/* ================= EDITABLE STUDENT PROFILE ================= */

const profileEditor = document.getElementById("profileEditor");
const editProfileButton = document.getElementById("editProfileButton");
const cancelProfileEdit = document.getElementById("cancelProfileEdit");
const profileUpdateStatus = document.getElementById("profileUpdateStatus");

function fillProfileEditor() {
    const editorValues = {
        editStudentName: studentData.name,
        editStudentDepartment: studentData.department,
        editStudentSemester: studentData.semester,
        editStudentEmail: studentData.email,
        editStudentRegisterNumber: studentData.registerNumber,
        editStudentDateOfBirth: studentData.dateOfBirth,
        editStudentGender: studentData.gender,
        editStudentPhone: studentData.phone,
        editStudentSection: studentData.section,
        editStudentAcademicYear: studentData.academicYear,
        editStudentAddress: studentData.address,
        editStudentGuardianName: studentData.guardianName,
        editStudentGuardianPhone: studentData.guardianPhone,
        editStudentInterests: studentData.interests
    };

    Object.keys(editorValues).forEach(function(id) {
        const input = document.getElementById(id);
        if (input) {
            input.value = editorValues[id];
        }
    });
}

function setProfileEditorOpen(isOpen) {
    if (!profileEditor || !editProfileButton) return;
    profileEditor.classList.toggle("d-none", !isOpen);
    editProfileButton.setAttribute("aria-expanded", String(isOpen));
    editProfileButton.textContent = isOpen ? "Close editor" : "Edit profile";
}

if (editProfileButton && profileEditor) {
    editProfileButton.addEventListener("click", function() {
        fillProfileEditor();
        const isOpening = profileEditor.classList.contains("d-none");
        setProfileEditorOpen(isOpening);
        if (isOpening) {
            profileEditor.querySelector("input")?.focus();
        }
    });
}

if (cancelProfileEdit && profileEditor) {
    cancelProfileEdit.addEventListener("click", function() {
        fillProfileEditor();
        setProfileEditorOpen(false);
        if (profileUpdateStatus) {
            profileUpdateStatus.textContent = "No changes were saved.";
        }
        editProfileButton?.focus();
    });
}

if (profileEditor) {
    profileEditor.addEventListener("submit", async function(event) {
        event.preventDefault();
        if (!profileEditor.reportValidity()) return;

        const client = window.studentPortalSupabase;
        if (!client) {
            profileUpdateStatus.textContent = "The secure account service is unavailable. Refresh and try again.";
            return;
        }

        const updatedName = document.getElementById("editStudentName").value.trim();
        const updatedDepartment = document.getElementById("editStudentDepartment").value.trim();
        const updatedSemester = document.getElementById("editStudentSemester").value.trim();
        const updatedEmail = document.getElementById("editStudentEmail").value.trim().toLowerCase();
        const fieldIds = {
            registerNumber: "editStudentRegisterNumber",
            dateOfBirth: "editStudentDateOfBirth",
            gender: "editStudentGender",
            phone: "editStudentPhone",
            section: "editStudentSection",
            academicYear: "editStudentAcademicYear",
            address: "editStudentAddress",
            guardianName: "editStudentGuardianName",
            guardianPhone: "editStudentGuardianPhone",
            interests: "editStudentInterests"
        };
        const optional = {};
        Object.entries(fieldIds).forEach(([key, id]) => {
            const input = document.getElementById(id);
            optional[key] = input ? input.value.trim() : "";
        });

        if (updatedName.length < 2 || updatedName.length > 80 || !EMAIL_PATTERN.test(updatedEmail)) {
            profileUpdateStatus.textContent = "Enter a valid name and email address.";
            return;
        }

        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError || !sessionData.session) {
            profileUpdateStatus.textContent = "Your session has expired. Please sign in again.";
            window.location.replace("index.html");
            return;
        }
        const user = sessionData.session.user;
        const payload = {
            name: updatedName,
            department: updatedDepartment,
            semester: updatedSemester,
            register_number: optional.registerNumber,
            date_of_birth: optional.dateOfBirth || null,
            gender: optional.gender,
            phone: optional.phone,
            section: optional.section,
            academic_year: optional.academicYear,
            address: optional.address,
            guardian_name: optional.guardianName,
            guardian_phone: optional.guardianPhone,
            interests: optional.interests
        };

        const saveButton = profileEditor.querySelector('button[type="submit"]');
        if (saveButton) saveButton.disabled = true;
        profileUpdateStatus.textContent = "Saving profile...";
        let profileSaved = false;
        let metadataSaved = false;
        let emailChangeRequested = false;
        const emailChanged = updatedEmail !== (user.email || "").toLowerCase();

        const updatedProfileFields = {
            name: updatedName,
            department: updatedDepartment,
            semester: updatedSemester,
            registerNumber: optional.registerNumber,
            dateOfBirth: optional.dateOfBirth,
            gender: optional.gender,
            phone: optional.phone,
            section: optional.section,
            academicYear: optional.academicYear,
            address: optional.address,
            guardianName: optional.guardianName,
            guardianPhone: optional.guardianPhone,
            interests: optional.interests
        };

        try {
            const { error: profileError } = await client
                .from("student_profiles")
                .update(payload)
                .eq("id", user.id);

            if (profileError) throw profileError;
            profileSaved = true;

            const metadataResult = await client.auth.updateUser({
                data: { full_name: updatedName }
            });

            if (metadataResult.error) throw metadataResult.error;
            metadataSaved = true;

            if (emailChanged) {
                const emailResult = await client.auth.updateUser({
                    email: updatedEmail
                });

                if (emailResult.error) throw emailResult.error;
                emailChangeRequested = true;
            }

            Object.assign(studentData, updatedProfileFields);
            renderStudentProfile();
            setProfileEditorOpen(false);

            profileUpdateStatus.textContent = emailChanged
                ? "Profile saved. Check your new email address to confirm the email change."
                : "Profile saved to your account.";

            editProfileButton?.focus();

        } catch (error) {
            console.error("Profile update failed:", error);

            if (profileSaved) {
                Object.assign(studentData, updatedProfileFields);
                renderStudentProfile();
            }

            const errorDetail = error.message || "Please try again.";

            if (!profileSaved) {
                profileUpdateStatus.textContent =
                    "Profile could not be saved: " + errorDetail;
            } else if (!metadataSaved) {
                profileUpdateStatus.textContent =
                    "Profile details were saved, but account name synchronization failed: " + errorDetail;
            } else if (emailChanged && !emailChangeRequested) {
                profileUpdateStatus.textContent =
                    "Profile and account name were saved, but the email change could not be requested: " + errorDetail;
            }

        } finally {
            if (saveButton) saveButton.disabled = false;
        }
    });
}

/* ================= DASHBOARD NAVIGATION ================= */

const navigationLinks =
    document.querySelectorAll(".nav-link[data-section]");

const pageSections =
    document.querySelectorAll(".page-section");

navigationLinks.forEach(function(link) {

    link.addEventListener("click", function(event) {

        event.preventDefault();

        const sectionName =
            link.getAttribute("data-section");

        pageSections.forEach(function(section) {
            section.classList.add("d-none");
        });

        const selectedSection =
            document.getElementById(sectionName);

        if (selectedSection) {
            selectedSection.classList.remove("d-none");
        }

        navigationLinks.forEach(function(item) {
            item.classList.remove("active");
        });

        link.classList.add("active");
        link.setAttribute("aria-current", "page");

        navigationLinks.forEach(function(item) {
            if (item !== link) {
                item.removeAttribute("aria-current");
            }
        });

        if (sidebar) {
            sidebar.classList.remove("mobile-open");
        }
        if (mobileMenuBtn) {
            mobileMenuBtn.setAttribute("aria-expanded", "false");
        }

        writeAccountData("section", sectionName);

    });

});

document.querySelectorAll("[data-go-section]").forEach(function(button) {
    button.addEventListener("click", function() {
        const sectionName = button.getAttribute("data-go-section");
        const targetLink = document.querySelector(
            `.nav-link[data-section="${sectionName}"]`
        );

        if (targetLink) {
            targetLink.click();
        }
    });
});


/* ================= RESTORE ACTIVE SECTION ================= */

const savedSection =
    readAccountData("section");

if (savedSection && isDashboardPage) {

    pageSections.forEach(function(section) {
        section.classList.add("d-none");
    });

    const savedPage =
        document.getElementById(savedSection);

    if (savedPage) {
        savedPage.classList.remove("d-none");
    }

    navigationLinks.forEach(function(link) {

        link.classList.remove("active");

        if (
            link.getAttribute("data-section") ===
            savedSection
        ) {
            link.classList.add("active");
            link.setAttribute("aria-current", "page");
        }

    });

}


/* ================= MARKS ================= */

const defaultMarksData = [];
let marksData = [];
let marksLoadError = false;

function getGrade(marks) {
    if (marks >= 90) return "A+";
    if (marks >= 80) return "A";
    if (marks >= 70) return "B";
    if (marks >= 60) return "C";
    return "D";
}

const marksTableBody = document.getElementById("marksTableBody");
const marksAverageElement = document.getElementById("marksAverage");
const marksEditorForm = document.getElementById("marksEditorForm");
const toggleMarksEditor = document.getElementById("toggleMarksEditor");
const marksEditorCard = document.querySelector("#marks .marks-editor-card");
const marksEditIndex = document.getElementById("marksEditIndex");
const marksSubjectInput = document.getElementById("marksSubjectInput");
const marksValueInput = document.getElementById("marksValueInput");
const marksSaveButton = document.getElementById("marksSaveButton");
const marksCancelButton = document.getElementById("marksCancelButton");
const marksEditorMessage = document.getElementById("marksEditorMessage");

async function getMarksUser() {
    const client = window.studentPortalSupabase;
    if (!client) throw new Error("Supabase client is unavailable.");

    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    if (!data.session?.user) throw new Error("Your session has expired. Please sign in again.");

    return { client, user: data.session.user };
}

function renderMarksTable() {
    if (!marksTableBody) return;

    marksTableBody.replaceChildren();

    if (!marksData.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 4;
        cell.className = "text-center text-muted py-4";
        cell.textContent = marksLoadError ? "Unable to load marks. Please refresh and try again." : "No marks added yet. Use Edit Marks to enter your results.";
        row.appendChild(cell);
        marksTableBody.appendChild(row);
    }

    let total = 0;

    marksData.forEach(function(item) {
        total += item.marks;

        const row = document.createElement("tr");

        const subjectCell = document.createElement("td");
        subjectCell.textContent = item.subject;

        const marksCell = document.createElement("td");
        const mark = document.createElement("span");
        mark.className = "mark-value";
        mark.textContent = `${item.marks}%`;
        marksCell.appendChild(mark);

        const gradeCell = document.createElement("td");
        const grade = getGrade(item.marks);
        const gradePill = document.createElement("span");
        gradePill.className = `grade-pill grade-${grade.replace("+", "plus")}`;
        gradePill.textContent = grade;
        gradeCell.appendChild(gradePill);

        const actionsCell = document.createElement("td");

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "btn btn-sm btn-outline-primary me-2";
        editButton.textContent = "Edit";

        editButton.addEventListener("click", function() {
            marksEditIndex.value = item.id;
            marksSubjectInput.value = item.subject;
            marksValueInput.value = String(item.marks);
            marksSaveButton.textContent = "Save changes";
            marksCancelButton.hidden = false;
            marksEditorMessage.textContent = `Editing ${item.subject}.`;
            marksSubjectInput.focus();
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "btn btn-sm btn-outline-danger";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", async function() {
            if (!window.confirm(`Delete marks for "${item.subject}"?`)) return;

            deleteButton.disabled = true;
            marksEditorMessage.textContent = "Deleting record...";

            try {
                const { client, user } = await getMarksUser();

                const { data, error } = await client
                    .from("student_marks")
                    .delete()
                    .eq("id", item.id)
                    .eq("user_id", user.id)
                    .select("id")
                    .maybeSingle();

                if (error) throw error;
                if (!data) throw new Error("Record was not deleted. Refresh and try again.");

                marksData = marksData.filter(record => record.id !== item.id);

                if (marksEditIndex.value === item.id) resetMarksEditor();

                renderMarksTable();
                refreshDashboardOverview();
                marksEditorMessage.textContent = "Subject deleted from your account.";
            } catch (error) {
                console.error("Marks deletion failed:", error);
                marksEditorMessage.textContent = error.message || "Could not delete the record.";
                deleteButton.disabled = false;
            }
        });

        actionsCell.append(editButton, deleteButton);
        row.append(subjectCell, marksCell, gradeCell, actionsCell);
        marksTableBody.appendChild(row);
    });

    const average = marksData.length
        ? total / marksData.length
        : 0;

    if (marksAverageElement) {
        marksAverageElement.textContent = marksData.length
            ? `Average: ${average.toFixed(1)}%`
            : "Average: \u2014";
    }
}

async function loadMarksData() {
    if (marksEditorMessage) marksEditorMessage.textContent = "Loading marks...";

    try {
        const { client, user } = await getMarksUser();

        const { data, error } = await client
            .from("student_marks")
            .select("id,subject,marks")
            .eq("user_id", user.id)
            .order("created_at", { ascending: true });

        if (error) throw error;

        marksLoadError = false;
        marksData = (data || []).map(item => ({
            id: item.id,
            subject: item.subject,
            marks: Number(item.marks)
        }));

        renderMarksTable();
        refreshDashboardOverview();

        if (marksEditorMessage) {
            marksEditorMessage.textContent = "Marks loaded from your account.";
        }
    } catch (error) {
        console.error("Marks loading failed:", error);
        marksLoadError = true;
        renderMarksTable();

        if (marksEditorMessage) {
            marksEditorMessage.textContent =
                error.message || "Could not load marks. Refresh and try again.";
        }
    }
}

function resetMarksEditor() {
    if (!marksEditorForm) return;

    marksEditorForm.reset();
    marksEditIndex.value = "";
    marksSaveButton.textContent = "Add subject";
    marksCancelButton.hidden = true;
}

if (toggleMarksEditor && marksEditorCard) {
    toggleMarksEditor.addEventListener("click", function() {
        const opening = marksEditorCard.hidden;
        marksEditorCard.hidden = !opening;
        toggleMarksEditor.textContent = opening ? "Close Editor" : "Edit Marks";

        if (opening && marksSubjectInput) marksSubjectInput.focus();
    });
}

if (marksEditorForm) {
    marksEditorForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        if (!marksEditorForm.reportValidity()) return;

        const subject = marksSubjectInput.value.trim();
        const marks = Number(marksValueInput.value);
        const editId = marksEditIndex.value;

        if (!subject || subject.length > 100 ||
            !Number.isFinite(marks) || marks < 0 || marks > 100) {
            marksEditorMessage.textContent =
                "Enter a subject and marks between 0 and 100.";
            return;
        }

        const duplicate = marksData.some(item =>
            item.subject.toLowerCase() === subject.toLowerCase() &&
            item.id !== editId
        );

        if (duplicate) {
            marksEditorMessage.textContent = "That subject already exists.";
            return;
        }

        const originalButtonText = marksSaveButton.textContent;
        marksSaveButton.disabled = true;
        marksCancelButton.disabled = true;
        marksEditorMessage.textContent = "Saving marks to Supabase...";

        try {
            const { client, user } = await getMarksUser();

            if (editId === "") {
                const { data, error } = await client
                    .from("student_marks")
                    .insert({
                        user_id: user.id,
                        subject,
                        marks
                    })
                    .select("id,subject,marks")
                    .single();

                if (error) throw error;

                marksData.push({
                    id: data.id,
                    subject: data.subject,
                    marks: Number(data.marks)
                });

                marksEditorMessage.textContent = "Marks saved to your account.";
            } else {
                const { data, error } = await client
                    .from("student_marks")
                    .update({ subject, marks })
                    .eq("id", editId)
                    .eq("user_id", user.id)
                    .select("id,subject,marks")
                    .maybeSingle();

                if (error) throw error;
                if (!data) throw new Error("Record not found or update was not permitted.");

                marksData = marksData.map(item =>
                    item.id === editId
                        ? {
                            id: data.id,
                            subject: data.subject,
                            marks: Number(data.marks)
                        }
                        : item
                );

                marksEditorMessage.textContent = "Marks updated in your account.";
            }

            resetMarksEditor();
            renderMarksTable();
            refreshDashboardOverview();
        } catch (error) {
            console.error("Marks save failed:", error);
            marksEditorMessage.textContent =
                error.message || "Could not save marks. Please try again.";
        } finally {
            marksSaveButton.disabled = false;
            marksCancelButton.disabled = false;
            if (marksEditIndex.value === "") {
                marksSaveButton.textContent = originalButtonText === "Save changes"
                    ? "Add subject"
                    : originalButtonText;
            }
        }
    });
}

if (marksCancelButton) {
    marksCancelButton.addEventListener("click", function() {
        resetMarksEditor();
        marksEditorMessage.textContent = "Edit cancelled.";
    });
}

renderMarksTable();
loadMarksData();

/* ================= ATTENDANCE ================= */

let attendanceData = [];
let attendanceLoadError = false;

const attendanceProgressCircle = document.getElementById("attendanceProgressCircle");
const overallPercentageElement = document.getElementById("overallPercentage");
const totalClassesElement = document.getElementById("totalClasses");
const presentClassesElement = document.getElementById("presentClasses");
const absentClassesElement = document.getElementById("absentClasses");
const attendanceList = document.getElementById("attendanceList");
const toggleAttendanceEditor = document.getElementById("toggleAttendanceEditor");
const attendanceEditorCard = document.getElementById("attendanceEditorCard");
const attendanceEditorForm = document.getElementById("attendanceEditorForm");
const attendanceEditIndex = document.getElementById("attendanceEditIndex");
const attendanceSubjectInput = document.getElementById("attendanceSubjectInput");
const attendanceTotalInput = document.getElementById("attendanceTotalInput");
const attendancePresentInput = document.getElementById("attendancePresentInput");
const attendanceSaveButton = document.getElementById("attendanceSaveButton");
const attendanceCancelButton = document.getElementById("attendanceCancelButton");
const attendanceEditorMessage = document.getElementById("attendanceEditorMessage");
const attendanceEditorTableBody = document.getElementById("attendanceEditorTableBody");

async function getAttendanceUser() {
    const client = window.studentPortalSupabase;

    if (!client) {
        throw new Error("The secure account service is unavailable. Refresh and try again.");
    }

    const { data, error } = await client.auth.getSession();

    if (error) throw error;

    const user = data?.session?.user;

    if (!user) {
        throw new Error("Your session has expired. Please sign in again.");
    }

    return { client, user };
}

function resetAttendanceEditor() {
    if (!attendanceEditorForm) return;

    attendanceEditorForm.reset();

    if (attendanceEditIndex) attendanceEditIndex.value = "";
    if (attendanceSaveButton) attendanceSaveButton.textContent = "Add subject";
    if (attendanceCancelButton) attendanceCancelButton.hidden = true;
}

function renderAttendance() {
    const totalClasses = attendanceData.reduce((sum, item) => sum + item.total, 0);
    const totalPresent = attendanceData.reduce((sum, item) => sum + item.present, 0);
    const totalAbsent = totalClasses - totalPresent;
    const overallPercentage = totalClasses
        ? (totalPresent / totalClasses) * 100
        : 0;

    if (attendanceProgressCircle) {
        attendanceProgressCircle.style.setProperty(
            "--attendance-angle",
            `${Math.min(overallPercentage, 100) * 3.6}deg`
        );

        attendanceProgressCircle.setAttribute(
            "aria-label",
            totalClasses
                ? `Overall attendance is ${overallPercentage.toFixed(1)} percent`
                : "No attendance records yet"
        );
    }

    if (overallPercentageElement) {
        overallPercentageElement.textContent = totalClasses
            ? `${overallPercentage.toFixed(1)}%`
            : "\u2014";
    }

    if (totalClassesElement) totalClassesElement.textContent = totalClasses;
    if (presentClassesElement) presentClassesElement.textContent = totalPresent;
    if (absentClassesElement) absentClassesElement.textContent = totalAbsent;

    if (attendanceList) {
        attendanceList.replaceChildren();

        if (!attendanceData.length) {
            const empty = document.createElement("p");
            empty.className = "dashboard-empty-state";
            empty.textContent = attendanceLoadError ? "Unable to load attendance records. Please refresh and try again." : "No attendance records yet. Use Manage Attendance to add your records.";
            attendanceList.appendChild(empty);
        }

        attendanceData.forEach(item => {
            const percentage = item.total
                ? (item.present / item.total) * 100
                : 0;

            const wrapper = document.createElement("div");
            wrapper.className = "mb-4";

            const heading = document.createElement("div");
            heading.className = "attendance-subject-heading";

            const name = document.createElement("strong");
            name.textContent = item.subject;

            const percent = document.createElement("span");
            percent.textContent = `${percentage.toFixed(1)}%`;

            heading.append(name, percent);

            const progress = document.createElement("div");
            progress.className = "progress attendance-progress";

            const bar = document.createElement("div");
            bar.className = "progress-bar";
            bar.setAttribute("role", "progressbar");
            bar.style.width = `${percentage}%`;
            bar.setAttribute("aria-label", `${item.subject} attendance`);
            bar.setAttribute("aria-valuenow", percentage.toFixed(1));
            bar.setAttribute("aria-valuemin", "0");
            bar.setAttribute("aria-valuemax", "100");

            progress.appendChild(bar);
            wrapper.append(heading, progress);
            attendanceList.appendChild(wrapper);
        });
    }

    if (attendanceEditorTableBody) {
        attendanceEditorTableBody.replaceChildren();

        attendanceData.forEach(item => {
            const row = document.createElement("tr");

            [
                item.subject,
                item.total,
                item.present,
                item.total - item.present
            ].forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = String(value);
                row.appendChild(cell);
            });

            const actions = document.createElement("td");

            const edit = document.createElement("button");
            edit.type = "button";
            edit.className = "btn btn-sm btn-outline-primary me-2";
            edit.textContent = "Edit";

            edit.addEventListener("click", () => {
                attendanceEditIndex.value = item.id;
                attendanceSubjectInput.value = item.subject;
                attendanceTotalInput.value = String(item.total);
                attendancePresentInput.value = String(item.present);

                attendanceSaveButton.textContent = "Save changes";
                attendanceCancelButton.hidden = false;
                attendanceEditorMessage.textContent = `Editing ${item.subject}.`;

                attendanceSubjectInput.focus();
            });

            const del = document.createElement("button");
            del.type = "button";
            del.className = "btn btn-sm btn-outline-danger";
            del.textContent = "Delete";

            del.addEventListener("click", async () => {
                if (!window.confirm(`Delete attendance for "${item.subject}"?`)) {
                    return;
                }

                del.disabled = true;

                try {
                    const { client, user } = await getAttendanceUser();

                    const { data, error } = await client
                        .from("student_attendance")
                        .delete()
                        .eq("id", item.id)
                        .eq("user_id", user.id)
                        .select("id")
                        .maybeSingle();

                    if (error) throw error;

                    if (!data) {
                        throw new Error("The record was not deleted. Refresh and try again.");
                    }

                    attendanceData = attendanceData.filter(record => record.id !== item.id);

                    if (attendanceEditIndex.value === item.id) {
                        resetAttendanceEditor();
                    }

                    renderAttendance();
                    refreshDashboardOverview();

                    attendanceEditorMessage.textContent = "Attendance record deleted.";
                } catch (error) {
                    console.error("Attendance deletion failed:", error);
                    attendanceEditorMessage.textContent =
                        error.message || "Unable to delete attendance record.";
                    del.disabled = false;
                }
            });

            actions.append(edit, del);
            row.appendChild(actions);
            attendanceEditorTableBody.appendChild(row);
        });
    }
}

async function loadAttendanceData() {
    if (attendanceEditorMessage) {
        attendanceEditorMessage.textContent = "Loading attendance records...";
    }

    try {
        const { client, user } = await getAttendanceUser();

        const { data, error } = await client
            .from("student_attendance")
            .select("id,subject,total_classes,present_classes")
            .eq("user_id", user.id)
            .order("created_at", { ascending: true });

        if (error) throw error;

        attendanceLoadError = false;
        attendanceData = (data || []).map(item => ({
            id: item.id,
            subject: item.subject,
            total: Number(item.total_classes),
            present: Number(item.present_classes)
        }));

        renderAttendance();
        refreshDashboardOverview();

        if (attendanceEditorMessage) {
            attendanceEditorMessage.textContent = attendanceData.length
                ? "Attendance records loaded from your account."
                : "No attendance records added yet.";
        }
    } catch (error) {
        console.error("Attendance loading failed:", error);

        attendanceLoadError = true;
        if (!attendanceData.length && attendanceList) {
            attendanceList.replaceChildren();
            const errorMessage = document.createElement("p");
            errorMessage.className = "dashboard-empty-state";
            errorMessage.textContent = "Unable to load attendance records. Please refresh and try again.";
            attendanceList.appendChild(errorMessage);
        }

        if (attendanceEditorMessage) {
            attendanceEditorMessage.textContent =
                error.message || "Unable to load attendance records.";
        }
    }
}

if (toggleAttendanceEditor && attendanceEditorCard) {
    toggleAttendanceEditor.addEventListener("click", () => {
        attendanceEditorCard.hidden = !attendanceEditorCard.hidden;

        toggleAttendanceEditor.textContent = attendanceEditorCard.hidden
            ? "Manage Attendance"
            : "Close Attendance Editor";
    });
}

if (attendanceEditorForm) {
    attendanceEditorForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (!attendanceEditorForm.reportValidity()) return;

        const subject = attendanceSubjectInput.value.trim();
        const total = Number(attendanceTotalInput.value);
        const present = Number(attendancePresentInput.value);
        const editId = attendanceEditIndex.value;

        if (
            !subject ||
            subject.length > 100 ||
            !Number.isInteger(total) ||
            !Number.isInteger(present) ||
            total < 0 ||
            present < 0 ||
            present > total
        ) {
            attendanceEditorMessage.textContent =
                "Enter a valid subject and whole numbers. Present classes cannot exceed total classes.";
            return;
        }

        const duplicate = attendanceData.some(item =>
            item.subject.toLowerCase() === subject.toLowerCase() &&
            item.id !== editId
        );

        if (duplicate) {
            attendanceEditorMessage.textContent = "That subject already exists.";
            return;
        }

        attendanceSaveButton.disabled = true;

        try {
            const { client, user } = await getAttendanceUser();

            let savedRecord;

            if (editId === "") {
                const { data, error } = await client
                    .from("student_attendance")
                    .insert({
                        user_id: user.id,
                        subject,
                        total_classes: total,
                        present_classes: present
                    })
                    .select("id,subject,total_classes,present_classes")
                    .single();

                if (error) throw error;
                savedRecord = data;

                attendanceData.push({
                    id: savedRecord.id,
                    subject: savedRecord.subject,
                    total: Number(savedRecord.total_classes),
                    present: Number(savedRecord.present_classes)
                });
            } else {
                const { data, error } = await client
                    .from("student_attendance")
                    .update({
                        subject,
                        total_classes: total,
                        present_classes: present
                    })
                    .eq("id", editId)
                    .eq("user_id", user.id)
                    .select("id,subject,total_classes,present_classes")
                    .maybeSingle();

                if (error) throw error;

                if (!data) {
                    throw new Error("The attendance record was not updated. Refresh and try again.");
                }

                savedRecord = data;

                const index = attendanceData.findIndex(item => item.id === editId);

                if (index < 0) {
                    throw new Error("Updated record is no longer in the current list. Refresh and try again.");
                }

                attendanceData[index] = {
                    id: savedRecord.id,
                    subject: savedRecord.subject,
                    total: Number(savedRecord.total_classes),
                    present: Number(savedRecord.present_classes)
                };
            }

            resetAttendanceEditor();
            renderAttendance();
            refreshDashboardOverview();

            attendanceEditorMessage.textContent = "Attendance saved to your account.";
        } catch (error) {
            console.error("Attendance save failed:", error);
            attendanceEditorMessage.textContent =
                error.message || "Unable to save attendance record.";
        } finally {
            attendanceSaveButton.disabled = false;
        }
    });
}

if (attendanceCancelButton) {
    attendanceCancelButton.addEventListener("click", () => {
        resetAttendanceEditor();
        attendanceEditorMessage.textContent = "Edit cancelled.";
    });
}

renderAttendance();
loadAttendanceData();

/* ================= COURSES ================= */

/* ================= COURSES ================= */

let coursesData = [];
let coursesLoadError = false;

const coursesContainer = document.getElementById("coursesContainer");
const toggleCoursesEditor = document.getElementById("toggleCoursesEditor");
const coursesEditorCard = document.getElementById("coursesEditorCard");
const coursesEditorForm = document.getElementById("coursesEditorForm");
const coursesEditIndex = document.getElementById("coursesEditIndex");
const courseCodeInput = document.getElementById("courseCodeInput");
const courseNameInput = document.getElementById("courseNameInput");
const courseInstructorInput = document.getElementById("courseInstructorInput");
const courseProgressInput = document.getElementById("courseProgressInput");
const courseSaveButton = document.getElementById("courseSaveButton");
const courseCancelButton = document.getElementById("courseCancelButton");
const coursesEditorMessage = document.getElementById("coursesEditorMessage");
const coursesEditorTableBody = document.getElementById("coursesEditorTableBody");

async function getCoursesUser() {
    const client = window.studentPortalSupabase;

    if (!client) {
        throw new Error("Supabase client is unavailable. Refresh and try again.");
    }

    const { data, error } = await client.auth.getSession();

    if (error) throw error;

    const user = data?.session?.user;

    if (!user) {
        throw new Error("Your session has expired. Please sign in again.");
    }

    return { client, user };
}

function resetCoursesEditor() {
    if (coursesEditorForm) coursesEditorForm.reset();
    if (coursesEditIndex) coursesEditIndex.value = "";
    if (courseSaveButton) courseSaveButton.textContent = "Add course";
    if (courseCancelButton) courseCancelButton.hidden = true;
}

function renderCourses() {
    if (coursesContainer) {
        coursesContainer.replaceChildren();

        if (!coursesData.length) {
            const emptyColumn = document.createElement("div");
            emptyColumn.className = "col-12";

            const empty = document.createElement("div");
            empty.className = "dashboard-empty-state";
            empty.textContent =
                coursesLoadError ? "Unable to load courses. Please refresh and try again." : "No courses added yet. Use Manage Courses to add your semester courses.";

            emptyColumn.appendChild(empty);
            coursesContainer.appendChild(emptyColumn);
        }

        coursesData.forEach(course => {
            const column = document.createElement("div");
            column.className = "col-md-6 col-lg-4 course-column";

            const card = document.createElement("div");
            card.className = "dashboard-card course-card";

            const top = document.createElement("div");
            top.className = "course-card-top";

            const code = document.createElement("span");
            code.className = "course-code";
            code.textContent = course.code;

            const mark = document.createElement("span");
            mark.className = "course-card-mark";
            mark.setAttribute("aria-hidden", "true");
            mark.textContent = course.code.slice(-2);

            top.append(code, mark);

            const name = document.createElement("h5");
            name.textContent = course.name;

            const instructor = document.createElement("p");
            instructor.className = "course-instructor";
            instructor.append(document.createTextNode("Instructor "));

            const instructorName = document.createElement("strong");
            instructorName.textContent = course.instructor;
            instructor.appendChild(instructorName);

            const caption = document.createElement("div");
            caption.className = "course-progress-caption";

            const captionText = document.createElement("span");
            captionText.textContent = "Course progress";

            const progressValue = document.createElement("strong");
            progressValue.textContent = `${course.progress}%`;

            caption.append(captionText, progressValue);

            const progress = document.createElement("div");
            progress.className = "progress course-progress";
            progress.setAttribute("role", "progressbar");
            progress.setAttribute("aria-label", `${course.name} progress`);
            progress.setAttribute("aria-valuenow", course.progress);
            progress.setAttribute("aria-valuemin", "0");
            progress.setAttribute("aria-valuemax", "100");

            const bar = document.createElement("div");
            bar.className = "progress-bar";
            bar.style.width = `${course.progress}%`;
            progress.appendChild(bar);

            card.append(top, name, instructor, caption, progress);
            column.appendChild(card);
            coursesContainer.appendChild(column);
        });
    }

    if (coursesEditorTableBody) {
        coursesEditorTableBody.replaceChildren();

        coursesData.forEach((course, index) => {
            const row = document.createElement("tr");

            [course.code, course.name, course.instructor, `${course.progress}%`]
                .forEach(value => {
                    const cell = document.createElement("td");
                    cell.textContent = value;
                    row.appendChild(cell);
                });

            const actions = document.createElement("td");

            const edit = document.createElement("button");
            edit.type = "button";
            edit.className = "btn btn-sm btn-outline-primary me-2";
            edit.textContent = "Edit";

            edit.addEventListener("click", () => {
                coursesEditIndex.value = String(course.id);
                courseCodeInput.value = course.code;
                courseNameInput.value = course.name;
                courseInstructorInput.value = course.instructor;
                courseProgressInput.value = String(course.progress);

                courseSaveButton.textContent = "Save changes";
                courseCancelButton.hidden = false;
                coursesEditorMessage.textContent = `Editing ${course.name}.`;
                courseCodeInput.focus();
            });

            const del = document.createElement("button");
            del.type = "button";
            del.className = "btn btn-sm btn-outline-danger";
            del.textContent = "Delete";

            del.addEventListener("click", async () => {
                if (!window.confirm(`Delete course "${course.name}"?`)) return;

                del.disabled = true;
                coursesEditorMessage.textContent = "Deleting course...";

                try {
                    const { client, user } = await getCoursesUser();

                    const { data, error } = await client
                        .from("student_courses")
                        .delete()
                        .eq("id", course.id)
                        .eq("user_id", user.id)
                        .select("id")
                        .maybeSingle();

                    if (error) throw error;

                    if (!data) {
                        throw new Error("Course not found or deletion was not permitted. Refresh and try again.");
                    }

                    coursesData = coursesData.filter(item => item.id !== course.id);

                    resetCoursesEditor();
                    renderCourses();
                    refreshDashboardOverview();

                    coursesEditorMessage.textContent = "Course deleted from your account.";
                } catch (error) {
                    console.error("Course deletion failed:", error);
                    coursesEditorMessage.textContent =
                        error.message || "Unable to delete course. Please try again.";
                    del.disabled = false;
                }
            });

            actions.append(edit, del);
            row.appendChild(actions);
            coursesEditorTableBody.appendChild(row);
        });
    }

    const dashboardCourseProgress = document.getElementById("dashboardCourseProgress");

    if (dashboardCourseProgress) {
        const spotlightCourses = coursesData
            .slice()
            .sort((a, b) => b.progress - a.progress)
            .slice(0, 4);

        dashboardCourseProgress.replaceChildren();

        spotlightCourses.forEach(course => {
            const item = document.createElement("div");
            item.className = "course-progress-item";

            const heading = document.createElement("div");
            heading.className = "course-progress-heading";

            const name = document.createElement("strong");
            name.textContent = course.name;

            const value = document.createElement("span");
            value.textContent = `${course.progress}%`;

            heading.append(name, value);

            const track = document.createElement("div");
            track.className = "course-progress-track";
            track.setAttribute("role", "progressbar");
            track.setAttribute("aria-label", `${course.name} progress`);
            track.setAttribute("aria-valuenow", course.progress);
            track.setAttribute("aria-valuemin", "0");
            track.setAttribute("aria-valuemax", "100");

            const fill = document.createElement("span");
            fill.style.width = `${course.progress}%`;
            track.appendChild(fill);

            item.append(heading, track);
            dashboardCourseProgress.appendChild(item);
        });
    }
}

async function loadCoursesData() {
    if (coursesEditorMessage) {
        coursesEditorMessage.textContent = "Loading courses...";
    }

    try {
        const { client, user } = await getCoursesUser();

        const { data, error } = await client
            .from("student_courses")
            .select("id,course_code,course_name,instructor,progress")
            .eq("user_id", user.id)
            .order("created_at", { ascending: true });

        if (error) throw error;

        coursesLoadError = false;
        coursesData = (data || []).map(item => ({
            id: item.id,
            code: item.course_code,
            name: item.course_name,
            instructor: item.instructor,
            progress: Number(item.progress)
        }));

        renderCourses();
        refreshDashboardOverview();

        if (coursesEditorMessage) {
            coursesEditorMessage.textContent = coursesData.length
                ? "Courses loaded from your account."
                : "No courses found. Add your semester courses.";
        }
    } catch (error) {
        console.error("Courses loading failed:", error);

        coursesLoadError = true;
        renderCourses();

        if (coursesEditorMessage) {
            coursesEditorMessage.textContent =
                error.message || "Unable to load courses. Refresh and try again.";
        }
    }
}

if (toggleCoursesEditor && coursesEditorCard) {
    toggleCoursesEditor.addEventListener("click", () => {
        coursesEditorCard.hidden = !coursesEditorCard.hidden;
        toggleCoursesEditor.textContent = coursesEditorCard.hidden
            ? "Manage Courses"
            : "Close Courses Editor";
    });
}

if (coursesEditorForm) {
    coursesEditorForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (!coursesEditorForm.reportValidity()) return;

        const course = {
            code: courseCodeInput.value.trim(),
            name: courseNameInput.value.trim(),
            instructor: courseInstructorInput.value.trim(),
            progress: Number(courseProgressInput.value)
        };

        if (!course.code || !course.name || !course.instructor ||
            !Number.isInteger(course.progress) ||
            course.progress < 0 || course.progress > 100) {
            coursesEditorMessage.textContent =
                "Complete all fields and enter progress from 0 to 100.";
            return;
        }

        const editId = coursesEditIndex.value;

        if (coursesData.some(item =>
            item.code.toLowerCase() === course.code.toLowerCase() &&
            String(item.id) !== editId
        )) {
            coursesEditorMessage.textContent = "That course code already exists.";
            return;
        }

        courseSaveButton.disabled = true;
        coursesEditorMessage.textContent = "Saving course...";

        try {
            const { client, user } = await getCoursesUser();

            const payload = {
                course_code: course.code,
                course_name: course.name,
                instructor: course.instructor,
                progress: course.progress
            };

            if (editId === "") {
                const { data, error } = await client
                    .from("student_courses")
                    .insert({
                        user_id: user.id,
                        ...payload
                    })
                    .select("id,course_code,course_name,instructor,progress")
                    .single();

                if (error) throw error;

                coursesData.push({
                    id: data.id,
                    code: data.course_code,
                    name: data.course_name,
                    instructor: data.instructor,
                    progress: Number(data.progress)
                });
            } else {
                const existing = coursesData.find(item =>
                    String(item.id) === editId
                );

                if (!existing?.id) {
                    throw new Error("Course not found. Refresh and try again.");
                }

                const { data, error } = await client
                    .from("student_courses")
                    .update(payload)
                    .eq("id", existing.id)
                    .eq("user_id", user.id)
                    .select("id,course_code,course_name,instructor,progress")
                    .maybeSingle();

                if (error) throw error;

                if (!data) {
                    throw new Error("Course not found or update was not permitted. Refresh and try again.");
                }

                const updatedCourse = {
                    id: data.id,
                    code: data.course_code,
                    name: data.course_name,
                    instructor: data.instructor,
                    progress: Number(data.progress)
                };

                coursesData = coursesData.map(item =>
                    String(item.id) === String(data.id) ? updatedCourse : item
                );
            }

            resetCoursesEditor();
            renderCourses();
            refreshDashboardOverview();

            coursesEditorMessage.textContent = "Course saved to your account.";
        } catch (error) {
            console.error("Course save failed:", error);
            coursesEditorMessage.textContent =
                error.message || "Unable to save course. Please try again.";
        } finally {
            courseSaveButton.disabled = false;
        }
    });
}

if (courseCancelButton) {
    courseCancelButton.addEventListener("click", () => {
        resetCoursesEditor();
        coursesEditorMessage.textContent = "Edit cancelled.";
    });
}

renderCourses();
loadCoursesData();
/* ================= ASSIGNMENTS ================= */

function parseAssignmentDate(dateText) {
    const [day, monthName, year] = dateText.replace(/,/g, "").trim().split(/\s+/);
    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    return new Date(Number(year), months.indexOf(monthName), Number(day));
}

function getAssignmentDateOffset(daysFromToday) {
    const dueDate = new Date();
    dueDate.setHours(12, 0, 0, 0);
    dueDate.setDate(dueDate.getDate() + daysFromToday);

    return dueDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
}



function formatAssignmentDate(dateText) {
    const [year, month, day] = dateText.split("-").map(Number);
    return new Date(year, month - 1, day, 12).toLocaleDateString("en-IN", {
        day: "2-digit", month: "long", year: "numeric"
    });
}

function toAssignmentDateInput(dateText) {
    const match = /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/.exec(dateText.trim());
    if (match) {
        const months = [
            "January", "February", "March", "April", "May", "June",
            "July", "August", "September", "October", "November", "December"
        ];
        const month = months.findIndex(x => x.toLowerCase() === match[2].toLowerCase()) + 1;
        if (month > 0) return `${match[3]}-${String(month).padStart(2, "0")}-${String(Number(match[1])).padStart(2, "0")}`;
    }
    const date = new Date(dateText);
    if (Number.isNaN(date.getTime())) return "";
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

let assignmentsData = [];

var assignmentsContainer = document.getElementById("assignmentsContainer");
var assignmentCount = document.getElementById("assignmentCount");
var assignmentSearch = document.getElementById("assignmentSearch");
var assignmentFilters = document.querySelectorAll(".assignment-filter");
var toggleAssignmentsEditor = document.getElementById("toggleAssignmentsEditor");
var assignmentsEditorCard = document.getElementById("assignmentsEditorCard");
var assignmentsEditorForm = document.getElementById("assignmentsEditorForm");
var assignmentsEditIndex = document.getElementById("assignmentsEditIndex");
var assignmentTitleInput = document.getElementById("assignmentTitleInput");
var assignmentSubjectInput = document.getElementById("assignmentSubjectInput");
var assignmentDueDateInput = document.getElementById("assignmentDueDateInput");
var assignmentStatusInput = document.getElementById("assignmentStatusInput");
var assignmentSaveButton = document.getElementById("assignmentSaveButton");
var assignmentCancelButton = document.getElementById("assignmentCancelButton");
var assignmentsEditorMessage = document.getElementById("assignmentsEditorMessage");
var assignmentsEditorTableBody = document.getElementById("assignmentsEditorTableBody");

async function getAssignmentsUser() {
    const client = window.studentPortalSupabase;

    if (!client) {
        throw new Error("Supabase client is unavailable. Refresh the page and try again.");
    }

    const { data, error } = await client.auth.getSession();

    if (error) throw error;

    const user = data?.session?.user;

    if (!user) {
        throw new Error("Your session has expired. Please log in again.");
    }

    return { client, user };
}

function getAssignmentBadgeClass(status) {
    if (status === "Completed") return "bg-success";
    if (status === "Pending") return "bg-warning text-dark";
    if (status === "Due Soon") return "bg-danger";
    return "bg-secondary";
}

function applyAssignmentFilters() {
    const searchText = assignmentSearch
        ? assignmentSearch.value.trim().toLowerCase()
        : "";

    const selectedStatus =
        document.querySelector(".assignment-filter.active")?.getAttribute("data-status") || "All";

    if (!assignmentsContainer) return;

    assignmentsContainer.querySelectorAll(".assignment").forEach(item => {
        const matchesSearch = item.textContent.toLowerCase().includes(searchText);
        const matchesStatus =
            selectedStatus === "All" ||
            item.getAttribute("data-status") === selectedStatus;

        item.style.display = matchesSearch && matchesStatus ? "flex" : "none";
    });
}

function renderAssignments() {
    if (assignmentsContainer) {
        assignmentsContainer.replaceChildren();

        if (!assignmentsData.length) {
            const empty = document.createElement("div");
            empty.className = "dashboard-empty-state";
            empty.textContent =
                "No assignments added yet. Use Manage Assignments to add your coursework.";
            assignmentsContainer.appendChild(empty);
        }

        assignmentsData.forEach(assignment => {
            const item = document.createElement("div");
            item.className = "assignment";
            item.setAttribute("data-status", assignment.status);

            const details = document.createElement("div");
            const title = document.createElement("h6");
            title.textContent = assignment.title;

            const description = document.createElement("p");
            description.textContent =
                `${assignment.subject} | Due: ${assignment.dueDate}`;

            details.append(title, description);

            const badge = document.createElement("span");
            badge.className = `badge ${getAssignmentBadgeClass(assignment.status)}`;
            badge.textContent = assignment.status;

            item.append(details, badge);
            assignmentsContainer.appendChild(item);
        });
    }

    if (assignmentCount) {
        assignmentCount.textContent = `${assignmentsData.length} Assignments`;
    }

    if (assignmentsEditorTableBody) {
        assignmentsEditorTableBody.replaceChildren();

        assignmentsData.forEach((assignment, index) => {
            const row = document.createElement("tr");

            [
                assignment.title,
                assignment.subject,
                assignment.dueDate,
                assignment.status
            ].forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            const actions = document.createElement("td");

            const edit = document.createElement("button");
            edit.type = "button";
            edit.className = "btn btn-sm btn-outline-primary me-2";
            edit.textContent = "Edit";

            edit.addEventListener("click", () => {
                assignmentsEditIndex.value = String(assignment.id);
                assignmentTitleInput.value = assignment.title;
                assignmentSubjectInput.value = assignment.subject;
                assignmentDueDateInput.value = assignment.dueDateISO;
                assignmentStatusInput.value = assignment.status;
                assignmentSaveButton.textContent = "Save changes";
                assignmentCancelButton.hidden = false;
                assignmentsEditorMessage.textContent =
                    `Editing ${assignment.title}.`;
                assignmentTitleInput.focus();
            });

            const del = document.createElement("button");
            del.type = "button";
            del.className = "btn btn-sm btn-outline-danger";
            del.textContent = "Delete";

            del.addEventListener("click", async () => {
                if (!window.confirm(`Delete assignment "${assignment.title}"?`)) return;

                del.disabled = true;
                assignmentsEditorMessage.textContent = "Deleting assignment...";

                try {
                    const { client, user } = await getAssignmentsUser();

                    const { data, error } = await client
                        .from("student_assignments")
                        .delete()
                        .eq("id", assignment.id)
                        .eq("user_id", user.id)
                        .select("id")
                        .maybeSingle();

                    if (error) throw error;
                    if (!data) {
                        throw new Error("Assignment not found or deletion was not permitted.");
                    }

                    assignmentsData = assignmentsData.filter(
                        item => item.id !== assignment.id
                    );

                    resetAssignmentsEditor();
                    renderAssignments();
                    renderAssignmentDashboardSummaries();
                    refreshDashboardOverview();

                    assignmentsEditorMessage.textContent = "Assignment deleted successfully.";
                } catch (error) {
                    console.error("Assignment deletion failed:", error);
                    assignmentsEditorMessage.textContent =
                        error.message || "Unable to delete assignment.";
                    del.disabled = false;
                }
            });

            actions.append(edit, del);
            row.appendChild(actions);
            assignmentsEditorTableBody.appendChild(row);
        });
    }

    applyAssignmentFilters();
}

function resetAssignmentsEditor() {
    if (!assignmentsEditorForm) return;

    assignmentsEditorForm.reset();
    assignmentsEditIndex.value = "";
    assignmentSaveButton.textContent = "Add assignment";
    assignmentCancelButton.hidden = true;
}

async function loadAssignmentsFromSupabase() {
    try {
        const { client, user } = await getAssignmentsUser();

        const { data, error } = await client
            .from("student_assignments")
            .select("id,title,subject,due_date,status")
            .eq("user_id", user.id)
            .order("due_date", { ascending: true });

        if (error) throw error;

        assignmentsData = (data || []).map(item => ({
            id: item.id,
            title: item.title,
            subject: item.subject,
            dueDateISO: item.due_date,
            dueDate: formatAssignmentDate(item.due_date),
            status: item.status
        }));

        renderAssignments();
        renderAssignmentDashboardSummaries();
        refreshDashboardOverview();

        if (assignmentsEditorMessage) {
            assignmentsEditorMessage.textContent = "Assignments loaded from your account.";
        }
    } catch (error) {
        console.error("Assignments loading failed:", error);

        if (assignmentsEditorMessage) {
            assignmentsEditorMessage.textContent =
                error.message || "Unable to load assignments.";
        }

        if (assignmentsContainer) {
            assignmentsContainer.replaceChildren();

            const message = document.createElement("div");
            message.className = "dashboard-empty-state";
            message.textContent = "Unable to load assignments. Please refresh and try again.";
            assignmentsContainer.appendChild(message);
        }
    }
}

function renderAssignmentDashboardSummaries() {
    const pending = assignmentsData.filter(x => x.status !== "Completed");
    const dueSoon = assignmentsData.filter(x => x.status === "Due Soon");

    const dashboardAssignments = document.getElementById("dashboardAssignments");
    if (dashboardAssignments) dashboardAssignments.textContent = assignmentsData.length;

    const dashboardAssignmentNote = document.getElementById("dashboardAssignmentNote");
    if (dashboardAssignmentNote) dashboardAssignmentNote.textContent = `${pending.length} pending \u00B7 ${dueSoon.length} due soon`;

    const navAssignmentCount = document.getElementById("navAssignmentCount");
    if (navAssignmentCount) navAssignmentCount.textContent = pending.length;

    const heroSummary = document.getElementById("heroSummary");
    if (heroSummary) {
        const attendanceValue = document.getElementById("overallPercentage")?.textContent || "0%";
        const totalValue = document.getElementById("totalClasses")?.textContent || "0";
        const duePhrase = dueSoon.length === 1 ? "1 assignment is due soon" : `${dueSoon.length} assignments are due soon`;
        heroSummary.textContent = `Your attendance is ${attendanceValue} across ${totalValue} classes. ${duePhrase}; keep your next deadlines in view.`;
    }

    const dashboardUpcoming = document.getElementById("dashboardUpcoming");
    if (dashboardUpcoming) {
        const upcoming = pending.slice().sort((a, b) =>
            parseAssignmentDate(a.dueDate) - parseAssignmentDate(b.dueDate)
        ).slice(0, 3);

        if (!upcoming.length) {
            dashboardUpcoming.replaceChildren();
            const empty = document.createElement("div");
            empty.className = "dashboard-empty-state";
            const message = document.createElement("div");
            const strong = document.createElement("strong");
            strong.textContent = "All caught up";
            const detail = document.createElement("span");
            detail.textContent = "No upcoming assignments right now.";
            message.append(strong, detail);
            empty.append(message);
            dashboardUpcoming.appendChild(empty);
        } else {
            dashboardUpcoming.replaceChildren();
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            upcoming.forEach(assignment => {
                const dueDate = parseAssignmentDate(assignment.dueDate);
                const dayDelta = Math.round((dueDate - today) / 86400000);
                const dueLabel = dayDelta < 0
                    ? `Overdue by ${Math.abs(dayDelta)} day${Math.abs(dayDelta) === 1 ? "" : "s"}`
                    : dayDelta === 0 ? "Due today"
                    : dayDelta === 1 ? "Due tomorrow" : `Due in ${dayDelta} days`;

                const item = document.createElement("div");
                item.className = `upcoming-item ${assignment.status === "Due Soon" || dayDelta <= 2 ? "deadline-urgent" : ""}`;
                const dateBlock = document.createElement("div");
                dateBlock.className = "deadline-date";
                const day = document.createElement("strong");
                day.textContent = dueDate.toLocaleDateString("en-IN", { day: "2-digit" });
                const month = document.createElement("span");
                month.textContent = dueDate.toLocaleDateString("en-IN", { month: "short" });
                dateBlock.append(day, month);

                const copy = document.createElement("div");
                copy.className = "upcoming-copy";
                const title = document.createElement("strong");
                title.textContent = assignment.title;
                const subject = document.createElement("span");
                subject.textContent = assignment.subject;
                copy.append(title, subject);

                const label = document.createElement("span");
                label.className = "deadline-label";
                label.textContent = dueLabel;
                item.append(dateBlock, copy, label);
                dashboardUpcoming.appendChild(item);
            });
        }
    }
}

if (toggleAssignmentsEditor && assignmentsEditorCard) {
    toggleAssignmentsEditor.addEventListener("click", () => {
        assignmentsEditorCard.hidden = !assignmentsEditorCard.hidden;
        toggleAssignmentsEditor.textContent = assignmentsEditorCard.hidden
            ? "Manage Assignments"
            : "Close Assignments Editor";
    });
}

if (assignmentsEditorForm) {
    assignmentsEditorForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (!assignmentsEditorForm.reportValidity()) return;

        const title = assignmentTitleInput.value.trim().slice(0, 120);
        const subject = assignmentSubjectInput.value.trim().slice(0, 100);
        const dueDateValue = assignmentDueDateInput.value;
        const status = assignmentStatusInput.value;

        if (
            !title ||
            !subject ||
            !dueDateValue ||
            !["Pending", "Due Soon", "Completed"].includes(status)
        ) {
            assignmentsEditorMessage.textContent =
                "Complete all fields with valid values.";
            return;
        }

        const payload = {
            title,
            subject,
            due_date: dueDateValue,
            status
        };

        const editId = assignmentsEditIndex.value;
        const existing = editId === ""
            ? null
            : assignmentsData.find(item => String(item.id) === editId);

        if (editId !== "" && !existing) {
            assignmentsEditorMessage.textContent =
                "Record not found. Refresh and try again.";
            return;
        }

        assignmentSaveButton.disabled = true;
        assignmentsEditorMessage.textContent = "Saving assignment...";

        try {
            const { client, user } = await getAssignmentsUser();

            let savedRecord;

            if (existing) {
                const { data, error } = await client
                    .from("student_assignments")
                    .update(payload)
                    .eq("id", existing.id)
                    .eq("user_id", user.id)
                    .select("id,title,subject,due_date,status")
                    .maybeSingle();

                if (error) throw error;
                if (!data) {
                    throw new Error("Assignment not found or update was not permitted.");
                }

                savedRecord = data;
            } else {
                const { data, error } = await client
                    .from("student_assignments")
                    .insert({
                        ...payload,
                        user_id: user.id
                    })
                    .select("id,title,subject,due_date,status")
                    .single();

                if (error) throw error;

                savedRecord = data;
            }

            const mappedRecord = {
                id: savedRecord.id,
                title: savedRecord.title,
                subject: savedRecord.subject,
                dueDateISO: savedRecord.due_date,
                dueDate: formatAssignmentDate(savedRecord.due_date),
                status: savedRecord.status
            };

            if (existing) {
                assignmentsData = assignmentsData.map(item =>
                    String(item.id) === String(mappedRecord.id) ? mappedRecord : item
                );
            } else {
                assignmentsData.push(mappedRecord);
            }

            resetAssignmentsEditor();
            renderAssignments();
            renderAssignmentDashboardSummaries();
            refreshDashboardOverview();

            assignmentsEditorMessage.textContent =
                existing
                    ? "Assignment updated in your account."
                    : "Assignment saved to your account.";
        } catch (error) {
            console.error("Assignment save failed:", error);
            assignmentsEditorMessage.textContent =
                error.message || "Unable to save assignment.";
        } finally {
            assignmentSaveButton.disabled = false;
        }
    });
}

if (assignmentCancelButton) {
    assignmentCancelButton.addEventListener("click", () => {
        resetAssignmentsEditor();
        assignmentsEditorMessage.textContent = "Edit cancelled.";
    });
}

assignmentFilters.forEach(filter => {
    filter.addEventListener("click", () => {
        assignmentFilters.forEach(button => {
            button.classList.remove("active");
            button.setAttribute("aria-pressed", "false");
        });

        filter.classList.add("active");
        filter.setAttribute("aria-pressed", "true");
        applyAssignmentFilters();
    });
});

if (assignmentSearch) {
    assignmentSearch.addEventListener("input", applyAssignmentFilters);
}

renderAssignments();
loadAssignmentsFromSupabase();

/* ================= DASHBOARD DATA ================= */

const welcomeName =
    document.getElementById("welcomeName");

if (welcomeName) {
    welcomeName.textContent =
        studentData.name;
}

const currentDate =
    document.getElementById("currentDate");

if (currentDate) {

    const today = new Date();

    currentDate.textContent =
        today.toLocaleDateString(
            "en-IN",
            {
                day: "2-digit",
                month: "long",
                year: "numeric"
            }
        );

}

function refreshDashboardOverview() {
const dashboardAttendance =
    document.getElementById("dashboardAttendance");

if (dashboardAttendance) {
    const dashboardCardTotalClasses = attendanceData.reduce(
        (sum, subject) => sum + Number(subject.total || 0), 0
    );
    const dashboardCardTotalPresent = attendanceData.reduce(
        (sum, subject) => sum + Number(subject.present || 0), 0
    );
    const dashboardCardPercentage = dashboardCardTotalClasses
        ? (dashboardCardTotalPresent / dashboardCardTotalClasses) * 100
        : 0;

    dashboardAttendance.textContent = dashboardCardTotalClasses ? `${dashboardCardPercentage.toFixed(1)}%` : "\u2014";
}

const dashboardAssignments =
    document.getElementById("dashboardAssignments");

if (dashboardAssignments) {

    dashboardAssignments.textContent =
        assignmentsData.length;

}

const dashboardCourses =
    document.getElementById("dashboardCourses");

if (dashboardCourses) {

    dashboardCourses.textContent =
        coursesData.length;

}

/* ================= DASHBOARD OVERVIEW ================= */

const dashboardTotalClasses = attendanceData.reduce(
    (sum, subject) => sum + Number(subject.total || 0), 0
);
const dashboardTotalPresent = attendanceData.reduce(
    (sum, subject) => sum + Number(subject.present || 0), 0
);
const dashboardOverallPercentage = dashboardTotalClasses
    ? (dashboardTotalPresent / dashboardTotalClasses) * 100
    : 0;

const heroAttendanceRing =
    document.getElementById("heroAttendanceRing");

if (heroAttendanceRing) {
    const attendanceAngle = Math.min(dashboardOverallPercentage, 100) * 3.6;
    heroAttendanceRing.style.setProperty(
        "--attendance-angle",
        `${attendanceAngle}deg`
    );
    heroAttendanceRing.setAttribute(
        "aria-label",
        dashboardTotalClasses ? `Attendance is ${dashboardOverallPercentage.toFixed(1)} percent` : "No attendance records yet"
    );
}

const heroAttendanceValue =
    document.getElementById("heroAttendanceValue");

if (heroAttendanceValue) {
    heroAttendanceValue.textContent = dashboardTotalClasses ? `${dashboardOverallPercentage.toFixed(1)}%` : "\u2014";
}

const attendanceInsight =
    document.getElementById("attendanceInsight");

if (attendanceInsight) {
    attendanceInsight.textContent = dashboardTotalClasses
        ? `Across ${dashboardTotalClasses} classes this semester`
        : "No attendance records yet";
}

const pendingAssignments = assignmentsData.filter(function(assignment) {
    return assignment.status !== "Completed";
});

const dueSoonAssignments = assignmentsData.filter(function(assignment) {
    return assignment.status === "Due Soon";
});

const dashboardAssignmentNote =
    document.getElementById("dashboardAssignmentNote");

if (dashboardAssignmentNote) {
    dashboardAssignmentNote.textContent = `${pendingAssignments.length} pending \u00B7 ${dueSoonAssignments.length} due soon`;
}

const navAssignmentCount =
    document.getElementById("navAssignmentCount");

if (navAssignmentCount) {
    navAssignmentCount.textContent = pendingAssignments.length;
}

const heroSummary =
    document.getElementById("heroSummary");

if (heroSummary) {
    const duePhrase = dueSoonAssignments.length === 1
        ? "1 assignment is due soon"
        : `${dueSoonAssignments.length} assignments are due soon`;
    const attendancePhrase = dashboardTotalClasses
        ? `Your attendance is ${dashboardOverallPercentage.toFixed(1)}% across ${dashboardTotalClasses} classes.`
        : "No attendance records have been added yet.";
    heroSummary.textContent = `${attendancePhrase} ${duePhrase}. Add your records to keep your dashboard current.`;
}

const dashboardUpcoming =
    document.getElementById("dashboardUpcoming");

if (dashboardUpcoming) {
    const upcomingAssignments = assignmentsData
        .filter(function(assignment) {
            return assignment.status !== "Completed";
        })
        .sort(function(first, second) {
            return parseAssignmentDate(first.dueDate) - parseAssignmentDate(second.dueDate);
        })
        .slice(0, 3);

    if (upcomingAssignments.length === 0) {
        const emptyState = document.createElement("div");
        emptyState.className = "dashboard-empty-state";

        const mark = document.createElement("span");
        mark.className = "empty-state-mark";
        mark.setAttribute("aria-hidden", "true");
        mark.textContent = "\u2713";

        const message = document.createElement("div");

        const heading = document.createElement("strong");
        heading.textContent = assignmentsData.length ? "All caught up" : "No assignments added yet";

        const description = document.createElement("span");
        description.textContent = assignmentsData.length ? "No upcoming assignments right now." : "Use Manage Assignments to add your coursework.";

        message.append(heading, description);
        emptyState.append(mark, message);
        dashboardUpcoming.replaceChildren(emptyState);
    } else {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const assignmentItems = upcomingAssignments.map(function(assignment) {
            const dueDate = parseAssignmentDate(assignment.dueDate);
            const dayDelta = Math.round((dueDate - today) / 86400000);

            const dueLabel = dayDelta < 0
                ? `Overdue by ${Math.abs(dayDelta)} day${Math.abs(dayDelta) === 1 ? "" : "s"}`
                : dayDelta === 0
                    ? "Due today"
                    : dayDelta === 1
                        ? "Due tomorrow"
                        : `Due in ${dayDelta} days`;

            const urgency = assignment.status === "Due Soon" || dayDelta <= 2
                ? "deadline-urgent"
                : "";

            const item = document.createElement("div");
            item.className = `upcoming-item ${urgency}`;

            const dateContainer = document.createElement("div");
            dateContainer.className = "deadline-date";

            const day = document.createElement("strong");
            day.textContent = dueDate.toLocaleDateString("en-IN", {
                day: "2-digit"
            });

            const month = document.createElement("span");
            month.textContent = dueDate.toLocaleDateString("en-IN", {
                month: "short"
            });

            dateContainer.append(day, month);

            const copy = document.createElement("div");
            copy.className = "upcoming-copy";

            const title = document.createElement("strong");
            title.textContent = assignment.title;

            const subject = document.createElement("span");
            subject.textContent = assignment.subject;

            copy.append(title, subject);

            const label = document.createElement("span");
            label.className = "deadline-label";
            label.textContent = dueLabel;

            item.append(dateContainer, copy, label);

            return item;
        });

        dashboardUpcoming.replaceChildren(...assignmentItems);
    }
}
const dashboardCourseProgress =
    document.getElementById("dashboardCourseProgress");

if (dashboardCourseProgress) {
    const spotlightCourses = coursesData
        .slice()
        .sort(function(first, second) {
            return second.progress - first.progress;
        })
        .slice(0, 4);

    const courseItems = spotlightCourses.map(function(course) {
        const item = document.createElement("div");
        item.className = "course-progress-item";

        const heading = document.createElement("div");
        heading.className = "course-progress-heading";

        const name = document.createElement("strong");
        name.textContent = course.name;

        const percentage = document.createElement("span");
        percentage.textContent = `${course.progress}%`;

        heading.append(name, percentage);

        const track = document.createElement("div");
        track.className = "course-progress-track";
        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-label", `${course.name} progress`);

        const progressValue = Math.min(
            100,
            Math.max(0, Number(course.progress) || 0)
        );

        track.setAttribute("aria-valuenow", String(progressValue));
        track.setAttribute("aria-valuemin", "0");
        track.setAttribute("aria-valuemax", "100");

        const bar = document.createElement("span");
        bar.style.width = `${progressValue}%`;

        track.appendChild(bar);
        item.append(heading, track);

        return item;
    });

    if (courseItems.length) {
        dashboardCourseProgress.replaceChildren(...courseItems);
    } else {
        const emptyCourses = document.createElement("div");
        emptyCourses.className = "dashboard-empty-state";
        const message = document.createElement("div");
        const heading = document.createElement("strong");
        heading.textContent = "No courses added yet";
        const description = document.createElement("span");
        description.textContent = "Use Manage Courses to add your semester courses.";
        message.append(heading, description);
        emptyCourses.appendChild(message);
        dashboardCourseProgress.replaceChildren(emptyCourses);
    }
}
}

refreshDashboardOverview();

/* ================= RECENT ACTIVITY ================= */

const activityContainer = document.getElementById("activityContainer");

if (activityContainer) {
    const emptyActivity = document.createElement("div");
    emptyActivity.className = "dashboard-empty-state";
    const activityMessage = document.createElement("div");
    const activityHeading = document.createElement("strong");
    activityHeading.textContent = "No recent activity yet";
    const activityDescription = document.createElement("span");
    activityDescription.textContent = "Your academic updates will appear here when you add records.";
    activityMessage.append(activityHeading, activityDescription);
    emptyActivity.appendChild(activityMessage);
    activityContainer.replaceChildren(emptyActivity);
}

/* ================= THEME TOGGLE ================= */

const themeToggle =
    document.getElementById("themeToggle");

const savedTheme =
    localStorage.getItem("theme");

if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
}

function updateThemeButton() {

    if (!themeToggle) {
        return;
    }

    if (document.body.classList.contains("dark-mode")) {

        themeToggle.textContent =
            "Light Mode";

    } else {

        themeToggle.textContent =
            "Dark Mode";

    }

}

updateThemeButton();

if (themeToggle) {

    themeToggle.addEventListener("click", function() {

        document.body.classList.toggle("dark-mode");

        if (
            document.body.classList.contains("dark-mode")
        ) {

            localStorage.setItem(
                "theme",
                "dark"
            );

        } else {

            localStorage.setItem(
                "theme",
                "light"
            );

        }

        updateThemeButton();

    });

}
