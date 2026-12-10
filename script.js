(() => {
  'use strict';

  // 0. Client-side Security & Resilience Guards
  const VERIFIED_DISCORD_URL = Object.freeze('https://discord.gg/ND2CHPD3E');

  // Clickjacking / unauthorized iframe protection
  try {
    if (window.top !== window.self) {
      window.top.location.replace(window.self.location.href);
    }
  } catch {
    // Cross-origin frame blocked by browser; hide sensitive interactive UI if embedded
    document.documentElement.style.display = 'none';
    return;
  }

  // Sliding-window rate limiter to prevent rapid spam/abuse bursts on UI actions
  const createRateLimiter = (maxCalls, windowMs) => {
    const timestamps = [];
    return () => {
      const now = Date.now();
      while (timestamps.length && now - timestamps[0] > windowMs) {
        timestamps.shift();
      }
      if (timestamps.length >= maxCalls) {
        return false;
      }
      timestamps.push(now);
      return true;
    };
  };

  const allowCopyAction = createRateLimiter(3, 5000);
  const allowFilterAction = createRateLimiter(12, 3000);

  // Enforce verified Discord invite URL integrity on all Discord links
  document.querySelectorAll('a[href*="discord.gg"]').forEach((link) => {
    link.setAttribute('href', VERIFIED_DISCORD_URL);
    link.setAttribute('rel', 'noopener noreferrer nofollow');
    link.addEventListener('click', (e) => {
      if (link.getAttribute('href') !== VERIFIED_DISCORD_URL) {
        e.preventDefault();
        link.setAttribute('href', VERIFIED_DISCORD_URL);
      }
    });
  });

  // 1. Navbar scroll state
  const navbar = document.querySelector('.navbar');
  const updateNavbar = () => {
    if (!navbar) return;
    navbar.classList.toggle('scrolled', window.scrollY > 24);
  };
  updateNavbar();
  window.addEventListener('scroll', updateNavbar, { passive: true });

  // 2. Scroll reveal animations
  const revealItems = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    revealItems.forEach((el) => observer.observe(el));
  } else {
    revealItems.forEach((el) => el.classList.add('is-visible'));
  }

  // 3. Game category filter
  const filterBtns = document.querySelectorAll('.filter-btn');
  const gameCards = document.querySelectorAll('.game-card');

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!allowFilterAction()) return;
      const filter = btn.dataset.filter;

      filterBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });

      gameCards.forEach((card) => {
        const categories = (card.dataset.category || '').split(' ');
        const matches = filter === 'all' || categories.includes(filter);
        card.classList.toggle('is-filtered-out', !matches);
        if (matches) {
          card.classList.add('is-visible');
        }
      });
    });
  });

  // 4. Cursor-tracking frost glow on game cards
  gameCards.forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--mx', `${x}px`);
      card.style.setProperty('--my', `${y}px`);
    });
  });

  // 5. Copy Discord invite link + Toast
  const toast = document.getElementById('toast');
  let toastTimer = null;

  const showToast = (message) => {
    if (!toast) return;
    const textEl = toast.querySelector('span');
    if (textEl && message) textEl.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2600);
  };

  document.querySelectorAll('.copy-invite-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!allowCopyAction()) {
        showToast('Слишком частые нажатия — подожди пару секунд');
        return;
      }
      const invite = VERIFIED_DISCORD_URL;
      try {
        await navigator.clipboard.writeText(invite);
        showToast('Ссылка на Discord скопирована!');
      } catch {
        const input = document.createElement('input');
        input.value = invite;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        document.body.removeChild(input);
        showToast('Ссылка на Discord скопирована!');
      }
    });
  });

  // 6. Winter Snowfall Canvas
  const canvas = document.getElementById('snow-canvas');
  const snowToggle = document.getElementById('snow-toggle');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let snowEnabled = !prefersReducedMotion;
  let animationFrameId = null;
  let width = 0;
  let height = 0;
  let windOffset = 0;
  let targetWind = 0;

  const flakes = [];

  const createFlake = (randomY = false) => {
    const depth = Math.random(); // 0 = far, 1 = close
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -12,
      r: 1.1 + depth * 3.1,
      speedY: 0.45 + depth * 1.35,
      speedX: (Math.random() - 0.5) * 0.45,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.008 + Math.random() * 0.015,
      opacity: 0.22 + depth * 0.62,
      blur: depth > 0.78
    };
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(130, Math.max(55, Math.floor((width * height) / 14500)));
    flakes.length = 0;
    for (let i = 0; i < targetCount; i++) {
      flakes.push(createFlake(true));
    }
  };

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener(
    'mousemove',
    (e) => {
      if (!width) return;
      targetWind = ((e.clientX / width) - 0.5) * 0.9;
    },
    { passive: true }
  );

  const renderSnow = () => {
    if (!snowEnabled || document.hidden) {
      animationFrameId = null;
      return;
    }
    ctx.clearRect(0, 0, width, height);
    windOffset += (targetWind - windOffset) * 0.03;

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.wobble += f.wobbleSpeed;
      f.y += f.speedY;
      f.x += f.speedX + Math.sin(f.wobble) * 0.4 + windOffset * (f.r * 0.35);

      if (f.y > height + 14) {
        flakes[i] = createFlake(false);
        continue;
      }
      if (f.x > width + 14) f.x = -14;
      if (f.x < -14) f.x = width + 14;

      ctx.beginPath();
      if (f.blur) {
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.7);
        grad.addColorStop(0, `rgba(235, 248, 255, ${f.opacity})`);
        grad.addColorStop(1, 'rgba(180, 230, 255, 0)');
        ctx.fillStyle = grad;
        ctx.arc(f.x, f.y, f.r * 1.7, 0, Math.PI * 2);
      } else {
        ctx.fillStyle = `rgba(226, 244, 255, ${f.opacity})`;
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    animationFrameId = requestAnimationFrame(renderSnow);
  };

  const syncSnowState = () => {
    canvas.classList.toggle('is-hidden', !snowEnabled);
    if (snowToggle) {
      snowToggle.setAttribute('aria-pressed', String(snowEnabled));
    }
    if (snowEnabled) {
      if (!animationFrameId) renderSnow();
    } else if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
      ctx.clearRect(0, 0, width, height);
    }
  };

  if (snowToggle) {
    snowToggle.addEventListener('click', () => {
      snowEnabled = !snowEnabled;
      syncSnowState();
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && snowEnabled && !animationFrameId) {
      renderSnow();
    }
  });

  resize();
  syncSnowState();
})();
