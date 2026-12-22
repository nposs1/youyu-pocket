// On mobile the keyboard can shrink or pan the visual viewport without
// changing the layout viewport. Keep the modal and its actions in view.
export function bindViewport(dialog, win = window) {
  const viewport = win.visualViewport
  let frame, previous = null
  function update() {
    frame = null
    const input = dialog.ownerDocument.activeElement
    const editing = dialog.contains(input) && input.matches('input:not([type=file]),textarea,select')
    const height = Math.floor(viewport?.height || win.innerHeight)
    const offset = Math.max(0, viewport?.offsetTop || 0)
    const compact = (viewport?.width || win.innerWidth) <= 1000
    // Let the user pan and zoom when reading magnified content.
    if (!compact || (viewport?.scale || 1) > 1.1 || height <= 0) {
      dialog.removeAttribute('data-mobile')
      dialog.removeAttribute('data-editing')
      previous = null
      return
    }
    dialog.dataset.mobile = ''
    dialog.toggleAttribute('data-editing', editing)
    dialog.style.setProperty('--visible-center', Math.round(offset + height/2) + 'px')
    dialog.style.setProperty('--visible-height', Math.max(1, height - 16) + 'px')
    const resized = !previous || previous.height!==height || previous.offset!==offset || previous.input!==input
    previous = {height, offset, input}
    if (!editing || !resized) return

    const bounds = dialog.getBoundingClientRect()
    const field = input.getBoundingClientRect()
    const actions = dialog.querySelector('form .actions')
    const reserve = actions ? actions.getBoundingClientRect().height : 0
    const top = Math.max(offset, bounds.top) + 12
    const bottom = Math.min(offset + height, bounds.bottom) - reserve - 12
    if (bottom <= top) return
    if (field.bottom > bottom) dialog.scrollTop += field.bottom - bottom
    else if (field.top < top) dialog.scrollTop -= top - field.top
  }

  const schedule = () => {
    if (frame != null) return
    if (win.requestAnimationFrame) frame = win.requestAnimationFrame(update)
    else update()
  }
  const events = [[win,'resize'],[viewport,'resize'],[viewport,'scroll'],[dialog,'focusin'],[dialog,'focusout']]
  events.forEach(([el,type])=>el?.addEventListener(type,schedule))
  update()
  return () => {
    events.forEach(([el,type])=>el?.removeEventListener(type,schedule))
    if (frame != null) win.cancelAnimationFrame(frame)
  }
}
