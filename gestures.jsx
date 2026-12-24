import React, { useRef, useEffect } from 'react'
export function TxButton({ onClick, actions, copy, children }) {
  const start = useRef(null),
    timer = useRef(),
    suppress = useRef(false)
  function cancel() {
    clearTimeout(timer.current)
    start.current = null
  }
  useEffect(() => cancel, [])
  return (
    <button
      className="row tx"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return
        suppress.current = false
        start.current = [e.clientX, e.clientY]
        if (copy)
          timer.current = setTimeout(() => {
            suppress.current = true
            cancel()
            copy()
          }, 550)
      }}
      onPointerMove={(e) => {
        if (!start.current) return
        const [x, y] = start.current
        if (Math.abs(e.clientX - x) > 9) clearTimeout(timer.current)
        if (Math.abs(e.clientY - y) > 18) cancel()
      }}
      onPointerCancel={cancel}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') cancel()
      }}
      onPointerUp={(e) => {
        if (start.current && e.clientX - start.current[0] < -52) {
          suppress.current = true
          actions()
        }
        cancel()
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        cancel()
        if (!suppress.current) actions()
      }}
      onClick={(e) => {
        if (!suppress.current || e.detail === 0) onClick()
        suppress.current = false
      }}
    >
      {children}
    </button>
  )
}
