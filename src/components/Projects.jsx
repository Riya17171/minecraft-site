import { forwardRef } from 'react'
import { profile } from '../data/profile.js'
import Panel from './Panel.jsx'
import PixelButton from './PixelButton.jsx'

// One panel per project; the camera visits each structure in turn.
const Projects = forwardRef(function Projects({ projectId }, ref) {
  const index = profile.projects.findIndex((p) => p.id === projectId)
  const p = profile.projects[index]
  if (!p) return null
  return (
    <Panel
      ref={ref}
      id={`proj-${p.id}`}
      title={p.name}
      where={`Project ${index + 1} of ${profile.projects.length}`}
      actions={
        p.link ? (
          <PixelButton className="small" href={p.link.href}>
            {p.link.label}
          </PixelButton>
        ) : null
      }
    >
      <p className="lede">{p.tagline}</p>
      <p>{p.body}</p>
      <ul className="facts">
        {p.facts.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <p className="stack">{p.stack}</p>
      {p.note && <p className="stack">{p.note}</p>}
      <p>
        <em>{p.place}</em>
      </p>
    </Panel>
  )
})

export default Projects
