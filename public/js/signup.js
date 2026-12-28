// # ELEMENTS
const signupForm = document.getElementById("signupForm");
const signupButton = document.getElementById("signupButton");
const noticeStack = document.getElementById("noticeStack");

const nameInput = document.getElementById("name");
const nameError = document.getElementById("nameError");

const emailInput = document.getElementById("email");
const emailError = document.getElementById("emailError");

const passwordInput = document.getElementById("password");
const passwordError = document.getElementById("passwordError");
const passwordToggle = document.getElementById("passwordToggle");
const passwordIcon = passwordToggle.querySelector("i");

const confirmPasswordInput = document.getElementById("confirmPassword");
const confirmPasswordError = document.getElementById("confirmPasswordError");
const confirmPasswordToggle = document.getElementById("confirmPasswordToggle");
const confirmPasswordIcon = confirmPasswordToggle.querySelector("i");

const passwordMatchMessage = document.getElementById("passwordMatchMessage");
const passwordMatchSuccess = document.getElementById("passwordMatchSuccess");

const referralCodeInput = document.getElementById("referralCode");
const referralCodeError = document.getElementById("referralCodeError");

const passwordRequirements = document.getElementById("passwordRequirements");
const strengthText = document.getElementById("strengthText");
const passwordStrengthBar = document.getElementById("passwordStrengthBar");

const rules = {
    length: document.getElementById("rule-length"),
    uppercase: document.getElementById("rule-uppercase"),
    lowercase: document.getElementById("rule-lowercase"),
    number: document.getElementById("rule-number"),
    special: document.getElementById("rule-special")
};

// Interactive Chef Elements
const chefStage = document.getElementById("naadanChef");
const chefBubble = document.getElementById("chefSpeechBubble");

let strengthHideTimer = null;
let peekIdleTimer = null;
let sweatTimer = null;
let peekLineIndex = 0;
let isSubmitting = false;

const CHEF_STATES = [
    "state-idle",
    "state-focus-info",
    "state-password-pause",
    "state-password-peek",
    "state-password-reveal",
    "state-strong",
    "state-mismatch",
    "state-match",
    "state-submit"
];

const PEEK_LINES = [
    "Wait… sneaking a peek!",
    "Ooh, looks spicy!",
    "Just one tiny glance…",
    "Secret curry formula?"
];

// # VALIDATION PATTERNS
const namePattern = /^[A-Za-z]{2,}(?: [A-Za-z]{2,})*$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

// # TOP-CENTER EMERALD-GLASS NOTICE
function showNotice(message, isError = false, title = "") {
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
    heading.textContent = title || (isError ? "Please Check" : "Naadan Box");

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
}

// # CHEF ANIMATION CONTROLLER
function setChefState(stateClass, message, showSweat = false) {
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
}

function handlePasswordTypingReaction() {
    clearTimeout(peekIdleTimer);

    if (passwordInput.type === "text") {
        setChefState("state-password-reveal", "Aha! Now I can read it.");
        return;
    }

    const peekLine = PEEK_LINES[peekLineIndex % PEEK_LINES.length];
    if (passwordInput.value.length % 4 === 1) {
        peekLineIndex++;
    }
    setChefState("state-password-peek", peekLine);

    // As soon as typing pauses for 950ms, chef acts innocent and stops looking!
    peekIdleTimer = setTimeout(() => {
        if (document.activeElement === passwordInput && passwordInput.type === "password") {
            setChefState("state-password-pause", "Who, me? Not looking!", true);
        }
    }, 950);
}

function handlePasswordFocusOrReveal() {
    clearTimeout(peekIdleTimer);
    if (passwordInput.type === "text") {
        setChefState("state-password-reveal", "Ooh, clear view now!");
    } else {
        setChefState("state-password-pause", "I'm not looking… promise!");
    }
}

// # ERROR HELPERS
function showError(input, errorElement, message) {
    input.classList.add("is-invalid");
    errorElement.textContent = message;
    errorElement.classList.add("d-block");
}

function clearError(input, errorElement) {
    input.classList.remove("is-invalid");
    errorElement.textContent = "";
    errorElement.classList.remove("d-block");
}

// # FIELD VALIDATIONS
function validateName() {
    const name = nameInput.value.trim();

    if (!name) {
        showError(nameInput, nameError, "Full Name is required.");
        return false;
    }
    if (name.length < 3) {
        showError(nameInput, nameError, "Name must be at least 3 characters.");
        return false;
    }
    if (name.length > 50) {
        showError(nameInput, nameError, "Name cannot exceed 50 characters.");
        return false;
    }
    if (!namePattern.test(name)) {
        showError(nameInput, nameError, "Please enter a valid name.");
        return false;
    }

    clearError(nameInput, nameError);
    return true;
}

