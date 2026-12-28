document.addEventListener("DOMContentLoaded", () => {
    // =========================================
    // ELEMENTS
    // =========================================
    const loginForm = document.getElementById("loginForm");
    const loginButton = document.getElementById("loginButton");
    const noticeStack = document.getElementById("noticeStack");
    const serverErrorEl = document.getElementById("serverLoginError");

    const emailInput = document.getElementById("email");
    const emailError = document.getElementById("emailError");

    const passwordInput = document.getElementById("password");
    const passwordError = document.getElementById("passwordError");
    const togglePasswordBtn = document.getElementById("togglePasswordBtn");
    const passwordIcon = togglePasswordBtn?.querySelector("i");

    // Interactive Chef Elements
    const chefStage = document.getElementById("naadanChef");
    const chefBubble = document.getElementById("chefSpeechBubble");

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    const CHEF_STATES = [
        "state-idle",
        "state-focus-info",
        "state-password-pause",
        "state-password-peek",
        "state-password-reveal",
        "state-error",
        "state-submit"
    ];

    const PEEK_LINES = [
        "Wait… sneaking a peek!",
        "Ooh, familiar recipe?",
        "Just one tiny glance…",
        "Secret kitchen key?"
    ];

    let peekIdleTimer = null;
    let sweatTimer = null;
    let peekLineIndex = 0;
    let isSubmitting = false;

    const defaultSubmitHTML = loginButton
        ? loginButton.innerHTML
        : 'Login <i class="bi bi-arrow-right"></i>';

    // =========================================
    // TOP-CENTER EMERALD-GLASS NOTICE
    // =========================================
    const showNotice = (message, isError = false, title = "") => {
        if (!noticeStack || !message) return;

        const duration = isError ? 4500 : 3200;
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
        heading.textContent = title || (isError ? "Login Notice" : "Naadan Box");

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
            setTimeout(() => notice.remove(), 280);
        };

        closeBtn.addEventListener("click", dismiss);
        notice.append(iconWrap, body, closeBtn, progress);
        noticeStack.appendChild(notice);

        requestAnimationFrame(() => notice.classList.add("show"));
        setTimeout(dismiss, duration);
    };

    // =========================================
    // CHEF ANIMATION CONTROLLER (Matches Signup)
    // =========================================
    const setChefState = (stateClass, message, showSweat = false) => {
        if (!chefStage) return;

        chefStage.classList.remove(...CHEF_STATES);
        chefStage.classList.add(stateClass);

        if (chefBubble && message) {
            chefBubble.textContent = message;
        }

        clearTimeout(sweatTimer);
        if (showSweat) {
            chefStage.classList.remove("show-sweat");
            void chefStage.offsetWidth;
            chefStage.classList.add("show-sweat");
            sweatTimer = setTimeout(() => chefStage.classList.remove("show-sweat"), 1300);
        } else {
            chefStage.classList.remove("show-sweat");
        }
    };

    const handlePasswordTypingReaction = () => {
        clearTimeout(peekIdleTimer);

        if (!passwordInput) return;

        if (passwordInput.type === "text") {
            setChefState("state-password-reveal", "Aha! Now I can read it.");
            return;
        }

        // If the user clears the password box, immediately look away instead of peeking
        if (!passwordInput.value) {
            setChefState("state-password-pause", "I'm not looking… promise!");
            return;
        }

        const line = PEEK_LINES[peekLineIndex % PEEK_LINES.length];
        if (passwordInput.value.length % 4 === 1) {
            peekLineIndex++;
        }
        setChefState("state-password-peek", line);

        // Once typing pauses for 950ms, turn away, shield face, whistle & sweat
        peekIdleTimer = setTimeout(() => {
            if (document.activeElement === passwordInput && passwordInput.type === "password") {
                setChefState("state-password-pause", "Who, me? Not looking!", true);
            }
        }, 950);
    };

    const handlePasswordFocusOrReveal = () => {
        clearTimeout(peekIdleTimer);
        if (passwordInput?.type === "text") {
            setChefState("state-password-reveal", "Ooh, clear view now!");
        } else {
            setChefState("state-password-pause", "I'm not looking… promise!");
        }
    };

    // =========================================
    // INLINE VALIDATION HELPERS
    // =========================================
    const showFieldError = (input, errorEl, message) => {
        input?.classList.add("is-invalid");
        if (errorEl) {
            errorEl.textContent = message;
            errorEl.classList.add("d-block");
        }
    };

    const clearFieldError = (input, errorEl) => {
        input?.classList.remove("is-invalid");
        if (errorEl) {
            errorEl.textContent = "";
            errorEl.classList.remove("d-block");
        }
    };

    const validateEmail = () => {
        const value = emailInput?.value.trim() || "";
        if (!value) {
            showFieldError(emailInput, emailError, "Email address is required.");
            return false;
        }
        if (!emailPattern.test(value)) {
            showFieldError(emailInput, emailError, "Please enter a valid email address.");
            return false;
        }
        clearFieldError(emailInput, emailError);
        return true;
    };

    const validatePassword = () => {
        const value = passwordInput?.value || "";
        if (!value || !value.trim()) {
            showFieldError(passwordInput, passwordError, "Password is required.");
            return false;
        }
        clearFieldError(passwordInput, passwordError);
        return true;
    };

    // =========================================
    // PASSWORD VISIBILITY TOGGLE
    // =========================================
    togglePasswordBtn?.addEventListener("click", () => {
        if (!passwordInput) return;

        const revealing = passwordInput.type === "password";
        passwordInput.type = revealing ? "text" : "password";
        passwordIcon?.classList.toggle("bi-eye", !revealing);
        passwordIcon?.classList.toggle("bi-eye-slash", revealing);
        togglePasswordBtn.setAttribute("aria-pressed", String(revealing));
        togglePasswordBtn.setAttribute("aria-label", revealing ? "Hide password" : "Show password");

        clearTimeout(peekIdleTimer);
        if (revealing) {
            setChefState("state-password-reveal", "Aha! Now I can read it.");
        } else {
            setChefState("state-password-pause", "Back to not looking!", true);
        }
    });

    // =========================================
    // LIVE FIELD & CHEF EVENTS
    // =========================================
    emailInput?.addEventListener("focus", () => {
        setChefState("state-focus-info", "Let's open your kitchen!");
    });
    emailInput?.addEventListener("input", () => {
        if (emailInput.classList.contains("is-invalid")) {
            validateEmail();
        }
        setChefState("state-focus-info", "Let's open your kitchen!");
    });
    emailInput?.addEventListener("blur", (event) => {
        if (emailInput.value.trim()) validateEmail();
        const next = event.relatedTarget;
        if (next === passwordInput || next === togglePasswordBtn) return;
        setChefState("state-idle", "Welcome back, chef!");
    });

    passwordInput?.addEventListener("focus", handlePasswordFocusOrReveal);
    passwordInput?.addEventListener("input", () => {
        if (passwordInput.classList.contains("is-invalid")) {
            validatePassword();
        }
        handlePasswordTypingReaction();
    });
    passwordInput?.addEventListener("blur", (event) => {
        clearTimeout(peekIdleTimer);
        const next = event.relatedTarget;
        if (next === togglePasswordBtn || next === emailInput) return;

        // Match signup behavior: stay innocently turned away while a hidden password is present
        if (passwordInput.type === "text" && passwordInput.value) {
            setChefState("state-password-reveal", "Ooh, clear view now!");
        } else if (passwordInput.value) {
            setChefState("state-password-pause", "Not peeking… promise!");
        } else {
            setChefState("state-idle", "Welcome back, chef!");
        }
    });

    // =========================================
    // FORM SUBMISSION (NO NATIVE TOOLTIPS)
    // =========================================
    loginForm?.addEventListener("submit", (event) => {
        if (isSubmitting) {
            event.preventDefault();
            return;
        }

        const emailValid = validateEmail();
        const passwordValid = validatePassword();

        if (!emailValid || !passwordValid) {
            event.preventDefault();
            setChefState("state-error", "Check the highlighted fields!");
            showNotice("Please enter a valid email and password.", true, "Check Your Details");
            loginForm.querySelector(".is-invalid")?.focus();
            return;
        }

        isSubmitting = true;
        if (loginButton) {
            loginButton.disabled = true;
            loginButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Signing In...';
        }
        setChefState("state-submit", "Opening your Naadan Box…");
    });

    // Reset submit button if restored from browser back-forward cache
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
            isSubmitting = false;
            if (loginButton) {
                loginButton.disabled = false;
                loginButton.innerHTML = defaultSubmitHTML;
            }
            setChefState("state-idle", "Welcome back, chef!");
        }
    });

    // =========================================
    // SURFACE SERVER-SIDE ERROR VIA UI NOTICE
    // =========================================
    const serverError = serverErrorEl?.dataset.message?.trim() || "";
    if (serverError) {
        showNotice(serverError, true, "Login Failed");
        setChefState("state-error", "Let's double-check that!");
    }
});