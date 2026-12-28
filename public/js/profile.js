document.addEventListener("DOMContentLoaded", () => {
    const sidebarItems = document.querySelectorAll(".sidebar-item[data-tab]");
    const tabTriggers = document.querySelectorAll("[data-tab]");
    const noticeStack = document.getElementById("noticeStack");

    const editButton = document.getElementById("btnEditProfile");
    const cancelButton = document.getElementById("btnCancelEdit");
    const viewDetailsButton = document.getElementById("btnViewDetails");
    const saveButton = document.getElementById("btnSaveProfile");
    const copyReferralButton = document.getElementById("btnCopyReferral");

    const editForm = document.getElementById("profileEditForm");
    const readView = document.getElementById("profileReadView");

    const nameInput = document.getElementById("inputFullName");
    const phoneInput = document.getElementById("inputPhone");
    const genderInput = document.getElementById("selectGender");
    const dobInput = document.getElementById("inputDob");

    const nameError = document.getElementById("nameError");
    const phoneError = document.getElementById("phoneError");
    const genderError = document.getElementById("genderError");
    const dobError = document.getElementById("dobError");

    // Custom Gender Dropdown Elements
    const genderDropdown = document.getElementById("genderDropdown");
    const genderTrigger = document.getElementById("genderTrigger");
    const genderTriggerText = document.getElementById("genderTriggerText");
    const genderOptions = genderDropdown?.querySelectorAll(".gender-select-option") || [];

    // Mini Chef Concierge
    const chefConcierge = document.getElementById("chefConcierge");
    const chefConciergeMsg = document.getElementById("chefConciergeMsg");

    const CHEF_TAB_MESSAGES = {
        account: "Welcome back to your kitchen!",
        addresses: "Where should we deliver?",
        orders: "Tracking your curry kits!",
        wallet: "Checking your spice credits!",
        security: "Guarding your secret key!",
        referrals: "Share the taste, earn rewards!"
    };

    const setChefMood = (message, mood = "") => {
        if (!chefConcierge || !chefConciergeMsg) return;
        chefConciergeMsg.textContent = message;
        chefConcierge.classList.remove("is-happy", "is-oops");
        if (mood) {
            void chefConcierge.offsetWidth;
            chefConcierge.classList.add(mood);
        }
    };

    // =========================
    // TOP-CENTER EMERALD-GLASS NOTICE (Zero Browser Alerts)
    // =========================
    const showNotice = (message, isError = false, title = "") => {
        if (!noticeStack || !message) return;

        const duration = isError ? 4200 : 3200;
        const notice = document.createElement("div");
        notice.className = `naadan-notice ${isError ? "notice-error" : ""}`;
        notice.style.setProperty("--duration", `${duration}ms`);
        notice.setAttribute("role", isError ? "alert" : "status");

        const iconWrap = document.createElement("div");
        iconWrap.className = "naadan-notice-icon";
        iconWrap.innerHTML = isError
            ? '<i class="bi bi-exclamation-circle-fill"></i>'
            : '<i class="bi bi-check2-circle"></i>';

        const body = document.createElement("div");
        body.className = "naadan-notice-body";

        const heading = document.createElement("span");
        heading.className = "naadan-notice-title";
        heading.textContent = title || (isError ? "Profile Notice" : "Naadan Box");

        const text = document.createElement("span");
        text.className = "naadan-notice-text";
        text.textContent = message;

        body.append(heading, text);

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "naadan-notice-close";
        closeBtn.setAttribute("aria-label", "Dismiss notification");
        closeBtn.innerHTML = '<i class="bi bi-x-lg"></i>';

        const progress = document.createElement("div");
        progress.className = "naadan-notice-progress";

        const dismiss = () => {
            notice.classList.remove("show");
            setTimeout(() => notice.remove(), 260);
        };

        closeBtn.addEventListener("click", dismiss);
        notice.append(iconWrap, body, closeBtn, progress);
        noticeStack.appendChild(notice);

        requestAnimationFrame(() => notice.classList.add("show"));
        setTimeout(dismiss, duration);
    };

    // =========================
    // ONE-CLICK REFERRAL COPY
    // =========================
    copyReferralButton?.addEventListener("click", async () => {
        const code = copyReferralButton.dataset.code;
        if (!code) return;

        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(code);
            } else {
                const temp = document.createElement("textarea");
                temp.value = code;
                temp.style.position = "fixed";
                temp.style.opacity = "0";
                document.body.appendChild(temp);
                temp.select();
                document.execCommand("copy");
                temp.remove();
            }

            copyReferralButton.textContent = "Copied";
            setChefMood("Code copied! Share away!", "is-happy");
            showNotice("Referral code copied to clipboard.", false, "Copied");
            setTimeout(() => {
                copyReferralButton.textContent = "Copy";
            }, 1800);
        } catch {
            copyReferralButton.textContent = "Failed";
            showNotice("Unable to copy referral code.", true, "Copy Failed");
            setTimeout(() => {
                copyReferralButton.textContent = "Copy";
            }, 1800);
        }
    });

    // =========================
    // CUSTOM GENDER PICKER SYNC
    // =========================
    const syncGenderUI = () => {
        if (!genderInput || !genderTrigger || !genderTriggerText) return;
        const val = genderInput.value || "";
        genderTriggerText.textContent = val || "Select Gender";
        genderTrigger.classList.toggle("has-value", Boolean(val));
        genderOptions.forEach((opt) => {
            opt.classList.toggle("selected", (opt.dataset.value || "") === val);
        });
    };

    const closeGenderMenu = () => {
        genderDropdown?.classList.remove("open");
        genderTrigger?.setAttribute("aria-expanded", "false");
    };

    genderTrigger?.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = genderDropdown.classList.toggle("open");
        genderTrigger.setAttribute("aria-expanded", String(isOpen));
    });

    genderOptions.forEach((opt) => {
        opt.addEventListener("click", () => {
            if (!genderInput) return;
            genderInput.value = opt.dataset.value || "";
            genderInput.dispatchEvent(new Event("change", { bubbles: true }));
            syncGenderUI();
            closeGenderMenu();
        });
    });

    document.addEventListener("click", (e) => {
        if (genderDropdown && !genderDropdown.contains(e.target)) closeGenderMenu();
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && genderDropdown?.classList.contains("open")) closeGenderMenu();
    });

    // =========================
    // SIDEBAR & TABS
    // =========================
    function setActiveTab(tabName) {
        sidebarItems.forEach((item) => {
            item.classList.toggle("active", item.dataset.tab === tabName);
        });
    }

    function showSection(tabName) {
        document.querySelectorAll(".profile-section").forEach((section) => {
            section.classList.toggle("d-none", section.dataset.section !== tabName);
        });
        setActiveTab(tabName);
        setChefMood(CHEF_TAB_MESSAGES[tabName] || CHEF_TAB_MESSAGES.account);
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    tabTriggers.forEach((trigger) => {
        trigger.addEventListener("click", (event) => {
            const tab = trigger.dataset.tab;
            if (!tab || !document.querySelector(`[data-section="${tab}"]`)) return;
            event.preventDefault();
            showSection(tab);
        });
    });

    // =========================
    // VALIDATION HELPERS
    // =========================
    function clearErrors() {
        if (nameError) nameError.textContent = "";
        if (phoneError) phoneError.textContent = "";
        if (genderError) genderError.textContent = "";
        if (dobError) dobError.textContent = "";
        nameInput?.classList.remove("is-invalid");
        phoneInput?.classList.remove("is-invalid");
        dobInput?.classList.remove("is-invalid");
    }

    function getTodayDate() {
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, "0");
        const day = String(today.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    }

    function validateDateOfBirth() {
        if (!dobInput || !dobError) return true;
        const dateOfBirth = dobInput.value;
        if (!dateOfBirth) {
            dobError.textContent = "";
            dobInput.classList.remove("is-invalid");
            return true;
        }
        if (dateOfBirth > getTodayDate()) {
            dobError.textContent = "Date of birth cannot be in the future.";
            dobInput.classList.add("is-invalid");
            return false;
        }
        dobError.textContent = "";
        dobInput.classList.remove("is-invalid");
        return true;
    }

    // =========================
    // EDIT / CANCEL / VIEW
    // =========================
    editButton?.addEventListener("click", () => {
        readView?.classList.add("d-none");
        editForm?.classList.remove("d-none");
        clearErrors();
        syncGenderUI();
        setChefMood("Updating your profile!");
    });

    cancelButton?.addEventListener("click", () => {
        editForm?.classList.add("d-none");
        readView?.classList.remove("d-none");
        clearErrors();
        closeGenderMenu();
        setChefMood(CHEF_TAB_MESSAGES.account);
    });

    viewDetailsButton?.addEventListener("click", () => {
        editForm?.classList.add("d-none");
        readView?.classList.remove("d-none");
        clearErrors();
        closeGenderMenu();
        setChefMood(CHEF_TAB_MESSAGES.account);
    });

    // =========================
    // PROFILE UPDATE
    // =========================
    const defaultSaveHTML = saveButton ? saveButton.innerHTML : '<i class="bi bi-check2"></i> Save Changes';
    let isSaving = false;

    editForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (isSaving) return;

        clearErrors();

        const name = nameInput?.value.trim() || "";
        const phone = phoneInput?.value.trim() || "";
        const gender = genderInput?.value || "";
        const dateOfBirth = dobInput?.value || "";

        if (!name) {
            if (nameError) nameError.textContent = "Name is required.";
            nameInput?.classList.add("is-invalid");
            nameInput?.focus();
            setChefMood("Check your name field!", "is-oops");
            return;
        }

        if (name.length < 3 || name.length > 50) {
            if (nameError) nameError.textContent = "Name must be between 3 and 50 characters.";
            nameInput?.classList.add("is-invalid");
            nameInput?.focus();
            setChefMood("Name needs 3–50 letters!", "is-oops");
            return;
        }

        if (phone && !/^\d{10}$/.test(phone)) {
            if (phoneError) phoneError.textContent = "Phone number must contain exactly 10 digits.";
            phoneInput?.classList.add("is-invalid");
            phoneInput?.focus();
            setChefMood("Phone needs 10 digits!", "is-oops");
            return;
        }

        if (gender && !["Male", "Female", "Other"].includes(gender)) {
            if (genderError) genderError.textContent = "Invalid gender.";
            setChefMood("Pick a valid gender!", "is-oops");
            return;
        }

        if (!validateDateOfBirth()) {
            dobInput?.focus();
            setChefMood("Check your birth date!", "is-oops");
            return;
        }

        isSaving = true;
        if (saveButton) {
            saveButton.disabled = true;
            saveButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Saving...';
        }

        try {
            const response = await fetch("/profile/update", {
                method: "POST",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({ name, phone, gender, dateOfBirth })
            });

            const data = await response.json();

            if (response.status === 403 && data.code === "USER_BLOCKED") {
                const accountBlockedModal = document.getElementById("accountBlockedModal");
                if (accountBlockedModal) {
                    accountBlockedModal.classList.add("show");
                    accountBlockedModal.setAttribute("aria-hidden", "false");
                    document.body.style.overflow = "hidden";
                }
                return;
            }

            if (!response.ok || !data.success) {
                if (data.field === "name") {
                    if (nameError) nameError.textContent = data.message;
                    nameInput?.classList.add("is-invalid");
                    nameInput?.focus();
                } else if (data.field === "phone") {
                    if (phoneError) phoneError.textContent = data.message;
                    phoneInput?.classList.add("is-invalid");
                    phoneInput?.focus();
                } else if (data.field === "gender") {
                    if (genderError) genderError.textContent = data.message;
                } else if (data.field === "dateOfBirth") {
                    if (dobError) dobError.textContent = data.message;
                    dobInput?.classList.add("is-invalid");
                    dobInput?.focus();
                }
                setChefMood("Couldn't save that yet!", "is-oops");
                showNotice(data.message || "Unable to update profile.", true, "Update Failed");
                return;
            }

            const user = data.user || {};

            const fullNameDisplay = document.getElementById("valFullName");
            if (fullNameDisplay) fullNameDisplay.textContent = user.name || "Not provided";

            const phoneDisplay = document.getElementById("valPhone");
            if (phoneDisplay) phoneDisplay.textContent = user.phone || "Not provided";

            const genderDisplay = document.getElementById("valGender");
            if (genderDisplay) genderDisplay.textContent = user.gender || "Not provided";

            const dobDisplay = document.getElementById("valDob");
            if (dobDisplay) {
                dobDisplay.textContent = user.dateOfBirth
                    ? new Date(user.dateOfBirth).toLocaleDateString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        day: "numeric",
                        month: "long",
                        year: "numeric"
                    })
                    : "Not provided";
            }

            const displayName = document.getElementById("userDisplayName");
            if (displayName && user.name) displayName.textContent = user.name;

            clearErrors();
            closeGenderMenu();
            editForm?.classList.add("d-none");
            readView?.classList.remove("d-none");

            setChefMood("Saved! Chef's kiss!", "is-happy");
            showNotice("Your profile details have been saved.", false, "Profile Updated");
        } catch {
            setChefMood("Connection hiccup!", "is-oops");
            showNotice("Something went wrong while updating your profile.", true, "Update Failed");
        } finally {
            isSaving = false;
            if (saveButton) {
                saveButton.disabled = false;
                saveButton.innerHTML = defaultSaveHTML;
            }
        }
    });

    // Live Field Validation
    nameInput?.addEventListener("input", () => {
        const name = nameInput.value.trim();
        if (!name) {
            if (nameError) nameError.textContent = "Name is required.";
            nameInput.classList.add("is-invalid");
            return;
        }
        if (!/^[A-Za-z ]+$/.test(name)) {
            if (nameError) nameError.textContent = "Name must contain only letters and spaces.";
            nameInput.classList.add("is-invalid");
            return;
        }
        if (name.length < 3 || name.length > 50) {
            if (nameError) nameError.textContent = "Name must be between 3 and 50 characters.";
            nameInput.classList.add("is-invalid");
            return;
        }
        if (nameError) nameError.textContent = "";
        nameInput.classList.remove("is-invalid");
    });

    phoneInput?.addEventListener("input", () => {
        const phone = phoneInput.value.trim();
        if (!phone) {
            if (phoneError) phoneError.textContent = "";
            phoneInput.classList.remove("is-invalid");
            return;
        }
        if (!/^\d+$/.test(phone)) {
            if (phoneError) phoneError.textContent = "Phone number must contain only digits.";
            phoneInput.classList.add("is-invalid");
            return;
        }
        if (phone.length !== 10) {
            if (phoneError) phoneError.textContent = "Phone number must contain exactly 10 digits.";
            phoneInput.classList.add("is-invalid");
            return;
        }
        if (phoneError) phoneError.textContent = "";
        phoneInput.classList.remove("is-invalid");
    });

    genderInput?.addEventListener("change", () => {
        if (genderError) genderError.textContent = "";
        syncGenderUI();
    });

    dobInput?.addEventListener("change", validateDateOfBirth);
    dobInput?.addEventListener("input", validateDateOfBirth);

    // Initial Tab
    const activeSidebarItem = document.querySelector(".sidebar-item.active[data-tab]");
    const initialTab = activeSidebarItem?.dataset.tab || "account";
    syncGenderUI();
    showSection(initialTab);
});