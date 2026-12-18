(function () {
  // Share the same language key as the Vue demo app under demo/.
  var KEY = 'elpis-eval.language';
  var root = document.documentElement;

  var lang;
  try {
    lang = localStorage.getItem(KEY);
  } catch (_) {
    /* ignore */
  }
  if (lang !== 'en' && lang !== 'zh') {
    lang = /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
  }
  function setLang(value) {
    root.dataset.lang = value;
    root.lang = value === 'zh' ? 'zh-CN' : 'en';
    try {
      localStorage.setItem(KEY, value);
    } catch (_) {
      /* ignore */
    }
  }
  setLang(lang);
  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-set]');
    if (button) setLang(button.dataset.set);
  });

  // Copy the install line.
  document.querySelectorAll('[data-copy]').forEach(function (button) {
    button.addEventListener('click', function () {
      var text = button.getAttribute('data-copy') || '';
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(function () {
        var spans = button.querySelectorAll('span');
        var before = [];
        spans.forEach(function (span) {
          before.push(span.textContent);
          span.textContent = span.dataset.l === 'zh' ? '已复制' : 'Copied';
        });
        setTimeout(function () {
          spans.forEach(function (span, index) {
            span.textContent = before[index];
          });
        }, 1600);
      });
    });
  });

  // Reveal blocks the first time they enter the viewport.
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) return;
  var targets = document.querySelectorAll('.head, .promise, .chapter, .modes, .step, .case, .panel, .facts, .band');
  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  targets.forEach(function (el) {
    var index = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
    el.style.setProperty('--d', (index % 4) * 70 + 'ms');
    el.classList.add('reveal');
    observer.observe(el);
  });
})();
