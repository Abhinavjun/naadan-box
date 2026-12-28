document.addEventListener("DOMContentLoaded", () => {
    // =========================================
    // ELEMENTS
    // =========================================
    const inputs = [
        document.getElementById("otp1"),
        document.getElementById("otp2"),
        document.getElementById("otp3"),
        document.getElementById("otp4"),
        document.getElementById("otp5"),
        document.getElementById("otp6")
    ];

    const fullOtpInput = document.getElementById("fullOtpInput");
    const otpForm = document.getElementById("otpForm");
    const submitBtn = document.getElementById("submitBtn");
    const otpInlineError = document.getElementById("otpInlineError");
    const resendBtn = document.getElementById("resendBtn");
    const timerDisplay = document.getElementById("timerDisplay");
    const timerValue = document.getElementById("timerValue");
    const noticeStack = document.getElementById("noticeStack");
    const serverMessages = document.getElementById("serverOtpMessages");

    // Compact Chef Mascot Elements
    const chefStage = document.getElementById("chefOtpStage");
    const chefBubble = document.getElementById("chefOtpBubble");

    if (
        inputs.some((input) => !input) ||
        !fullOtpInput ||
        !otpForm ||
        !submitBtn ||
        !resendBtn ||
        !timerDisplay ||
        !timerValue
    ) {
        return;
    }

    let timerInterval = null;
    let isSubmitting = false;
    let isResending = false;

    const CHEF_STATES = ["state-idle", "state-tracking", "state-complete", "state-sent", "state-error"];
    const PUPIL_OFFSETS = [-4.2, -2.5, -0.8, 0.8, 2.5, 4.2];
    const HEAD_TILTS = ["-5deg", "-3deg", "-1deg", "1deg", "3deg", "5deg"];

    // =========================================
    // TOP-CENTER EMERALD-GLASS NOTICE
    // =========================================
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
        heading.textContent = title || (isError ? "Verification Notice" : "Naadan Box");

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
    // CHEF STATE & PUPIL TRACKING
    // =========================================
    const setChefState = (stateClass, message = "", focusIndex = null) => {
        if (!chefStage) return;

        chefStage.classList.remove(...CHEF_STATES);
        chefStage.classList.add(stateClass);

        if (message && chefBubble) {
            chefBubble.textContent = message;
        }

        if (focusIndex !== null && focusIndex >= 0 && focusIndex < PUPIL_OFFSETS.length) {
            chefStage.style.setProperty("--pupil-x", `${PUPIL_OFFSETS[focusIndex]}px`);
            chefStage.style.setProperty("--pupil-y", "2.6px");
            chefStage.style.setProperty("--head-tilt", HEAD_TILTS[focusIndex]);
        } else {
            chefStage.style.setProperty("--pupil-x", "0px");
            chefStage.style.setProperty("--pupil-y", stateClass === "state-complete" ? "0px" : "1.5px");
            chefStage.style.setProperty("--head-tilt", "0deg");
        }
    };

    // =========================================
    // OTP HELPERS
    // =========================================
    const clearInlineError = () => {
        if (otpInlineError) otpInlineError.textContent = "";
        inputs.forEach((box) => box.classList.remove("is-error"));
    };

    const showInlineError = (message, markEmptyOnly = false) => {
        if (otpInlineError) otpInlineError.textContent = message;
        inputs.forEach((box) => {
            const shouldFlag = !markEmptyOnly || !box.value;
            box.classList.remove("is-error");
            if (shouldFlag) {
                void box.offsetWidth;
                box.classList.add("is-error");
            }
        });
    };

    const updateFullOtp = (activeIndex = null) => {
        const otp = inputs.map((input) => input.value).join("");
        fullOtpInput.value = otp;

        inputs.forEach((box) => {
            box.classList.toggle("is-filled", Boolean(box.value));
        });

        if (/^\d{6}$/.test(otp)) {
            setChefState("state-complete", "All 6 digits in! Hit Verify.");
        } else if (activeIndex !== null) {
            const remaining = 6 - otp.length;
            setChefState(
                "state-tracking",
                remaining === 1 ? "Just 1 more digit!" : `Watching closely… ${remaining} left.`,
                activeIndex
            );
        }
    };

    const distributeDigits = (digits, startIndex = 0) => {
        const cleanDigits = String(digits || "").replace(/\D/g, "").slice(0, 6);
        if (!cleanDigits) return;

        // If a full 6-digit code is pasted or autofilled, populate from box 1
        const offset = cleanDigits.length === 6 ? 0 : startIndex;
        if (offset === 0) {
            inputs.forEach((box) => { box.value = ""; });
        }

        cleanDigits.split("").forEach((digit, idx) => {
            const target = offset + idx;
            if (inputs[target]) {
                inputs[target].value = digit;
            }
        });

        clearInlineError();

        const nextFocusIndex = Math.min(offset + cleanDigits.length, inputs.length - 1);
        updateFullOtp(nextFocusIndex);
        inputs[nextFocusIndex]?.focus();
    };

    // =========================================
    // OTP INPUT HANDLING
    // =========================================
    inputs.forEach((input, index) => {
        input.addEventListener("focus", () => {
            input.select();
            const otp = inputs.map((box) => box.value).join("");
            if (/^\d{6}$/.test(otp)) {
                setChefState("state-complete", "All 6 digits in! Hit Verify.");
            } else if (!otpInlineError?.textContent.trim()) {
                setChefState("state-tracking", "Enter the 6-digit code below!", index);
            }
        });

        input.addEventListener("input", (event) => {
            const digits = event.target.value.replace(/\D/g, "");
            clearInlineError();

            // Support SMS/email autofill or multi-character drop into a box
            if (digits.length > 1) {
                distributeDigits(digits, index);
                return;
            }

            event.target.value = digits.slice(0, 1);

            if (event.target.value && index < inputs.length - 1) {
                inputs[index + 1].focus();
                updateFullOtp(index + 1);
            } else {
                updateFullOtp(index);
            }
        });

        input.addEventListener("keydown", (event) => {
            if (event.key === "Backspace") {
                clearInlineError();
                if (input.value === "" && index > 0) {
                    event.preventDefault();
                    inputs[index - 1].value = "";
                    inputs[index - 1].focus();
                    updateFullOtp(index - 1);
                } else {
                    input.value = "";
                    updateFullOtp(index);
                }
            } else if (event.key === "ArrowLeft" && index > 0) {
                event.preventDefault();
                inputs[index - 1].focus();
            } else if (event.key === "ArrowRight" && index < inputs.length - 1) {
                event.preventDefault();
                inputs[index + 1].focus();
            }
        });

        input.addEventListener("paste", (event) => {
            event.preventDefault();
            const pasted = (event.clipboardData || window.clipboardData)
                .getData("text")
                .replace(/\D/g, "")
                .slice(0, 6);

            if (!pasted) {
                showNotice("Paste a numeric verification code.", true, "Invalid Paste");
                return;
            }

            distributeDigits(pasted, index);
        });
    });

    // =========================================
    // COUNTDOWN TIMER
    // =========================================
    const renderTimer = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        timerValue.textContent = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    };

    const startTimer = (seconds) => {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }

        let timeLeft = Number(seconds);

        if (!Number.isFinite(timeLeft) || timeLeft <= 0) {
            timerValue.textContent = "";
            timerDisplay.classList.add("d-none");
            resendBtn.disabled = false;
            return;
        }

        timeLeft = Math.floor(timeLeft);
        resendBtn.disabled = true;
        timerDisplay.classList.remove("d-none");
        renderTimer(timeLeft);

        timerInterval = setInterval(() => {
            timeLeft--;
            if (timeLeft <= 0) {
                clearInterval(timerInterval);
                timerInterval = null;
                timerValue.textContent = "";
                timerDisplay.classList.add("d-none");
                resendBtn.disabled = false;
                return;
            }
            renderTimer(timeLeft);
        }, 1000);
    };

    // Start initial cooldown timer from server attribute
    const initialRemaining = parseInt(timerDisplay.dataset.remaining || "0", 10);
    startTimer(Number.isFinite(initialRemaining) ? initialRemaining : 0);

    // =========================================
    // RESEND OTP (ZERO BROWSER ALERTS)
    // =========================================
    resendBtn.addEventListener("click", async () => {
        if (resendBtn.disabled || isResending) return;

        isResending = true;
        const originalText = resendBtn.innerHTML;
        resendBtn.disabled = true;
        resendBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Sending...';
        clearInlineError();

        try {
            const response = await fetch("/resend-otp", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Accept": "application/json" }
            });

            if (response.redirected) {
                window.location.href = response.url;
                return;
            }

            if (response.status === 401) {
                throw new Error("Your verification session expired. Please sign up again.");
            }

            const contentType = response.headers.get("content-type") || "";
            let data = null;
            if (contentType.includes("application/json")) {
                data = await response.json();
            }

            if (!response.ok || (data && data.success === false)) {
                throw new Error(data?.message || "Unable to resend OTP.");
            }

            // Clear all boxes & refocus first input
            inputs.forEach((box) => {
                box.value = "";
                box.classList.remove("is-filled", "is-error");
            });
            updateFullOtp();
            inputs[0].focus();

            const nextCooldown = Number.isFinite(Number(data?.resendRemaining)) && Number(data.resendRemaining) > 0
                ? Number(data.resendRemaining)
                : 60;

            resendBtn.innerHTML = originalText;
            startTimer(nextCooldown);

            setChefState("state-sent", "Fresh code sent to your inbox!");
            showNotice(
                data?.message || "A new 6-digit verification code has been sent to your email.",
                false,
                "OTP Resent"
            );
        } catch (error) {
            const message = error.message || "Unable to resend OTP. Please try again.";
            resendBtn.innerHTML = originalText;
            resendBtn.disabled = false;
            setChefState("state-error", "Couldn't send code right now.");
            showInlineError(message, false);
            showNotice(message, true, "Resend Failed");
        } finally {
            isResending = false;
        }
    });

    // =========================================
    // FORM SUBMIT (ZERO BROWSER ALERTS)
    // =========================================
    otpForm.addEventListener("submit", (event) => {
        if (isSubmitting) {
            event.preventDefault();
            return;
        }

        updateFullOtp();
        const otp = fullOtpInput.value;

        if (!/^\d{6}$/.test(otp)) {
            event.preventDefault();
            const message = "Please enter all 6 digits of your verification code.";
            showInlineError(message, true);
            showNotice(message, true, "Incomplete Code");
            setChefState("state-error", "Hmm, I need all 6 digits!");
            const firstEmpty = inputs.find((box) => !box.value) || inputs[0];
            firstEmpty.focus();
            return;
        }

        isSubmitting = true;
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Verifying...';
        setChefState("state-complete", "Verifying your code…");
    });

    // =========================================
    // INITIAL SERVER NOTICES & FOCUS
    // =========================================
    const serverError = serverMessages?.dataset.error?.trim() || "";
    const serverSuccess = serverMessages?.dataset.success?.trim() || "";

    if (serverError) {
        showNotice(serverError, true, "Verification Failed");
        inputs.forEach((box) => box.classList.add("is-error"));
    } else if (serverSuccess) {
        showNotice(serverSuccess, false, "Code Sent");
    }

    inputs[0].focus();
});