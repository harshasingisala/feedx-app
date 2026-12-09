/* FEEDX Public Website — Theme & Navigation Logic */
(function () {
  'use strict';

  // 1. Theme initialization & toggle
  const root = document.documentElement;
  let storedTheme = null;
  try {
    storedTheme = localStorage.getItem('feedx_web_theme');
  } catch (e) {
    storedTheme = null;
  }

  if (storedTheme === 'dark' || storedTheme === 'light') {
    root.setAttribute('data-theme', storedTheme);
  } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    root.setAttribute('data-theme', 'dark');
  }

  document.addEventListener('DOMContentLoaded', function () {
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      const updateThemeLabel = function () {
        const isDark = root.getAttribute('data-theme') === 'dark';
        themeBtn.textContent = isDark ? 'Light Mode' : 'Dark Mode';
        themeBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      };
      updateThemeLabel();
      themeBtn.addEventListener('click', function () {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        try {
          localStorage.setItem('feedx_web_theme', next);
        } catch (e) {
          // Ignore storage restrictions
        }
        updateThemeLabel();
      });
    }

    // 2. Mobile navigation toggle
    const menuBtn = document.getElementById('menu-toggle');
    const navLinks = document.getElementById('primary-nav');
    if (menuBtn && navLinks) {
      menuBtn.addEventListener('click', function () {
        const expanded = navLinks.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      });
    }
  });
})();
