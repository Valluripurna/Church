/* Pentecostal Faith Ministries — shared site behavior */

document.addEventListener('DOMContentLoaded', function () {

  /* ---------- Mobile nav toggle ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var links = document.querySelector('.nav-links');
  if (toggle && links) {
    toggle.addEventListener('click', function () {
      toggle.classList.toggle('open');
      links.classList.toggle('open');
      var expanded = toggle.classList.contains('open');
      toggle.setAttribute('aria-expanded', expanded);
    });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        toggle.classList.remove('open');
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---------- Scroll fade-in reveal ---------- */
  var revealEls = document.querySelectorAll('.fade-in-up');
  if ('IntersectionObserver' in window && revealEls.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    revealEls.forEach(function (el) { observer.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in-view'); });
  }

  /* ---------- Hero background slideshow (fade cycle) ---------- */
  var slideWrap = document.querySelector('.hero-slides');
  if (slideWrap) {
    var slides = slideWrap.querySelectorAll('.hero-slide');
    if (slides.length > 1) {
      var current = 0;
      setInterval(function () {
        slides[current].classList.remove('is-active');
        current = (current + 1) % slides.length;
        slides[current].classList.add('is-active');
      }, 5000);
    }
  }

  /* ---------- Gallery lightbox ---------- */
  var lightbox = document.querySelector('.lightbox');
  if (lightbox) {
    var lightboxImg = lightbox.querySelector('img');
    var closeBtn = lightbox.querySelector('.lightbox-close');
    document.querySelectorAll('.gallery-item').forEach(function (item) {
      item.addEventListener('click', function () {
        var full = item.getAttribute('data-full') || item.querySelector('img').getAttribute('src');
        var alt = item.querySelector('img').getAttribute('alt') || '';
        lightboxImg.setAttribute('src', full);
        lightboxImg.setAttribute('alt', alt);
        lightbox.classList.add('open');
        document.body.style.overflow = 'hidden';
      });
    });
    function closeLightbox() {
      lightbox.classList.remove('open');
      document.body.style.overflow = '';
    }
    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeLightbox();
    });
  }

  /* ---------- Form handling (front-end only, no backend wired yet) ---------- */
  document.querySelectorAll('form[data-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var successBox = form.parentElement.querySelector('.form-success');
      if (successBox) {
        successBox.classList.add('show');
        successBox.setAttribute('role', 'status');
      }
      form.reset();
      if (successBox) {
        setTimeout(function () { successBox.classList.remove('show'); }, 6000);
      }
    });
  });

  /* ---------- Event announcement popup ---------- */
  (function initEventPopup() {
    fetch('/api/events')
      .then(function (res) { return res.json(); })
      .then(function (data) {
        var event = data && data.event;
        if (!event || !event.image) return;

        var eventId = event._id || event.image;
        var storageKey = 'pfm_event_seen_' + eventId;
        if (sessionStorage.getItem(storageKey)) return;

        var overlay = document.createElement('div');
        overlay.className = 'event-popup';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Church event announcement');
        overlay.innerHTML =
          '<div class="event-popup-card">' +
            '<button type="button" class="event-popup-close" aria-label="Close event popup">&times;</button>' +
            '<img src="' + event.image + '" alt="Upcoming church event" />' +
            '<div class="event-popup-label">Upcoming Event</div>' +
          '</div>';

        document.body.appendChild(overlay);

        function closePopup() {
          overlay.classList.remove('open');
          document.body.style.overflow = '';
          sessionStorage.setItem(storageKey, '1');
          setTimeout(function () { overlay.remove(); }, 260);
        }

        overlay.querySelector('.event-popup-close').addEventListener('click', closePopup);
        overlay.addEventListener('click', function (e) {
          if (e.target === overlay) closePopup();
        });
        document.addEventListener('keydown', function onKey(e) {
          if (e.key === 'Escape') {
            closePopup();
            document.removeEventListener('keydown', onKey);
          }
        });

        requestAnimationFrame(function () {
          overlay.classList.add('open');
          document.body.style.overflow = 'hidden';
        });
      })
      .catch(function () { /* no event to show */ });
  })();

});
