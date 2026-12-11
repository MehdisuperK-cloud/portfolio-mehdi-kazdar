(() => {
  'use strict';

  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const paper = document.querySelector('.paper-stage');
  const scene = paper.querySelector('.paper-scene');
  const follow = paper.querySelector('.paper-ending');
  const contact = document.getElementById('contact');
  const chapters = [...document.querySelectorAll('.chapter')];
  const steps = [...document.querySelectorAll('[data-method-step]')];
  const methodBoard = document.querySelector('.method-board');
  const boardContents = methodBoard.querySelector('.method-diagrams');
  const menu = header.querySelector('.mobile-nav');
  const navLinks = [...header.querySelectorAll('nav a, .header-contact')];
  const sections = [...new Set(navLinks.map(link => document.querySelector(link.hash)))];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = window.matchMedia('(min-width: 46.001rem)');

  const paperSequence = [
    ['--title-in', 0.04, 0.31],
    ['--canvas-in', 0.23, 0.45],
    ['--shape-in', 0.31, 0.66],
    ['--interface-in', 0.43, 0.72],
    ['--ending-in', 0.62, 0.86],
  ];
  let activeSection = null;
  let activeStep = -1;
  let lastProgress = -1;
  let pending = false;

  const clamp = value => Math.min(1, Math.max(0, value));

  function drawPaper(bounds, headerHeight) {
    if (reducedMotion.matches) return;
    const travel = Math.max(1, bounds.height - scene.offsetHeight);
    const progress = clamp((headerHeight - bounds.top) / travel);
    if (lastProgress === progress) return;
    for (const [property, start, end] of paperSequence) {
      const t = clamp((progress - start) / (end - start));
      paper.style.setProperty(property, (t * t * (3 - 2 * t)).toFixed(3));
    }
    follow.classList.toggle('is-ready', progress >= .70);
    lastProgress = progress;
  }

  function drawChapters(viewport) {
    for (const chapter of chapters) {
      const top = chapter.getBoundingClientRect().top;
      chapter.classList.toggle('is-upcoming', !reducedMotion.matches && top > viewport * .88);
    }
  }

  function drawMethod(viewport) {
    if (!desktop.matches) return;
    const readLine = viewport * .52;
    let next = 0;
    for (let i = 1; i < steps.length; i += 1) {
      if (steps[i].getBoundingClientRect().top > readLine) break;
      next = i;
    }
    if (next === activeStep) return;
    if (activeStep >= 0) steps[activeStep].classList.remove('is-active');
    steps[next].classList.add('is-active');
    boardContents.replaceChildren(steps[next].querySelector('.diagram').cloneNode(true));
    methodBoard.dataset.activeStep = String(next);
    activeStep = next;
  }

  function drawNavigation(paperTop, headerHeight, viewport) {
    const contactTop = contact.getBoundingClientRect().top;
    header.classList.toggle('is-light', paperTop <= headerHeight + 1 && contactTop > headerHeight + 1);
    const threshold = Math.max(headerHeight + 18, viewport * .3);
    const atEnd = Math.ceil(window.scrollY + viewport) >= root.scrollHeight - 2;
    let current = atEnd ? '#contact' : '';
    if (!atEnd) {
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= threshold) current = '#' + section.id;
      }
    }
    if (activeSection === current) return;
    for (const link of navLinks) {
      if (link.hash === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    activeSection = current;
  }

  function draw() {
    pending = false;
    const viewport = window.innerHeight;
    const headerHeight = header.offsetHeight;
    const paperBounds = paper.getBoundingClientRect();
    drawPaper(paperBounds, headerHeight);
    drawChapters(viewport);
    drawMethod(viewport);
    drawNavigation(paperBounds.top, headerHeight, viewport);
  }

  function scheduleDraw() {
    if (pending) return;
    pending = true;
    window.requestAnimationFrame(draw);
  }

  function adjustDisplay() {
    root.classList.toggle('motion-ready', !reducedMotion.matches);
    root.classList.toggle('diagrams-ready', desktop.matches);
    if (desktop.matches) menu.open = false;
    lastProgress = -1;
    draw();
  }

  menu.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link) return;
    menu.open = false;
    if (link.hash) {
      const section = document.querySelector(link.hash);
      section.setAttribute('tabindex', '-1');
      section.focus({ preventScroll: true });
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !menu.open) return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });
  document.addEventListener('pointerdown', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener('focusin', event => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });

  const creativeGallery = document.querySelector('.creative-gallery');
  const creativeStrip = creativeGallery.querySelector('.creative-strip');
  const creativeControls = creativeGallery.querySelector('.creative-controls');
  const previousPoster = creativeControls.querySelector('.creative-prev');
  const nextPoster = creativeControls.querySelector('.creative-next');
  const creativeDialog = document.querySelector('.creative-dialog');
  const creativeDialogContent = creativeDialog.querySelector('.creative-dialog-content');
  let selectedPoster = null;

  function updateGalleryControls() {
    const overflow = creativeStrip.scrollWidth - creativeStrip.clientWidth;
    creativeControls.hidden = overflow < 3;
    previousPoster.disabled = creativeStrip.scrollLeft < 3;
    nextPoster.disabled = creativeStrip.scrollLeft >= overflow - 3;
  }

  function scrollGallery(direction) {
    creativeStrip.scrollBy({
      left: direction * creativeStrip.clientWidth * .82,
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
  }

  previousPoster.addEventListener('click', () => scrollGallery(-1));
  nextPoster.addEventListener('click', () => scrollGallery(1));
  creativeStrip.addEventListener('scroll', updateGalleryControls, { passive: true });
  window.addEventListener('resize', updateGalleryControls);
  updateGalleryControls();

  if (typeof creativeDialog.showModal === 'function') {
    creativeStrip.querySelectorAll('.creative-tile-trigger').forEach(trigger => {
      trigger.setAttribute('aria-haspopup', 'dialog');
    });

    creativeStrip.addEventListener('click', event => {
      const trigger = event.target.closest('.creative-tile-trigger');
      if (!trigger) return;
      event.preventDefault();

      const project = trigger.nextElementSibling.cloneNode(true);
      project.querySelector('h3').id = 'creative-dialog-title';
      selectedPoster = trigger;
      creativeDialogContent.replaceChildren(project);
      creativeDialog.showModal();
      creativeDialog.scrollTop = 0;
    });

    creativeDialog.addEventListener('close', () => {
      creativeDialogContent.replaceChildren();
      selectedPoster?.focus({ preventScroll: true });
      selectedPoster = null;
    });
  }

  if ('IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('is-unseen');
        reveal.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px' });
    for (const item of document.querySelectorAll('[data-reveal]')) {
      item.classList.add('is-unseen');
      reveal.observe(item);
    }
    root.classList.add('reveal-ready');
  }

  adjustDisplay();
  window.addEventListener('scroll', scheduleDraw, { passive: true });
  window.addEventListener('resize', scheduleDraw);
  window.addEventListener('pageshow', scheduleDraw);
  document.fonts?.ready.then(scheduleDraw);
  desktop.addEventListener('change', adjustDisplay);
  reducedMotion.addEventListener('change', adjustDisplay);
})();
