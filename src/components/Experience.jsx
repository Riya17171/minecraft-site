import { forwardRef } from 'react'
import { profile } from '../data/profile.js'
import Panel from './Panel.jsx'

const Experience = forwardRef(function Experience(_, ref) {
  return (
    <Panel ref={ref} id="experience" title="The trail so far" where="Signposts along the path to the portal">
      <ol className="timeline">
        {profile.experience.map((e) => (
          <li key={e.sign}>
            <span className="mark" aria-hidden="true" />
            <div>
              <h3>{e.sign}</h3>
              <p className="role">{e.role}</p>
              <p className="when">{e.when}</p>
              <p className="mt-1 text-[14.5px] leading-snug text-white/85">{e.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
})

export default Experience
