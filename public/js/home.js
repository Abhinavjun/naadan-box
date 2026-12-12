document.addEventListener('DOMContentLoaded', () => {

    // Top-Center Luxury Notification Helper
    const showNotice = (message) => {
        const noticeStack = document.getElementById('noticeStack');
        if (!noticeStack) return;

        const notice = document.createElement('div');
        notice.className = 'naadan-notice';
        notice.innerHTML = `<div class="naadan-notice-icon"><i class="bi bi-check2-circle"></i></div><span class="naadan-notice-text"></span>`;
        notice.querySelector('.naadan-notice-text').textContent = message;

        noticeStack.appendChild(notice);
        requestAnimationFrame(() => notice.classList.add('show'));

        setTimeout(() => {
            notice.classList.remove('show');
            setTimeout(() => notice.remove(), 280);
        }, 3000);
    };

    // Newsletter Form Handler
    const newsletterForm = document.getElementById('newsletterForm');
    const newsletterEmail = document.getElementById('newsletterEmail');

    if (newsletterForm) {
        newsletterForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const emailValue = newsletterEmail?.value.trim();

            if (emailValue) {
                showNotice(`Thank you for subscribing with ${emailValue}!`);
                newsletterForm.reset();
            }
        });
    }

    // Dynamic Active Nav Link Handler based on URL
    const currentPath = window.location.pathname;
    const navLinks = document.querySelectorAll('.nav-link');

    navLinks.forEach(link => {
        if (link.getAttribute('href') === currentPath) {
            link.classList.add('active');
        }
    });

    // Cart Badge Counter Helper
    window.updateCartBadge = function(count) {
        const cartBadge = document.querySelector('.cart-badge');

        if (cartBadge) {
            cartBadge.textContent = count;
        }
    };

});