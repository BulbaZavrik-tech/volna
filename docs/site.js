/* Volna — страница приложения. Без зависимостей. */
(() => {
  'use strict'

  const root = document.documentElement
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  /* ---------- Ссылки на GitHub: определяем репозиторий на GitHub Pages ---------- */
  function detectRepo() {
    const override =
      new URLSearchParams(window.location.search).get('repo') || root.dataset.repo || ''
    if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(override)) return override

    const host = window.location.hostname
    if (host.endsWith('.github.io')) {
      const owner = host.slice(0, -'.github.io'.length)
      if (!owner) return null
      const segment = window.location.pathname.split('/').filter(Boolean)[0]
      const repo = segment || `${owner}.github.io`
      return `${owner}/${repo}`
    }

    return null
  }

  function applyRepoLinks() {
    const repo = detectRepo()
    if (!repo) return
    const base = `https://github.com/${repo}`
    const version = root.dataset.version || '0.1.0'
    const pages = {
      repo: base,
      releases: `${base}/releases`,
      latest: `${base}/releases/latest`,
      issues: `${base}/issues`,
      readme: `${base}#readme`,
      architecture: `${base}/blob/main/docs/ARCHITECTURE.md`,
      sources: `${base}/blob/main/docs/SOURCES.md`,
      license: `${base}/blob/main/LICENSE`,
      screenshots: `${base}/tree/main/docs/screenshots`,
      windows: `${base}/releases/latest/download/Volna-Setup-${version}.exe`,
      android: `${base}/releases/latest/download/Volna-${version}.apk`,
    }
    document.querySelectorAll('[data-link]').forEach((link) => {
      const url = pages[link.dataset.link]
      if (!url) return
      link.href = url
      if (url.startsWith('https://github.com/')) {
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
      }
    })
  }

  /* ---------- Шапка: фон после прокрутки и активный раздел ---------- */
  function setupHeader() {
    const header = document.querySelector('.site-header')
    if (!header) return
    const links = Array.from(document.querySelectorAll('.site-nav a[href^="#"]'))
    const sections = links
      .map((link) => document.querySelector(link.getAttribute('href')))
      .filter(Boolean)

    let ticking = false
    const update = () => {
      ticking = false
      header.classList.toggle('is-scrolled', window.scrollY > 8)
      const anchor = window.scrollY + 180
      let current = null
      sections.forEach((section) => {
        if (section.offsetTop <= anchor) current = section.id
      })
      links.forEach((link) => {
        const active = current && link.getAttribute('href') === `#${current}`
        link.classList.toggle('is-active', Boolean(active))
        if (active) link.setAttribute('aria-current', 'location')
        else link.removeAttribute('aria-current')
      })
    }
    const requestUpdate = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(update)
    }
    window.addEventListener('scroll', requestUpdate, { passive: true })
    window.addEventListener('resize', requestUpdate)
    update()
  }

  /* ---------- Появление блоков при прокрутке ---------- */
  function setupReveal() {
    const elements = Array.from(document.querySelectorAll('[data-reveal]'))
    if (!elements.length) return

    if (reduceMotion || !('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'))
      return
    }

    // Небольшая лесенка для карточек и скриншотов.
    document
      .querySelectorAll('.feature-grid, .shots-desktop, .shots-mobile, .stats-grid')
      .forEach((group) => {
        Array.from(group.children)
          .slice(0, 6)
          .forEach((child, index) => {
            if (child.hasAttribute('data-reveal')) child.style.setProperty('--delay', `${index * 55}ms`)
          })
      })

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        })
      },
      { rootMargin: '0px 0px -7% 0px', threshold: 0.05 },
    )
    elements.forEach((element) => observer.observe(element))
  }

  /* ---------- FAQ: одновременно открыт один вопрос ---------- */
  function setupFaq() {
    const items = Array.from(document.querySelectorAll('.faq-item'))
    if (!items.length) return
    items.forEach((item) => {
      item.addEventListener('toggle', () => {
        if (!item.open) return
        items.forEach((other) => {
          if (other !== item && other.open) other.open = false
        })
      })
    })
  }

  /* ---------- Лайтбокс для скриншотов ---------- */
  function setupLightbox() {
    const dialog = document.getElementById('lightbox')
    if (!dialog) return
    const triggers = Array.from(document.querySelectorAll('button[data-full]'))
    if (!triggers.length) return

    const image = document.getElementById('lightbox-img')
    const caption = document.getElementById('lightbox-caption')
    const counter = document.getElementById('lightbox-count')
    let index = 0
    let lastFocus = null

    const render = () => {
      const trigger = triggers[index]
      const full = trigger.dataset.full
      const text = trigger.dataset.caption || ''
      image.src = full
      image.alt = text
      caption.textContent = text
      counter.textContent = `${index + 1} / ${triggers.length}`
      dialog.dataset.index = String(index)
    }

    const isOpen = () => dialog.open || dialog.hasAttribute('open')

    const openAt = (next) => {
      index = (next + triggers.length) % triggers.length
      lastFocus = document.activeElement
      render()
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
      root.classList.add('modal-open')
      document.body.classList.add('modal-open')
      dialog.focus({ preventScroll: true })
    }

    const close = () => {
      if (!isOpen()) return
      if (typeof dialog.close === 'function') dialog.close()
      else {
        dialog.removeAttribute('open')
        dialog.dispatchEvent(new Event('close'))
      }
      root.classList.remove('modal-open')
      document.body.classList.remove('modal-open')
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus({ preventScroll: true })
    }

    triggers.forEach((trigger, i) => {
      trigger.addEventListener('click', () => openAt(i))
    })

    dialog.querySelector('[data-lightbox-close]')?.addEventListener('click', close)
    dialog.querySelector('[data-lightbox-prev]')?.addEventListener('click', () => openAt(index - 1))
    dialog.querySelector('[data-lightbox-next]')?.addEventListener('click', () => openAt(index + 1))

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog || event.target.classList?.contains('lightbox-shell')) close()
    })

    dialog.addEventListener('close', () => {
      root.classList.remove('modal-open')
      document.body.classList.remove('modal-open')
    })

    document.addEventListener('keydown', (event) => {
      if (!isOpen()) return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        openAt(index + 1)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        openAt(index - 1)
      } else if (event.key === 'Escape') {
        close()
      }
    })
  }

  applyRepoLinks()
  setupHeader()
  setupFaq()
  setupLightbox()
  setupReveal()
})()
