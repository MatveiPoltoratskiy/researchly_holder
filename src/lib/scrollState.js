/**
 * Marks <html> with `is-scrolling` while the page is moving and for ~150 ms after it stops.
 * index.css pauses every continuous decorative animation under that class, and the JS-driven ones
 * (symbol swaps, the opportunities strip drift) check `isScrolling()`. Scrolling then only has to
 * paint the page, not paint it AND run a dozen animations at the same time.
 */
let scrolling = false
let timer = null

export function isScrolling() {
  return scrolling
}

export function installScrollState() {
  if (typeof window === 'undefined') return
  const root = document.documentElement
  window.addEventListener(
    'scroll',
    () => {
      if (!scrolling) {
        scrolling = true
        root.classList.add('is-scrolling')
      }
      clearTimeout(timer)
      timer = setTimeout(() => {
        scrolling = false
        root.classList.remove('is-scrolling')
      }, 150)
    },
    { passive: true, capture: true } // capture: also catches scrolling inside inner scroll containers
  )
}
