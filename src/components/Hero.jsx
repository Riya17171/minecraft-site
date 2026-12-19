import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { runtime, useStore } from '../state/store.js'
import { goToStop, startTour } from '../state/nav.js'
import { profile } from '../data/profile.js'
import PixelButton from './PixelButton.jsx'

const chars = (s) => s.split('').map((c, i) => (
  <span key={i} className="ch">
    {c}
  </span>
))

export default function Hero() {
  const root = useRef()
  const intro = useStore((s) => s.intro)

  // hide everything until the loader hands over, then play the intro
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root)
      if (!intro) {
        gsap.set(q('[data-anim]'), { autoAlpha: 0 })
        gsap.set(q('.hello .ch, .hello .cursor'), { autoAlpha: 0 })
        return
      }
      if (runtime.reducedMotion) {
        gsap.set(q('[data-anim], .hello .ch, .hello .cursor'), { autoAlpha: 1 })
        return
      }
      const tl = gsap.timeline({ defaults: { overwrite: 'auto' } })
      gsap.set(q('[data-anim]'), { autoAlpha: 1 })
      tl.from(q('.hero-title span'), { yPercent: -70, autoAlpha: 0, duration: 0.42, ease: 'steps(5)', stagger: 0.055 })
        .from(q('.hero-sub .ch'), { autoAlpha: 0, duration: 0.01, stagger: 0.028 }, '-=0.15')
        .from(q('.hero-intro'), { autoAlpha: 0, y: 8, duration: 0.7, ease: 'power2.out' }, '-=0.3')
        .to(q('.hello .ch'), { autoAlpha: 1, duration: 0.01, stagger: 0.075 }, 0.55)
        .to(q('.hello .cursor'), { autoAlpha: 1, duration: 0.01 })
        .from(q('.menu-grid > *'), { autoAlpha: 0, y: 14, duration: 0.55, ease: 'power3.out', stagger: 0.07 }, '-=0.35')
        .from(q('.enter-world'), { autoAlpha: 0, y: -6, duration: 0.6, ease: 'power2.out' }, '-=0.2')
    }, root)
    return () => ctx.revert()
  }, [intro])

  return (
    <section ref={root} className="hero" aria-label="Main menu">
      <div className="absolute left-1/2 top-[13vh] flex -translate-x-1/2 flex-col items-center text-center md:top-[14.5vh]">
        <h1 className="hero-title" data-anim>
          {profile.brand.split('').map((c, i) => (
            <span key={i}>{c}</span>
          ))}
        </h1>
        <p className="hero-sub mt-[1.1vw]" data-anim>
          {chars('inspired personal website')}
        </p>
        <p className="hero-intro mt-[1.4vw] px-6" data-anim>
          {profile.intro}
        </p>
      </div>

      <div className="absolute inset-x-5 bottom-[13vh] md:inset-x-auto md:bottom-auto md:left-[8vw] md:top-[45vh]">
        <p className="hello" aria-label="Hello World">
          <span aria-hidden="true">
            {chars('Hello')}
            <br />
            {chars('World')}
            <span className="cursor">_</span>
          </span>
        </p>
        <div className="menu-grid hero-interactive mt-[clamp(18px,3.4vh,40px)] grid grid-cols-2 gap-[clamp(8px,0.75vw,12px)] md:w-[clamp(360px,25vw,450px)]">
          <PixelButton onClick={() => goToStop('about')}>About Me</PixelButton>
          <PixelButton onClick={() => goToStop('proj-raftis')}>My Projects</PixelButton>
          <PixelButton onClick={startTour} title="Take a guided flight through the whole world">
            Explore
          </PixelButton>
          <PixelButton onClick={() => goToStop('contact')}>Contact</PixelButton>
        </div>
      </div>

      <div className="hero-interactive absolute bottom-[2.2vh] left-1/2 -translate-x-1/2">
        <button className="enter-world" onClick={() => goToStop('about')}>
          Enter world
          <svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true">
            <path d="M1 1l8 7 8-7" fill="none" stroke="#fff" strokeWidth="2" />
          </svg>
        </button>
      </div>
    </section>
  )
}
