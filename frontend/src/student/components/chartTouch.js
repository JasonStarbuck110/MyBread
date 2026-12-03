// Callback ref for chart SVGs: once a touch drag is clearly horizontal, stop the
// browser from scrolling so pointer events keep flowing to the chart. Vertical
// drags still scroll the page. CSS `touch-action: pan-y` alone is not reliable
// on iOS Safari, which otherwise cancels the pointer and ends the inspection.
export function chartTouchRef(node) {
  if (!node) return
  let start = null
  let horizontal = null

  function onStart(event) {
    const touch = event.touches[0]
    start = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null
    horizontal = null
  }

  function onMove(event) {
    if (!start) return
    if (horizontal === null) {
      const touch = event.touches[0]
      const dx = Math.abs(touch.clientX - start.x)
      const dy = Math.abs(touch.clientY - start.y)
      if (dx + dy < 4) return
      horizontal = dx > dy
    }
    if (horizontal && event.cancelable) event.preventDefault()
  }

  node.addEventListener('touchstart', onStart, { passive: true })
  node.addEventListener('touchmove', onMove, { passive: false })
  return () => {
    node.removeEventListener('touchstart', onStart)
    node.removeEventListener('touchmove', onMove)
  }
}
