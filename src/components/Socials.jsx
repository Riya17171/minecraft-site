import { profile } from '../data/profile.js'

// GitHub, LinkedIn, phone and email, as a column of slots on the left edge
// (desktop) or a row inside the mobile menu. Each slot names itself on hover.

const ICONS = {
  github: (
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
  ),
  linkedin: (
    <>
      <rect x="1.3" y="5.6" width="3" height="9" />
      <circle cx="2.8" cy="2.6" r="1.75" />
      <path d="M6.3 5.6h2.9v1.25c.45-.8 1.5-1.5 2.95-1.5 2.75 0 3.25 1.8 3.25 4.1v5.15h-3v-4.55c0-1.1-.05-2.45-1.5-2.45-1.5 0-1.7 1.15-1.7 2.35v4.65H6.3z" />
    </>
  ),
  phone: (
    <path d="M3.75 1.1l2.1-.5c.45-.1.9.13 1.08.55l1 2.35c.17.4.06.85-.27 1.13L6.25 5.75c.8 1.65 2.2 3.05 3.95 3.95l1.12-1.38c.28-.33.74-.44 1.13-.27l2.36 1c.42.18.65.63.55 1.08l-.5 2.1c-.1.43-.48.73-.92.73C6.9 13 3 9.1 3 2.02c0-.44.3-.82.75-.92z" />
  ),
  email: (
    <>
      <path d="M1.2 3h13.6L8 7.9z" />
      <path d="M1 5.1l7 5.05 7-5.05V13H1z" />
    </>
  ),
}

const LINKS = [
  { id: 'github', text: 'github.com/Riya17171', label: 'GitHub profile (opens in a new tab)', href: profile.github, external: true },
  { id: 'linkedin', text: 'LinkedIn profile', label: 'LinkedIn profile (opens in a new tab)', href: profile.linkedin, external: true },
  { id: 'phone', text: profile.phone.display, label: `Call ${profile.phone.display}`, href: `tel:${profile.phone.tel}` },
  { id: 'email', text: profile.email, label: `Email ${profile.email}`, href: `mailto:${profile.email}` },
]

export default function Socials({ layout = 'side' }) {
  return (
    <ul className={`socials socials-${layout}`} aria-label="Contact links">
      {LINKS.map((l) => (
        <li key={l.id}>
          <a
            href={l.href}
            aria-label={l.label}
            {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              {ICONS[l.id]}
            </svg>
            <span className="tip" aria-hidden="true">
              {l.text}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}
