import { forwardRef } from 'react'
import { motion } from 'framer-motion'
import { goToStop, nextStopId, stopLabel } from '../state/nav.js'
import PixelButton from './PixelButton.jsx'

// Frosted panel that appears when the camera arrives at a location.
const Panel = forwardRef(function Panel({ id, title, where, children, actions }, ref) {
  const next = nextStopId(id)
  return (
    <motion.section
      ref={ref}
      className="panel"
      aria-labelledby={`${id}-title`}
      initial={{ opacity: 0, x: -28 }}
      animate={{ opacity: 1, x: 0, transition: { duration: 0.55, ease: [0.2, 0.8, 0.2, 1] } }}
      exit={{ opacity: 0, x: -18, transition: { duration: 0.25 } }}
    >
      <h2 id={`${id}-title`}>{title}</h2>
      {where && <p className="where">{where}</p>}
      {children}
      <div className="panel-foot">
        {actions}
        {next && (
          <PixelButton className="small" arrow="↓" onClick={() => goToStop(next)}>
            Next: {stopLabel(next)}
          </PixelButton>
        )}
      </div>
    </motion.section>
  )
})

export default Panel
