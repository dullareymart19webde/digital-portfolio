/* =========================================================================
   Rey Mart Dulla — Personal Digital Portfolio
   Behaviour layer. Declaratively driven by data-* attributes in index.html.
   ========================================================================= */
(function () {
    'use strict';

    const $ = (sel, root) => (root || document).querySelector(sel);
    const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ------------------------------------------------------------------
       Theme — dark default, syncs icon + GitHub stats image colors
       ------------------------------------------------------------------ */
    const themeToggle = $('#theme-toggle');

    function updateGitHubStatsTheme(theme) {
        const isDark = theme === 'dark';
        const params = isDark
            ? '&title_color=f1f5f9&text_color=94a3b8&icon_color=4cc38a'
            : '&title_color=0f172a&text_color=475569&icon_color=0d7a52';

        $$('[data-endpoint]').forEach(slot => {
            const img = slot.querySelector('img');
            const endpoint = img ? img.getAttribute('data-endpoint') : null;
            if (!img || !endpoint) return;
            const targetSrc = endpoint + params;
            if (img.getAttribute('src') !== targetSrc) {
                img.hidden = false;
                slot.classList.remove('is-unavailable');
                img.src = targetSrc;
            }
        });
    }

    function applyTheme(theme) {
        const normalized = theme === 'light' ? 'light' : 'dark';
        const isDark = normalized === 'dark';
        document.documentElement.setAttribute('data-theme', normalized);

        if (themeToggle) {
            themeToggle.setAttribute('aria-pressed', String(isDark));
            themeToggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
            const icon = themeToggle.querySelector('i');
            if (icon) {
                icon.classList.toggle('bx-sun', isDark);
                icon.classList.toggle('bx-moon', !isDark);
            }
        }

        updateGitHubStatsTheme(normalized);
    }

    if (themeToggle) {
        let themeTransitioning = false;

        const pulseThemeIcon = () => {
            themeToggle.classList.remove('is-rotating');
            void themeToggle.offsetWidth;
            themeToggle.classList.add('is-rotating');
            setTimeout(() => themeToggle.classList.remove('is-rotating'), 520);
        };

        themeToggle.addEventListener('click', () => {
            if (themeTransitioning) return;
            const root = document.documentElement;
            const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            const persist = () => {
                try { localStorage.setItem('theme', next); } catch (e) {}
            };

            if (reduceMotion) {
                applyTheme(next);
                persist();
                return;
            }

            pulseThemeIcon();

            // Circular ripple wipe radiating from the toggle button via View Transitions API
            if (typeof document.startViewTransition === 'function') {
                const rect = themeToggle.getBoundingClientRect();
                const x = rect.left + rect.width / 2;
                const y = rect.top + rect.height / 2;
                const endRadius = Math.hypot(
                    Math.max(x, window.innerWidth - x),
                    Math.max(y, window.innerHeight - y)
                );

                themeTransitioning = true;
                root.classList.add('is-theme-switching');

                try {
                    const transition = document.startViewTransition(() => {
                        applyTheme(next);
                        persist();
                    });

                    transition.ready.then(() => {
                        root.animate(
                            {
                                clipPath: [
                                    `circle(0px at ${x}px ${y}px)`,
                                    `circle(${endRadius}px at ${x}px ${y}px)`
                                ]
                            },
                            {
                                duration: 540,
                                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                                pseudoElement: '::view-transition-new(root)'
                            }
                        );
                    }).catch(() => {});

                    transition.finished.finally(() => {
                        root.classList.remove('is-theme-switching');
                        themeTransitioning = false;
                    });
                    return;
                } catch (e) {
                    root.classList.remove('is-theme-switching');
                    themeTransitioning = false;
                }
            }

            // Fallback smooth surface fade for browsers without View Transitions
            root.classList.add('theme-fade-fallback');
            applyTheme(next);
            persist();
            setTimeout(() => root.classList.remove('theme-fade-fallback'), 420);
        });
    }

    /* ------------------------------------------------------------------
       Tabs — single active panel with deep-link hash
       ------------------------------------------------------------------ */
    const TABS = ['home', 'projects', 'portfolio', 'contact'];
    let activeTab = 'home';

    function setActiveTab(tabId, opts) {
        const options = opts || {};
        const target = document.getElementById(tabId);
        if (!target) return;

        const changed = activeTab !== tabId;
        activeTab = tabId;
        document.body.setAttribute('data-active-tab', tabId);

        $$('.tab-content').forEach(panel => panel.classList.remove('active'));
        target.classList.add('active');

        $$('.tab-link[data-target]').forEach(link => {
            const on = link.getAttribute('data-target') === tabId;
            link.classList.toggle('active', on);
            if (on) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });

        if (changed && !options.keepScroll) {
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        }
        if (options.updateHash !== false) {
            try { history.replaceState(null, '', '#' + tabId); } catch (e) {}
        }
    }

    function scrollToSection(sectionId) {
        const el = document.getElementById(sectionId);
        if (!el) return;
        const headerBar = $('.header-inner') || $('.header');
        const headerOffset = headerBar ? Math.max(headerBar.getBoundingClientRect().bottom, 72) + 18 : 96;
        const top = el.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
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
       Modals — Escape, backdrop click, focus trap & restore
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
        if (!$$('.modal-overlay.show').length) document.body.style.overflow = '';
        if (modalId === 'zoom-modal') {
            const zoomed = $('#zoomed-image');
            if (zoomed) zoomed.src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";
        }
        if (lastFocused && document.contains(lastFocused)) lastFocused.focus();
    }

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
    }

    /* ------------------------------------------------------------------
       GitHub stats fallback — swap readable notice if third-party API fails
       ------------------------------------------------------------------ */
    (function initGitHubStats() {
        $$('.github-stat').forEach(slot => {
            const img = slot.querySelector('.github-stat-img');
            if (!img) return;
            const showFallback = () => {
                img.hidden = true;
                slot.classList.add('is-unavailable');
            };
            img.addEventListener('error', showFallback);
            if (img.complete && img.naturalWidth === 0) showFallback();
        });
    })();

    /* ------------------------------------------------------------------
       Contact form & toast notifications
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
            container.setAttribute('aria-live', 'polite');
            container.setAttribute('aria-atomic', 'true');
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = 'toast-card toast-' + (options.type || 'success');
        toast.setAttribute('role', 'status');

        const iconEl = document.createElement('i');
        iconEl.className = (options.type === 'error' ? 'bx bx-error-circle' : 'bx bx-check-circle') + ' toast-icon';
        iconEl.setAttribute('aria-hidden', 'true');

        const bodyEl = document.createElement('div');
        bodyEl.className = 'toast-body';

        const titleEl = document.createElement('div');
        titleEl.className = 'toast-title';
        titleEl.textContent = options.title || '';

        const descEl = document.createElement('div');
        descEl.className = 'toast-desc';
        descEl.textContent = options.message || '';

        bodyEl.appendChild(titleEl);
        bodyEl.appendChild(descEl);

        if (options.actionText) {
            const actionEl = document.createElement('a');
            actionEl.className = 'toast-action-btn';
            actionEl.href = options.actionUrl || 'Client_Intake_Form.doc';
            actionEl.setAttribute('download', '');
            const docIcon = document.createElement('i');
            docIcon.className = 'bx bxs-file-doc';
            docIcon.setAttribute('aria-hidden', 'true');
            actionEl.appendChild(docIcon);
            actionEl.appendChild(document.createTextNode(' ' + options.actionText));
            bodyEl.appendChild(actionEl);
        }

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'toast-close';
        closeBtn.setAttribute('aria-label', 'Dismiss notification');
        closeBtn.textContent = '\u00d7';
        closeBtn.addEventListener('click', () => toast.remove());

        toast.appendChild(iconEl);
        toast.appendChild(bodyEl);
        toast.appendChild(closeBtn);
        container.appendChild(toast);

        requestAnimationFrame(() => toast.classList.add('show'));
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 400);
        }, 6000);
    }

    if (contactForm && submitBtn) {
        const submitLabel = submitBtn.querySelector('span') || submitBtn;
        const defaultSubmitText = submitLabel.textContent;
        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            submitLabel.textContent = 'Sending...';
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
                        message: 'Thank you for reaching out. I typically reply within 24 hours.',
                        actionText: 'Download Client Intake Form'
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
                    submitLabel.textContent = defaultSubmitText;
                    submitBtn.disabled = false;
                });
        });
    }

    function purchaseInquiry(productName) {
        setActiveTab('contact');
        const subject = contactForm ? contactForm.querySelector('input[name="subject"]') : null;
        if (!subject) return;
        subject.value = 'Inquiry to purchase: ' + productName;
        subject.classList.add('input-prefilled');
        setTimeout(() => subject.classList.remove('input-prefilled'), 2000);
        subject.focus({ preventScroll: true });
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
        window.addEventListener('resize', () => {
            if (window.innerWidth > 992 && tabNav.classList.contains('nav-open')) {
                setDrawer(false);
            }
        }, { passive: true });
    }

    /* ------------------------------------------------------------------
       Keyboard handling (Modals & Mobile drawer)
       ------------------------------------------------------------------ */
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const open = $$('.modal-overlay.show');
            if (open.length) {
                closeModal(open[open.length - 1].id);
                return;
            }
            if (tabNav && tabNav.classList.contains('nav-open')) {
                setDrawer(false);
                if (menuToggle) menuToggle.focus();
            }
            return;
        }
        if (e.key !== 'Tab') return;
        const open = $$('.modal-overlay.show');
        if (!open.length) return;
        const modal = open[open.length - 1];
        const items = $$(FOCUSABLE, modal)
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

    /* ------------------------------------------------------------------
       Floating header scroll state & Back to top
       ------------------------------------------------------------------ */
    const siteHeader = $('#siteHeader') || $('.header');
    const backToTop = $('#backToTopBtn');
    if (siteHeader || backToTop) {
        let ticking = false;
        const syncScrollUI = () => {
            const y = window.scrollY;
            if (siteHeader) siteHeader.classList.toggle('is-scrolled', y > 20);
            if (backToTop) backToTop.classList.toggle('show', y > 320);
            ticking = false;
        };
        if (backToTop) {
            backToTop.addEventListener('click', () => {
                window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
            });
        }
        window.addEventListener('scroll', () => {
            if (ticking) return;
            ticking = true;
            requestAnimationFrame(syncScrollUI);
        }, { passive: true });
        syncScrollUI();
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

            setActiveTab(tabId, { keepScroll: Boolean(scrollTo) });

            if (filterSync) filterProjects(filterSync);
            if (openCerts === 'true') setCerts(true);

            if (scrollTo) {
                requestAnimationFrame(() => scrollToSection(scrollTo));
            }

            if (tabNav && tabNav.classList.contains('nav-open')) setDrawer(false);
            return;
        }

        if (tabNav && tabNav.classList.contains('nav-open') && e.target.closest('#primaryNav a')) {
            setDrawer(false);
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
            if (certGrid) setCerts(certGrid.hidden);
        }
    });

    /* ------------------------------------------------------------------
       Tech stack marquee — clone track for seamless infinite loop
       ------------------------------------------------------------------ */
    function initTechMarquee() {
        const track = $('.tech-stack-track');
        if (!track || reduceMotion) return;
        const original = track.querySelector('.tech-stack-list');
        if (!original || track.querySelector('.tech-stack-clone')) return;

        const clone = original.cloneNode(true);
        clone.classList.add('tech-stack-clone');
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
        track.classList.add('is-animated');
    }

    /* ------------------------------------------------------------------
       Boot
       ------------------------------------------------------------------ */
    function boot() {
        const hash = (location.hash || '').replace('#', '');
        const initial = TABS.indexOf(hash) !== -1 ? hash : 'home';
        setActiveTab(initial, { updateHash: false, keepScroll: true });
        if (hash && TABS.indexOf(hash) !== -1) {
            window.scrollTo(0, 0);
        }
        applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');
        initTechMarquee();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
