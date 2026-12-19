import { forwardRef, useEffect, useRef, useState } from 'react'
import { profile } from '../data/profile.js'
import Panel from './Panel.jsx'
import PixelButton from './PixelButton.jsx'

const surge = () => window.dispatchEvent(new CustomEvent('portal-surge'))

const Contact = forwardRef(function Contact(_, ref) {
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')
  const messageRef = useRef()

  // clicking the portal in the world jumps to the message box
  useEffect(() => {
    const onActivate = () => {
      surge()
      messageRef.current?.focus()
    }
    window.addEventListener('portal-activate', onActivate)
    return () => window.removeEventListener('portal-activate', onActivate)
  }, [])

  const onSubmit = (e) => {
    e.preventDefault()
    if (!message.trim()) {
      setStatus('Write a message first.')
      messageRef.current?.focus()
      return
    }
    const subject = encodeURIComponent(`Hello from ${name.trim() || 'your portfolio'}`)
    const body = encodeURIComponent(`${message.trim()}\n\n${name.trim() ? `— ${name.trim()}` : ''}`)
    surge()
    window.location.href = `mailto:${profile.email}?subject=${subject}&body=${body}`
    setStatus(`Your email app should open with the message ready. If it doesn’t, write to ${profile.email}.`)
  }

  return (
    <Panel ref={ref} id="contact" title={profile.contact.heading} where="The portal at the end of the trail">
      <p className="lede">{profile.contact.body}</p>
      <form onSubmit={onSubmit} noValidate>
        <div className="field">
          <label htmlFor="c-name">Your name</label>
          <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor="c-msg">Message</label>
          <textarea id="c-msg" ref={messageRef} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
        </div>
        <PixelButton type="submit" className="small">
          Send through the portal
        </PixelButton>
        <p className="status" role="status" aria-live="polite">
          {status}
        </p>
      </form>
      <div className="mt-2 flex flex-wrap gap-2.5">
        <PixelButton className="small" href={`mailto:${profile.email}`} onClick={surge}>
          Email me
        </PixelButton>
        <PixelButton className="small" href={profile.github}>
          GitHub
        </PixelButton>
      </div>
    </Panel>
  )
})

export default Contact
