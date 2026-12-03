/* =========================================================================
   Rey Mart Dulla — Personal Digital Portfolio
   Behaviour layer. Every interaction is driven by data-* attributes in the
   markup, so the HTML stays declarative and this file stays the single
   place where behaviour lives.
   ========================================================================= */
(function () {
    'use strict';

    /* ------------------------------------------------------------------
       Helpers
       ------------------------------------------------------------------ */
    const $  = (sel, root) => (root || document).querySelector(sel);
    const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ------------------------------------------------------------------
       Theme — dark is the default; the toggle writes data-theme on <html>
       ------------------------------------------------------------------ */
    const themeToggle = $('#theme-toggle');

    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        if (!themeToggle) return;
        const isDark = theme === 'dark';
        themeToggle.setAttribute('aria-pressed', String(isDark));
        themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
        const icon = themeToggle.querySelector('i');
        if (icon) {
            icon.classList.toggle('bx-sun', isDark);
            icon.classList.toggle('bx-moon', !isDark);
        }
    }

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            applyTheme(next);
            try { localStorage.setItem('theme', next); } catch (e) {}
        });
    }

    /* ------------------------------------------------------------------
       Tabs — one panel visible at a time, with a deep-linkable hash
       ------------------------------------------------------------------ */
    const TABS = ['home', 'projects', 'portfolio', 'contact'];
    let activeTab = 'home';

    function panelFor(tabId) {
        return document.getElementById(tabId);
    }

    function setActiveTab(tabId, opts) {
        const options = opts || {};
        const target = panelFor(tabId);
        if (!target) return;

        const changed = activeTab !== tabId;
        activeTab = tabId;

        $$('.tab-content').forEach(panel => panel.classList.remove('active'));
        target.classList.add('active');

        $$('.tab-link[data-target]').forEach(link => {
            const on = link.getAttribute('data-target') === tabId;
            link.classList.toggle('active', on);
            if (on) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });

        // Reveal any scroll-animated content inside the newly shown panel
        const animated = $$('.animate-on-scroll', target);
        animated.forEach((el, i) => {
            setTimeout(() => {
                el.classList.add('show', 'visible');
                el.style.opacity = '1';
                el.style.transform = 'translateY(0)';
            }, i * 30);
        });

        if (changed && !options.keepScroll) {
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
        if (options.updateHash !== false) {
            try { history.replaceState(null, '', '#' + tabId); } catch (e) {}
        }
    }

    /* ------------------------------------------------------------------
       Project filters
       ------------------------------------------------------------------ */
    function filterProjects(category) {
        $$('.filter-btn').forEach(btn => {
            const on = btn.getAttribute('data-filter') === category;
            btn.classList.toggle('active', on);
            btn.setAttribute('aria-pressed', String(on));
        });
        $$('.project-category-group').forEach(group => {
            const show = category === 'all' || group.getAttribute('data-category') === category;
            group.classList.toggle('hidden-category', !show);
        });
    }

    /* ------------------------------------------------------------------
       Modals — role=dialog, Escape to close, backdrop to close,
       focus trap, focus restored on close
       ------------------------------------------------------------------ */
    const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';
    let lastFocused = null;

    function openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        lastFocused = document.activeElement;
        modal.classList.add('show');
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';

        // The overlay transitions visibility, so focus() is a no-op until the
        // style has been recalculated. Retry until it lands.
        const focusFirst = () => {
            const first = modal.querySelector(FOCUSABLE);
            if (!first) return;
            first.focus();
            if (!modal.contains(document.activeElement)) setTimeout(focusFirst, 60);
        };
        requestAnimationFrame(focusFirst);
    }

    function closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (!modal) return;
        modal.classList.remove('show');
        modal.setAttribute('aria-hidden', 'true');
        if (!$$('.modal-overlay.show').length) document.body.style.overflow = 'auto';
        if (lastFocused && document.contains(lastFocused)) lastFocused.focus();
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const open = $$('.modal-overlay.show');
            if (open.length) closeModal(open[open.length - 1].id);
            return;
        }
        if (e.key !== 'Tab') return;
        const open = $$('.modal-overlay.show');
        if (!open.length) return;
        const modal = open[open.length - 1];
        const items = $$('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])', modal)
            .filter(el => el.offsetWidth || el.offsetHeight || el.getClientRects().length);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (!modal.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    });

    $$('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeModal(overlay.id);
        });
    });

    /* ------------------------------------------------------------------
       Certificates disclosure
       ------------------------------------------------------------------ */
    const certGrid = $('#cert-grid-container');
    const certToggle = $('#certToggle');
    const certIcon = $('#cert-toggle-icon');

    function setCerts(open) {
        if (!certGrid) return;
        certGrid.hidden = !open;
        if (certToggle) certToggle.setAttribute('aria-expanded', String(open));
        if (certIcon) certIcon.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
        if (!open) return;
        $$('.cert-card', certGrid).forEach((card, i) => {
            setTimeout(() => {
                card.classList.add('show', 'visible');
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, i * 50);
        });
    }

    function toggleCerts() {
        if (!certGrid) return;
        setCerts(certGrid.hidden);
    }

    /* ------------------------------------------------------------------
       Marquee — clone the items inside the track so the loop has exactly
       two copies and translateX(-50%) lands on the seam
       ------------------------------------------------------------------ */
    (function initMarquee() {
        const track = $('.marquee-track');
        if (!track || track.dataset.cloned) return;
        const items = Array.from(track.children);
        if (!items.length) return;
        const fragment = document.createDocumentFragment();
        items.forEach(item => {
            const clone = item.cloneNode(true);
            clone.setAttribute('aria-hidden', 'true');
            fragment.appendChild(clone);
        });
        track.appendChild(fragment);
        track.dataset.cloned = 'true';
    })();

    /* ------------------------------------------------------------------
       Scroll reveal
       ------------------------------------------------------------------ */
    (function initReveal() {
        const targets = $$('.animate-on-scroll');
        if (!targets.length) return;
        if (!('IntersectionObserver' in window)) {
            targets.forEach(el => el.classList.add('show', 'visible'));
            return;
        }
        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('show', 'visible');
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                obs.unobserve(entry.target);
            });
        }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
        targets.forEach(el => observer.observe(el));
    })();

    /* ------------------------------------------------------------------
       GitHub stats — the third-party API can fail. Fall back to a
       readable notice instead of a broken image.
       ------------------------------------------------------------------ */
    (function initGitHubStats() {
        $$('[data-endpoint]').forEach(slot => {
            const img = slot.querySelector('img');
            if (!img) return;
            const fallback = slot.querySelector('.github-stat-fallback');
            const showFallback = () => {
                img.hidden = true;
                if (fallback) fallback.hidden = false;
            };
            img.addEventListener('error', showFallback);
            if (img.complete && img.naturalWidth === 0) showFallback();
        });
    })();

    /* ------------------------------------------------------------------
       Contact form — submit through Formspree, report with a toast
       ------------------------------------------------------------------ */
    const contactForm = $('#contactForm');
    const submitBtn = $('#submitBtn');

    function showToast(opts) {
        const options = opts || {};
        let container = $('#toastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toastContainer';
            container.className = 'toast-container';
            document.body.appendChild(container);
        }
        const toast = document.createElement('div');
        toast.className = 'toast-card toast-' + (options.type || 'success');
        const icon = options.type === 'error'
            ? "<i class='bx bx-error-circle toast-icon' aria-hidden='true'></i>"
            : "<i class='bx bx-check-circle toast-icon' aria-hidden='true'></i>";
        toast.innerHTML = icon +
            '<div class="toast-body">' +
            '<div class="toast-title"></div>' +
            '<div class="toast-desc"></div>' +
            '</div>' +
            '<button type="button" class="toast-close" aria-label="Dismiss">&times;</button>';
        $('.toast-title', toast).textContent = options.title || '';
        $('.toast-desc', toast).textContent = options.message || '';
        $('.toast-close', toast).addEventListener('click', () => toast.remove());
        container.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add('show'));
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 400);
        }, 6000);
    }

    if (contactForm && submitBtn) {
        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            submitBtn.innerText = 'Sending...';
            submitBtn.disabled = true;
            const data = new FormData(contactForm);
            fetch(contactForm.action, {
                method: 'POST',
                body: data,
                headers: { 'Accept': 'application/json' }
            })
                .then(response => {
                    if (!response.ok) throw new Error('Request failed');
                    contactForm.reset();
                    showToast({
                        title: 'Message sent successfully',
                        message: 'Thank you for reaching out. I typically reply within 24 hours.'
                    });
                })
                .catch(() => {
                    showToast({
                        type: 'error',
                        title: 'Could not send the message',
                        message: 'Please email me directly at dullareymart19@gmail.com'
                    });
                })
                .finally(() => {
                    submitBtn.innerText = 'Send Message';
                    submitBtn.disabled = false;
                });
        });
    }

    /* ------------------------------------------------------------------
       Purchase inquiry — prefill the subject, then jump to Contact
       ------------------------------------------------------------------ */
    function purchaseInquiry(productName) {
        setActiveTab('contact');
        const subject = contactForm ? contactForm.querySelector('input[name="subject"]') : null;
        if (!subject) return;
        subject.value = 'Inquiry to purchase: ' + productName;
        subject.style.transition = '0.3s';
        subject.style.boxShadow = '0 0 15px var(--accent-color)';
        subject.style.borderColor = 'var(--accent-color)';
        setTimeout(() => {
            subject.style.boxShadow = 'none';
            subject.style.borderColor = '';
        }, 2000);
        subject.focus({ preventScroll: true });
    }

    /* ------------------------------------------------------------------
       Scroll to a section inside a tab
       ------------------------------------------------------------------ */
    function scrollToSection(sectionId) {
        const el = document.getElementById(sectionId);
        if (!el) return;
        const headerOffset = 80;
        const top = el.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    }

    /* ------------------------------------------------------------------
       Mobile drawer
       ------------------------------------------------------------------ */
    const menuToggle = $('#menuToggle');
    const tabNav = $('#primaryNav');

    function setDrawer(open) {
        if (!menuToggle || !tabNav) return;
        tabNav.classList.toggle('nav-open', open);
        menuToggle.setAttribute('aria-expanded', String(open));
        menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        const icon = menuToggle.querySelector('i');
        if (icon) {
            icon.classList.toggle('bx-menu', !open);
            icon.classList.toggle('bx-x', open);
        }
    }

    if (menuToggle && tabNav) {
        menuToggle.addEventListener('click', () => setDrawer(!tabNav.classList.contains('nav-open')));
        document.addEventListener('click', (e) => {
            if (!tabNav.classList.contains('nav-open')) return;
            if (tabNav.contains(e.target) || menuToggle.contains(e.target)) return;
            setDrawer(false);
        });
    }

    /* ------------------------------------------------------------------
       Back to top
       ------------------------------------------------------------------ */
    const backToTop = $('#backToTopBtn');
    if (backToTop) {
        backToTop.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        });
        let ticking = false;
        window.addEventListener('scroll', () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(() => {
                backToTop.classList.toggle('show', window.scrollY > 300);
                ticking = false;
            });
        }, { passive: true });
    }

    /* ------------------------------------------------------------------
       Declarative event wiring
       ------------------------------------------------------------------ */
    document.addEventListener('click', (e) => {
        const tabTrigger = e.target.closest('[data-tab]');
        if (tabTrigger) {
            const tabId = tabTrigger.getAttribute('data-tab');
            const scrollTo = tabTrigger.getAttribute('data-scroll');
            const filterSync = tabTrigger.getAttribute('data-filter-sync');
            const openCerts = tabTrigger.getAttribute('data-open-certs');

            setActiveTab(tabId);

            if (filterSync) filterProjects(filterSync);
            if (openCerts === 'true') setCerts(true);

            if (scrollTo) {
                // Wait for the panel to be visible before measuring it
                setTimeout(() => scrollToSection(scrollTo), 100);
            }

            if (tabNav && tabNav.classList.contains('nav-open')) setDrawer(false);
            return;
        }

        const modalTrigger = e.target.closest('[data-modal]');
        if (modalTrigger) {
            openModal(modalTrigger.getAttribute('data-modal'));
            return;
        }

        const closeTrigger = e.target.closest('[data-close-modal]');
        if (closeTrigger) {
            closeModal(closeTrigger.getAttribute('data-close-modal'));
            return;
        }

        const zoomTrigger = e.target.closest('[data-zoom]');
        if (zoomTrigger) {
            const img = $('#zoomed-image');
            if (img) img.src = zoomTrigger.getAttribute('data-zoom');
            openModal('zoom-modal');
            return;
        }

        const inquireTrigger = e.target.closest('[data-inquire]');
        if (inquireTrigger) {
            purchaseInquiry(inquireTrigger.getAttribute('data-inquire'));
            return;
        }

        const filterTrigger = e.target.closest('[data-filter]');
        if (filterTrigger) {
            filterProjects(filterTrigger.getAttribute('data-filter'));
            return;
        }

        if (e.target.closest('#certToggle')) {
            toggleCerts();
        }
    });

    /* ------------------------------------------------------------------
       Boot — honour the hash, then wire the initial state
       ------------------------------------------------------------------ */
    function boot() {
        const hash = (location.hash || '').replace('#', '');
        const initial = TABS.indexOf(hash) !== -1 ? hash : 'home';
        setActiveTab(initial, { updateHash: false, keepScroll: true });

        // The theme may have been set by the inline head script
        applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    /* Expose the few functions the page still calls directly */
    window.switchTab = (tabId, title) => setActiveTab(tabId, { updateHash: false });
    window.openModal = openModal;
    window.closeModal = closeModal;
    window.filterProjects = filterProjects;
    window.toggleCertificates = toggleCerts;
    window.purchaseInquiry = purchaseInquiry;
    window.switchTabAndScroll = (tabId, title, sectionId, after) => {
        setActiveTab(tabId, { updateHash: false });
        if (typeof after === 'function') after();
        setTimeout(() => scrollToSection(sectionId), 100);
    };
})();
