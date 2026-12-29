'use strict'

renderer.ready.then(() => {
  const get = id => document.getElementById(id)
  const stage = get('scene')
  const canvas = document.querySelector('canvas')
  const c = canvas.getContext('2d', { alpha: false })
  const privacy = get('privacy')
  const expand = get('expand')
  const pause = get('pause')
  const scenes = document.querySelectorAll('[data-scene]')
  const url = new URL(location.href)
  // Preview explicit examples without trying to identify the visitor's OS.
  const host = url.searchParams.get('host')
  const release = host === 'linux' ? url.searchParams.get('distro')
    : Number((url.searchParams.get('version') || '26').split('.')[0])
  const name = desktopName(host, release)
  const wordmark = name === omarchyMark.name ? omarchyMark : makeWordmark(name)
  let mode = url.searchParams.get('scene') === 'classic' ? 'classic' : 'flight'
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches
  let concealed = false
  let cache = {}
  let viewport
  let last = 0
  let seconds = 2
  let animation

  function draw() {
    if (!viewport) return
    const { scale, w, h } = viewport
    const now = Date.now()
    const sample = demoSample(seconds, now)
    if (concealed) sample.agents.forEach((agent, i) => {
      agent.title = 'Agent ' + String(i + 1).padStart(2, '0')
      agent.project = ''
    })
    c.save()
    c.setTransform(scale, 0, 0, scale, 0, 0)
    const render = mode === 'flight' ? flight.draw : summit
    render({ c, w, h, data: { ...sample, now, wordmark }, t: seconds, cache })
    c.restore()
  }
  function resize() {
    const ratio = Math.min(devicePixelRatio, 2)
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio))
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio))
    if (viewport && width === canvas.width && height === canvas.height) return
    canvas.width = width
    canvas.height = height
    viewport = summitViewport(canvas.width, canvas.height)
    cache = { world: cache.world }
    draw()
  }
  new ResizeObserver(resize).observe(canvas)
  function frame(time) {
    if (time - last >= 1000 / (mode === 'flight' ? 20 : 15) - 1) {
      seconds += Math.min(.2, Math.max(0, time - last) / 1000)
      last = time
      draw()
    }
    animation = requestAnimationFrame(frame)
  }
  function play() {
    cancelAnimationFrame(animation)
    if (!paused && !document.hidden && !document.querySelector('dialog[open]')) {
      last = performance.now()
      animation = requestAnimationFrame(frame)
    }
    pause.title = paused ? 'Play animation (Space)' : 'Pause animation (Space)'
    pause.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation')
    get('symbol').setAttribute('d', paused ? 'M7 4l12 8-12 8z' : 'M7 5v14m10-14v14')
  }
  function selectScene(name) {
    mode = name
    for (const button of scenes) button.setAttribute('aria-pressed', String(button.dataset.scene === mode))
    if (location.protocol === 'https:' || location.protocol === 'http:') {
      url.searchParams.set('scene', mode)
      history.replaceState(null, '', url)
    }
    draw()
  }
  for (const button of scenes) button.onclick = () => selectScene(button.dataset.scene)
  selectScene(mode)
  resize()
  play()
  pause.onclick = () => { paused = !paused; play() }
  document.addEventListener('visibilitychange', play)
  privacy.onclick = () => {
    concealed = !concealed
    const label = concealed ? 'Show names' : 'Hide names'
    privacy.querySelector('span').textContent = label
    privacy.setAttribute('aria-label', label)
    privacy.setAttribute('aria-pressed', String(concealed))
    draw()
  }
  const immersive = () => !!document.fullscreenElement || stage.classList.contains('immersive')
  let timeout
  function reveal() {
    clearTimeout(timeout)
    stage.classList.remove('quiet')
    if (immersive()) timeout = setTimeout(() => stage.classList.add('quiet'), 2600)
  }
  function updateExpand() {
    const label = immersive() ? 'Exit full screen' : 'Full screen'
    expand.setAttribute('aria-label', label)
    expand.title = label + ' (F)'
    reveal()
  }
  expand.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (stage.classList.contains('immersive')) stage.classList.remove('immersive')
    else {
      try { await stage.requestFullscreen() }
      catch { stage.classList.add('immersive') }
    }
    expand.blur()
    updateExpand()
  }
  document.addEventListener('fullscreenchange', updateExpand)
  stage.addEventListener('pointermove', reveal)
  stage.addEventListener('pointerdown', reveal)
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || document.querySelector('dialog[open]')) return
    reveal()
    if (event.key === 'Escape') { stage.classList.remove('immersive'); updateExpand() }
    if (event.target.closest('button, a')) return
    if (event.code === 'Space') { event.preventDefault(); pause.click() }
    if (event.key.toLowerCase() === 'f') expand.click()
  })
  for (const button of document.querySelectorAll('[data-dialog]')) {
    const dialog = get(button.dataset.dialog)
    button.onclick = () => { get('status').textContent = ''; dialog.showModal(); play() }
    dialog.onclose = play
    dialog.onclick = event => {
      const b = dialog.getBoundingClientRect()
      if (event.target === dialog && (event.clientX < b.left || event.clientX > b.right ||
          event.clientY < b.top || event.clientY > b.bottom)) dialog.close()
    }
  }
  get('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(get('prompt').textContent.trim())
      get('status').textContent = 'Copied'
    } catch {
      const range = document.createRange()
      range.selectNodeContents(get('prompt'))
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      get('status').textContent = 'Select Copy to continue'
    }
  }
})