function validateEmail() {
    const email = emailInput.value.trim();

    if (!email) {
        showError(emailInput, emailError, "Email is required.");
        return false;
    }
    if (email.length > 254) {
        showError(emailInput, emailError, "Email address is too long.");
        return false;
    }
    if (!emailPattern.test(email)) {
        showError(emailInput, emailError, "Please enter a valid email address.");
        return false;
    }

    clearError(emailInput, emailError);
    return true;
}

function validatePassword() {
    const password = passwordInput.value;

    if (!password) {
        showError(passwordInput, passwordError, "Password is required.");
        return false;
    }
    if (!passwordPattern.test(password)) {
        showError(
            passwordInput,
            passwordError,
            "Use 8+ chars with uppercase, lowercase, number, and special character."
        );
        return false;
    }

    clearError(passwordInput, passwordError);
    return true;
}

function validateConfirmPassword(showEmptyError = true) {
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    confirmPasswordInput.classList.remove("is-invalid");
    confirmPasswordError.textContent = "";
    confirmPasswordError.classList.remove("d-block");

    if (!confirmPassword) {
        passwordMatchSuccess.classList.add("d-none");
        if (showEmptyError) {
            passwordMatchMessage.innerHTML = '<i class="bi bi-x-circle-fill"></i> Please confirm your password.';
            passwordMatchMessage.classList.remove("d-none");
        } else {
            passwordMatchMessage.classList.add("d-none");
        }
        return false;
    }

    if (password !== confirmPassword) {
        passwordMatchMessage.innerHTML = '<i class="bi bi-x-circle-fill"></i> Passwords do not match.';
        passwordMatchMessage.classList.remove("d-none");
        passwordMatchSuccess.classList.add("d-none");
        confirmPasswordInput.classList.add("is-invalid");
        return false;
    }

    passwordMatchMessage.classList.add("d-none");
    passwordMatchSuccess.classList.remove("d-none");
    return true;
}

function validateReferralCode() {
    clearError(referralCodeInput, referralCodeError);
    return true;
}

function checkPasswordMatch() {
    if (!confirmPasswordInput.value) {
        passwordMatchMessage.classList.add("d-none");
        passwordMatchSuccess.classList.add("d-none");
        confirmPasswordInput.classList.remove("is-invalid");
        return;
    }
    validateConfirmPassword(false);
}

// # PASSWORD STRENGTH METER (Brand-Matched Palette)
function setRuleStatus(element, passed) {
    if (!element) return;
    const icon = element.querySelector("i");
    element.classList.toggle("passed", passed);
    if (icon) {
        icon.classList.toggle("bi-check-circle-fill", passed);
        icon.classList.toggle("bi-x-circle", !passed);
    }
}

function updatePasswordStrength() {
    const password = passwordInput.value;

    const checks = {
        length: password.length >= 8,
        uppercase: /[A-Z]/.test(password),
        lowercase: /[a-z]/.test(password),
        number: /[0-9]/.test(password),
        special: /[@$!%*?&]/.test(password)
    };

    const score = Object.values(checks).filter(Boolean).length;

    clearTimeout(strengthHideTimer);

    if (!password) {
        passwordRequirements.classList.add("d-none");
        passwordStrengthBar.style.width = "0%";
        passwordStrengthBar.className = "strength-fill";
        strengthText.textContent = "";
        strengthText.className = "strength-badge";
        return 0;
    }

    passwordRequirements.classList.remove("d-none");

    Object.entries(checks).forEach(([key, passed]) => setRuleStatus(rules[key], passed));

    const pct = (score / 5) * 100;
    passwordStrengthBar.style.width = `${pct}%`;
    passwordStrengthBar.setAttribute("aria-valuenow", String(pct));

    strengthText.className = "strength-badge";
    passwordStrengthBar.className = "strength-fill";

    if (score <= 2) {
        strengthText.textContent = "Weak";
        strengthText.classList.add("weak");
        passwordStrengthBar.classList.add("weak");
    } else if (score <= 4) {
        strengthText.textContent = "Medium";
        strengthText.classList.add("medium");
        passwordStrengthBar.classList.add("medium");
    } else {
        strengthText.textContent = "Strong";
        strengthText.classList.add("strong");
        passwordStrengthBar.classList.add("strong");

        strengthHideTimer = setTimeout(() => {
            passwordRequirements.classList.add("d-none");
        }, 2800);
    }

    return score;
}

// # PASSWORD TOGGLES
passwordToggle.addEventListener("click", () => {
    const revealing = passwordInput.type === "password";
    passwordInput.type = revealing ? "text" : "password";
    passwordIcon.classList.toggle("bi-eye", !revealing);
    passwordIcon.classList.toggle("bi-eye-slash", revealing);
    passwordToggle.setAttribute("aria-pressed", String(revealing));
    passwordToggle.setAttribute("aria-label", revealing ? "Hide password" : "Show password");

    clearTimeout(peekIdleTimer);
    if (revealing) {
        setChefState("state-password-reveal", "Aha! Now I can read it.");
    } else {
        setChefState("state-password-pause", "Back to not looking!", true);
    }
});

