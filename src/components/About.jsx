import { forwardRef } from 'react'
import { profile } from '../data/profile.js'
import Panel from './Panel.jsx'

const About = forwardRef(function About(_, ref) {
  const a = profile.about
  return (
    <Panel ref={ref} id="about" title={a.heading} where="The cottage by the lake">
      <p className="lede">{a.body[0]}</p>
      {a.body.slice(1).map((t) => (
        <p key={t}>{t}</p>
      ))}
      <ul className="slots" aria-label="Tools I work with">
        {a.skills.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </Panel>
  )
})

export default About
