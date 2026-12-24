import { outfits, accessories } from './wardrobe'
import { duration } from './actions'
import { barks, barkDuration, jaw } from './synthesis'
import { pairs } from './pairs'
import { v } from './shapes'
import { expressions, movements } from './characters'
import { voicePlayer } from './voice'
import { createChat } from './chat'
import { enabled, unlock, mute } from './sound'
import { exportGLB, exportWardrobeLibrary } from './export'

function icon(id) {
  const keys = Object.keys(expressions),
    i = keys.indexOf(id),
    rows = Math.ceil(keys.length / 6)
  const row = Math.floor(i / 6)
  return `<span class="face-icon" aria-hidden="true" style="background-size:600% ${rows * 200}%;background-position-x:${(i % 6) * 20}%;--white:${(row * 100) / (2 * rows - 1)}%;--gold:${((row + rows) * 100) / (2 * rows - 1)}%"></span>`
}
function waveform(id) {
  let d = ''
  for (let j = 0; j < 14; j++) {
    const h = 0.8 + 6.2 * jaw(id, ((j + 0.5) * barkDuration(id)) / 14)[0] * (0.71 + 0.29 * Math.cos(j * 1.9))
    d += 'M' + (2 + j * 3) + ' ' + (8 - h) + 'v' + 2 * h
  }
  return `<svg aria-hidden="true" viewBox="0 0 44 16"><path d="${d}"/></svg>`
}
function wardrobeIcon(id) {
  const flower =
    '<g fill="#fffbea" stroke="#d99e49" stroke-width=".65">' +
    Array.from(
      { length: 7 },
      (_, i) => '<ellipse cy="-8" rx="4.9" ry="7.5" transform="rotate(' + (360 * i) / 7 + ')" />',
    ).join('') +
    '<circle fill="#ffb638" r="6"/></g>'
  const vest = 'M16 5Q24 11 32 5L39 9Q35 16 42 22L41 36Q24 41 7 36L6 22Q13 16 9 9Z'
  const images = {
    none: '<g fill="none" stroke="#ad8664" stroke-width="2"><circle cx="24" cy="22" r="13"/><path d="M15 31L33 13"/></g>',
    sailor:
      '<path fill="#507fba" d="' +
      vest +
      '"/><path fill="#fffaea" d="M16 5Q24 11 32 5L39 9L24 21L9 9Z"/><path fill="none" stroke="#355485" stroke-width="1.7" d="M11 8L24 17L37 8"/><path fill="#d5414e" d="M21 18H27L30 30L24 26L18 30Z"/><path fill="none" stroke="ivory" stroke-width="2" d="M7 33Q24 37 41 33"/>',
    berry:
      '<path fill="#ee8692" d="' +
      vest +
      '"/><path stroke="#fff7df" fill="none" stroke-width="2" d="M12 9Q24 17 36 9M7 32Q24 36 41 32"/><path fill="#c8234c" d="M24 18C9 15 21 30 24 30S39 15 24 18"/><path fill="#508e63" d="M18 16L23 17L24 14L26 17L30 16L24 21Z"/><path stroke="ivory" stroke-width="2.3" d="M12 22h1m22 0h1"/>',
    garden:
      '<path fill="#fff4d6" d="' +
      vest +
      '"/><path fill="#57ac98" d="M14 6L19 7V17H29V7L34 6V20L42 23L41 36Q24 41 7 36L6 23L14 20Z"/><g fill="#ffbf40"><circle cx="16.5" cy="18" r="2.3"/><circle cx="31.5" cy="18" r="2.3"/></g><path fill="#3c8877" d="M16 24H32V31Q24 37 16 31Z"/><g transform="translate(24 28) scale(.31)">' +
      flower +
      '</g>',
    beret:
      '<g transform="rotate(-12 24 23)"><path stroke="#8f283e" fill="none" stroke-width="4" d="M23 14Q24 8 19 7"/><ellipse cx="24" cy="29" rx="16" ry="6" fill="#8f283e"/><ellipse cx="24" cy="22" rx="21" ry="11" fill="#d74658"/><g transform="translate(33 24) scale(.42)">' +
      flower +
      '</g></g>',
    bow: '<path fill="#cf3259" d="M23 20L10 36L16 35L19 39L24 25L29 39L32 35L38 36L25 20Z"/><path fill="#ed4d74" d="M24 18Q0 -6 4 26Q6 34 24 23Q42 34 44 26Q48 -6 24 18"/><circle cx="24" cy="21" r="6" fill="#ff97ad"/>',
    daisy:
      '<path fill="#71a766" d="M23 24Q25 2 43 5Q43 22 23 24M21 21Q14 44 4 37Q5 22 21 21"/><g transform="translate(19 19)">' +
      flower +
      '</g><g transform="translate(34 29) scale(.62)">' +
      flower +
      '</g>',
    sprout:
      '<path fill="none" stroke="#538645" stroke-width="3" d="M24 36Q19 26 24 21"/><path fill="#69a74a" d="M24 23Q4 25 4 6Q22 6 24 23"/><path fill="#94bf4c" d="M23 24Q27 6 45 9Q42 26 23 24"/>',
  }
  return '<svg viewBox="0 0 48 44" aria-hidden="true">' + images[id] + '</svg>'
}
function portrait(white) {
  const head = white
    ? 'M6 10C0 7 6 0 10 5Q16 3 22 5C27 0 32 8 26 11Q30 24 16 23Q2 24 6 10Z'
    : 'M5 13Q0 15 2 10Q4 7 9 6Q16 2 23 6Q29 7 30 11Q31 15 27 13Q29 23 16 23Q3 23 5 13Z'
  return `<svg viewBox="0 0 32 26" stroke-width="1.4"><path fill="${white ? '#fffdf8' : '#ffc45a'}" d="${head}"/><g fill="currentColor"><circle cx="11.5" cy="13" r=".44"/><circle cx="20.5" cy="13" r=".44"/><circle cx="16" cy="13" r=".67"/></g><path d="M16 14v2m-4 0q2 2 4 0q2 2 4 0"/></svg>`
}
export function studio(pets, input, action, cast, debug) {
  const get = (id) => document.getElementById(id)
  const all = (q) => [...document.querySelectorAll(q)]
  const studio = get('studio')
  const workspace = get('workspace')
  const voice = voicePlayer((t) => (get('caption').textContent = t))
  const chat = createChat(pets, voice)
  const randomSwitch = get('auto')
  let randomOn = true
  function syncRandom() {
    const idle =
      randomOn && studio.hidden && !input.pointer && !action.current && !get('about').open && !document.hidden
    if (cast.auto === idle) return
    // Only take over an automatic performance. Explicit clips, chat and
    // stories keep their choreography when the cursor moves over the page.
    if (cast.auto && studio.hidden && !action.current && busy()) stop()
    cast.auto = idle
  }
  randomSwitch.onclick = () => {
    randomOn = !randomOn
    randomSwitch.setAttribute('aria-checked', String(randomOn))
    syncRandom()
  }
  const targets = all('#targets [aria-controls="studio"]')
  const tabs = all('[data-tab]')
  const pages = all('#library > section')
  const categories = { single: ['faces', 'moves', 'sounds', 'wardrobe'], both: ['pairs', 'chats', 'stories'] }
  const last = { single: 'faces', both: 'pairs' }
  const compact = matchMedia('(max-width:840px) and (orientation:portrait)')
  const name = (p) => p.config.name
  let actor = pets[1],
    scope = 'single',
    category = 'faces'
  let closeUp = false,
    topInset = 0,
    pad = 0
  const selected = () => (scope === 'both' ? targets[2] : targets[pets.indexOf(actor)])
  const busy = () => chat.current != null || !!cast.current || pets.some((p) => p.clip !== 'idle')
  const soundOff = () => !enabled || !Number(get('voiceLevel').value)
  const listening = () => category === 'sounds' || category === 'chats'
  const items = new Map()
  for (const p of pets) voice.watch(p)

  // Only the current section can own a preview. Browsing is silent.
  function stop() {
    action.stop()
    cast.stop()
    cast.touch()
    chat.stop()
    voice.stop()
    for (const p of pets) if (p.clip !== 'idle') p.play('idle')
    updatePlaying()
  }
  function reset() {
    stop()
    input.home()
    closeUp = false
    pets.forEach((p) => p.setExpression('smile'))
    refresh()
  }
  let activeButton
  function updatePlaying() {
    const id =
      category === 'faces'
        ? actor.emotion
        : category === 'moves'
          ? actor.clip
          : category === 'pairs'
            ? cast.current
            : chat.current
    const next = items.get(category + '/' + id)
    if (activeButton !== next) {
      activeButton?.classList.remove('active')
      activeButton?.setAttribute('aria-pressed', 'false')
      next?.classList.add('active')
      next?.setAttribute('aria-pressed', 'true')
      activeButton = next
    }
    const disabled = !busy()
    if (get('stop').disabled !== disabled) get('stop').disabled = disabled
  }
  function refresh() {
    const both = scope === 'both'
    const open = !studio.hidden
    const options = category === 'settings'
    const blocked = listening() && soundOff()
    studio.dataset.kind = actor.kind
    workspace.dataset.scope = scope
    document.body.classList.toggle('edit', open)
    get('close').hidden = !open
    for (const b of targets) {
      b.setAttribute('aria-pressed', String(open && b === selected()))
      b.setAttribute('aria-expanded', String(open && b === selected()))
    }
    for (const b of tabs) {
      const id = b.dataset.tab
      b.hidden = !categories[scope].includes(id)
      b.setAttribute('aria-pressed', String(category === id))
    }
    for (const section of pages) section.hidden = section.id !== category
    const tips = {
      faces: '点选表情，安静预览',
      moves: '点选动作，播放配套音效',
      sounds: '点选叫声，听' + name(actor) + '回应',
      wardrobe: '给' + name(actor) + '搭配衣服和头饰',
      pairs: '选一个双狗动作',
      chats: '选一段对话，听它们一问一答',
      stories: '全屏播放，结束后回到这里',
      settings: '音量与场景设置',
    }
    const hint = get('hint')
    hint.querySelector('span').textContent = blocked
      ? enabled
        ? '叫声音量为零'
        : '声音已关闭'
      : category === 'moves' && !enabled
        ? '点选动作，当前已静音'
        : tips[category]
    get('undress').hidden = category !== 'wardrobe'
    get('undress').disabled = actor.wardrobe.outfit === 'none' && actor.wardrobe.accessory === 'none'
    for (const b of all('#wardrobe [data-slot]')) {
      const on = actor.wardrobe[b.dataset.slot] === b.dataset.item
      b.setAttribute('aria-pressed', String(on))
      b.classList.toggle('active', on)
    }
    get('lead').hidden = category !== 'pairs'
    get('lead').textContent = name(actor) + '先动 ⇄'
    get('lead').title = '交换发起动作的小狗'
    get('enableVoice').hidden = !blocked
    for (const b of all('[data-bark],[data-chat]')) b.disabled = soundOff()
    get('options').setAttribute('aria-pressed', String(options))
    get('focus').hidden = both
    get('focus').setAttribute('aria-pressed', String(closeUp))
    get('focus').title = closeUp ? '回到全景' : '拉近' + name(actor)
    get('focus').setAttribute('aria-label', get('focus').title)
    get('includeClips').hidden = both
    get('save').hidden = both
    get('save').textContent = '导出' + name(actor) + '的 GLB 模型 ↓'
    get('sound').setAttribute('aria-pressed', String(enabled))
    get('sound').title = enabled ? '关闭声音' : '开启声音'
    get('soundIcon').setAttribute('d', enabled ? 'M15 8q4 4 0 8M18 5q7 7 0 14' : 'm16 9 6 6m0-6-6 6')
    updatePlaying()
  }
  function openTarget(p) {
    const target = p ? 'single' : 'both'
    if (!studio.hidden && scope === target && (!p || actor === p)) return
    stop()
    if (studio.hidden && !input.canFrame) input.home()
    if (target !== scope) closeUp = false
    if (studio.hidden || scope !== target || category === 'settings') get('library').scrollTop = 0
    scope = target
    if (p) actor = p
    category = last[scope]
    cast.auto = false
    studio.hidden = false
    refresh()
  }
  function close() {
    stop()
    closeUp = false
    studio.hidden = true
    syncRandom()
    refresh()
    selected().focus({ preventScroll: true })
  }
  function tab(id) {
    if (id === category) return
    stop()
    if (id !== 'settings') last[scope] = id
    category = id
    get('library').scrollTop = 0
    refresh()
  }
  targets.forEach((b, i) => {
    const art =
      i === 2
        ? '<span class="together">' + portrait(false) + portrait(true) + '</span>'
        : portrait(pets[i].white)
    b.insertAdjacentHTML('afterbegin', art)
    b.onclick = () => openTarget(pets[i])
  })
  for (const b of tabs) {
    b.setAttribute('aria-controls', b.dataset.tab)
    b.onclick = () => tab(b.dataset.tab)
  }
  get('options').onclick = () => tab(category === 'settings' ? last[scope] : 'settings')
  get('volumes').onchange = (e) => (debug.group.visible = e.target.checked)
  get('lead').onclick = () => {
    stop()
    actor = pets.find((p) => p !== actor)
    refresh()
  }
  get('close').onclick = close
  get('stop').onclick = stop
  get('reset').onclick = reset
  get('focus').onclick = () => {
    input.home()
    closeUp = !closeUp
    refresh()
  }
  function setSound(on) {
    unlock()
    mute(!on)
    if (!on && chat.current != null) stop()
    refresh()
  }
  get('sound').onclick = () => setSound(!enabled)
  get('enableVoice').onclick = () => {
    if (!+get('voiceLevel').value) {
      get('voiceLevel').value = 65
      get('voiceLevel').oninput()
    }
    setSound(true)
  }
  for (const key of ['voiceLevel', 'effectLevel']) {
    get(key).oninput = () => {
      get(key).nextElementSibling.value = get(key).value + '%'
      voice.mix(+get('voiceLevel').value / 100, +get('effectLevel').value / 100)
      refresh()
    }
  }

  function register(button, group, id, run) {
    items.set(group + '/' + id, button)
    button.setAttribute('aria-pressed', 'false')
    button.onclick = () => {
      if (studio.hidden || category !== group) return
      stop()
      if (group !== 'faces') unlock()
      if (!input.canFrame && scope === 'both') input.home()
      run()
      updatePlaying()
    }
  }
  for (const [key, values] of [
    ['faces', expressions],
    ['moves', movements],
    ['pairs', pairs],
    ['sounds', barks],
  ]) {
    for (const [id, spec] of Object.entries(values)) {
      const b = document.createElement('button')
      if (key === 'sounds') b.dataset.bark = id
      else b.dataset.id = id
      b.innerHTML =
        key === 'faces' ? icon(id) + spec.label : key === 'sounds' ? waveform(id) + spec.label : spec[0]
      register(b, key, id, () => {
        if (key === 'faces') actor.setExpression(id)
        else if (key === 'moves') actor.play(id)
        else if (key === 'pairs') cast.pair(id, actor)
        else chat.start(id, actor)
      })
      get(key === 'sounds' ? 'barks' : key).append(b)
    }
  }

  function changeWardrobe(selection) {
    actor.wear(selection)
    refresh()
  }
  for (const [slot, group, choices] of [
    ['outfit', 'outfits', outfits],
    ['accessory', 'accessories', accessories],
  ]) {
    for (const [id, label] of Object.entries(choices)) {
      const button = document.createElement('button')
      button.dataset.slot = slot
      button.dataset.item = id
      button.innerHTML = wardrobeIcon(id) + label
      button.onclick = () => changeWardrobe({ [slot]: id })
      get(group).append(button)
    }
  }
  get('undress').onclick = () => changeWardrobe({ outfit: 'none', accessory: 'none' })

  function story(id) {
    stop()
    unlock()
    closeUp = false
    if (id === 'demo' || id === 'playtime') action.startDemo(id)
    else action.play(id)
  }
  for (const b of all('.list button')) {
    const id = b.dataset.act
    const seconds = id ? duration[id] : 5
    b.insertAdjacentHTML(
      'afterbegin',
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l12-8Z" fill="currentColor"/></svg>',
    )
    b.insertAdjacentHTML('beforeend', '<time>0:' + String(Math.round(seconds)).padStart(2, '0') + '</time>')
    if (id) b.onclick = () => story(id)
    else register(b, 'chats', b.dataset.chat, () => chat.start(b.dataset.chat))
  }
  input.story = () => story('demo')
  input.zoomOut = () => {
    if (closeUp) {
      closeUp = false
      refresh()
    }
  }
  input.select = (p) => {
    if (!studio.hidden) openTarget(p)
    else {
      actor = p
      scope = 'single'
    }
  }
  input.takeOver = () => {
    stop()
    closeUp = false
    refresh()
  }
  get('endStory').onclick = stop
  for (const b of all('[data-scene], #aboutButton')) b.addEventListener('click', stop)
  window.addEventListener('pagehide', stop)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && chat.current != null) stop()
  })
  refresh()

  get('save').onclick = async () => {
    const target = actor
    const full = get('fullClips').checked
    get('save').disabled = true
    get('save').textContent = full ? '正在生成动画片段…' : '正在导出…'
    try {
      const glb = await (full ? exportWardrobeLibrary(target) : exportGLB(target))
      const a = document.createElement('a')
      a.download = target.config.name + (full ? '-完整动画' : '') + '.glb'
      a.href = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }))
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    } catch (error) {
      console.error(error)
      get('notice').textContent = '模型导出失败，请刷新后重试'
      setTimeout(() => (get('notice').textContent = ''), 4000)
    } finally {
      get('save').disabled = false
      refresh()
    }
  }

  function togglePanel() {
    if (studio.hidden) openTarget(scope === 'single' ? actor : null)
    else close()
  }
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || get('about').open) return
    if (e.code === 'Escape') {
      if (action.current || busy()) stop()
      else if (!studio.hidden) {
        if (category === 'settings') tab(last[scope])
        else close()
      } else if (document.body.classList.contains('clean')) document.body.classList.remove('clean')
      else reset()
      return
    }
    if (e.target.matches('textarea,input:not([type=range],[type=checkbox])')) return
    if (e.code === 'KeyR') reset()
    if (e.code === 'KeyD') {
      if (action.current) stop()
      else story('demo')
    }
    if (e.code === 'KeyH') {
      if (!studio.hidden) close()
      document.body.classList.toggle('clean')
    }
    if (e.code === 'KeyE' && !action.current) {
      document.body.classList.remove('clean')
      togglePanel()
    }
  })

  return {
    voice,
    reset,
    chat,
    step(dt, camera) {
      syncRandom()
      voice.step(dt)
      const vertical = compact.matches
      const goal =
        studio.hidden || action.current
          ? 0
          : vertical
            ? innerHeight - workspace.getBoundingClientRect().top + 6
            : innerWidth - workspace.getBoundingClientRect().left + 8
      const ease = 1 - Math.exp(-16 * dt)
      pad += (goal - pad) * ease
      const top = goal && (closeUp || vertical) ? (innerWidth > 1040 ? 76 : 60) : 0
      topInset += (top - topInset) * ease
      if (action.current) pad = topInset = 0
      if (pad < 0.15) camera.clearViewOffset()
      else
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          vertical ? 0 : pad / 2,
          ((vertical ? pad : 0) - topInset) / 2,
          innerWidth,
          innerHeight,
        )
      if (!studio.hidden) updatePlaying()
      if (!goal || !input.canFrame) return
      const visibleHeight = Math.max(1, innerHeight - (vertical ? pad : 0) - topInset)
      const visibleWidth = Math.max(1, innerWidth - (vertical ? 0 : pad))
      const height = closeUp ? 3.75 : 4.88
      const width = closeUp ? 3.24 : 6.48
      return {
        at: closeUp
          ? v(actor.home.x, actor.clip === 'sit' || actor.clip === 'sleep' ? 1.28 : 1.5, 0.17)
          : v(0, 1.605, 0),
        angle: closeUp ? 0.123 : 0.213,
        height: innerHeight * Math.max(height / visibleHeight, width / visibleWidth),
        weight: Math.min(1, pad / 180),
      }
    },
  }
}