confirmPasswordToggle.addEventListener("click", () => {
    const revealing = confirmPasswordInput.type === "password";
    confirmPasswordInput.type = revealing ? "text" : "password";
    confirmPasswordIcon.classList.toggle("bi-eye", !revealing);
    confirmPasswordIcon.classList.toggle("bi-eye-slash", revealing);
    confirmPasswordToggle.setAttribute("aria-pressed", String(revealing));
    confirmPasswordToggle.setAttribute("aria-label", revealing ? "Hide confirm password" : "Show confirm password");

    if (revealing) {
        setChefState("state-password-reveal", "Checking the second bowl!");
    } else if (confirmPasswordInput.value) {
        const matches = confirmPasswordInput.value === passwordInput.value;
        setChefState(matches ? "state-match" : "state-mismatch", matches ? "Matched to perfection!" : "Hmm, doesn't match yet.");
    }
});

// # LIVE FIELD & CHEF EVENTS
nameInput.addEventListener("focus", () => setChefState("state-focus-info", "Nice to meet you, chef!"));
nameInput.addEventListener("input", () => {
    validateName();
    setChefState("state-focus-info", nameInput.value.trim().length >= 3 ? "Great name!" : "Nice to meet you, chef!");
});
nameInput.addEventListener("blur", () => {
    if (!document.activeElement?.closest("input")) setChefState("state-idle", "Namaskaram! Ready to cook?");
});

emailInput.addEventListener("focus", () => setChefState("state-focus-info", "For tasty order updates."));
emailInput.addEventListener("input", validateEmail);
emailInput.addEventListener("blur", () => {
    if (!document.activeElement?.closest("input")) setChefState("state-idle", "Namaskaram! Ready to cook?");
});

passwordInput.addEventListener("focus", handlePasswordFocusOrReveal);
passwordInput.addEventListener("input", () => {
    updatePasswordStrength();
    validatePassword();
    checkPasswordMatch();
    handlePasswordTypingReaction();
});
passwordInput.addEventListener("blur", (event) => {
    clearTimeout(peekIdleTimer);
    if (event.relatedTarget === passwordToggle) return;
    if (passwordPattern.test(passwordInput.value)) {
        setChefState("state-strong", "Chef's kiss! Solid password.");
    } else if (passwordInput.value) {
        setChefState("state-password-pause", "Needs a touch more masala.");
    } else {
        setChefState("state-idle", "Namaskaram! Ready to cook?");
    }
});

confirmPasswordInput.addEventListener("focus", () => {
    if (confirmPasswordInput.value) {
        const matches = confirmPasswordInput.value === passwordInput.value;
        setChefState(matches ? "state-match" : "state-mismatch", matches ? "Matched to perfection!" : "Wait… check that again.");
    } else {
        setChefState("state-password-pause", "Taste-testing both fields…");
    }
});
confirmPasswordInput.addEventListener("input", () => {
    if (!confirmPasswordInput.value) {
        checkPasswordMatch();
        setChefState("state-password-pause", "I'm not looking… promise!");
        return;
    }
    const matches = validateConfirmPassword(true);
    setChefState(
        matches ? "state-match" : "state-mismatch",
        matches ? "Matched to perfection!" : "Oops, those don't match!"
    );
});
confirmPasswordInput.addEventListener("blur", (event) => {
    if (event.relatedTarget === confirmPasswordToggle) return;
    if (!document.activeElement?.closest("input")) {
        setChefState("state-idle", "Namaskaram! Ready to cook?");
    }
});

referralCodeInput.addEventListener("focus", () => setChefState("state-focus-info", "Ooh, a secret reward code!"));
referralCodeInput.addEventListener("input", validateReferralCode);
referralCodeInput.addEventListener("blur", () => {
    if (!document.activeElement?.closest("input")) setChefState("state-idle", "Namaskaram! Ready to cook?");
});

// # SUBMIT
signupForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (isSubmitting) return;

    const nameValid = validateName();
    const emailValid = validateEmail();
    const passwordValid = validatePassword();
    const confirmPasswordValid = validateConfirmPassword(true);
    const referralValid = validateReferralCode();

    if (!nameValid || !emailValid || !passwordValid || !confirmPasswordValid || !referralValid) {
        setChefState("state-mismatch", "Check the highlighted fields!");
        showNotice("Please fix the highlighted fields to create your account.", true, "Check Your Details");
        signupForm.querySelector(".is-invalid")?.focus();
        return;
    }

    isSubmitting = true;
    signupButton.disabled = true;
    signupButton.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Creating Account...';
    setChefState("state-submit", "Prepping your Naadan Box…");

    signupForm.submit();
});

// # SURFACE SERVER-SIDE ERROR VIA UI NOTICE
document.addEventListener("DOMContentLoaded", () => {
    const serverMessage = document.getElementById("serverSignupError")?.dataset.message?.trim();
    if (serverMessage) {
        showNotice(serverMessage, true, "Signup Notice");
        setChefState("state-mismatch", "Let's fix that detail!");
    }
});