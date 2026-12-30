import { Github, Mail, MessageCircle, ArrowUp } from 'lucide-react'
import { profile } from '../data/content.js'

export default function Footer() {
  const year = new Date().getFullYear()
  return (
    <footer className="relative z-10 border-t border-white/10 bg-[#0d1524]/70 px-6 py-10 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-5 md:flex-row">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#ff7a59] to-[#ffd180] font-display text-sm font-bold text-[#101829]">
            M
          </span>
          <div>
            <p className="font-display text-sm font-semibold text-white">{profile.name}</p>
            <p className="text-xs text-[#d7e5f8]/55">&copy; {year} Shinkai Dusk Edition · All rights reserved.</p>
          </div>
        </div>

        <p className="font-mono text-[11px] tracking-wider text-[#d7e5f8]/50">
          Crafted with Three.js, React &amp; {profile.anime.length} watched anime.
        </p>

        <div className="flex items-center gap-2.5">
          <a
            href={profile.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="rounded-lg p-2 text-[#d7e5f8]/70 transition-all hover:bg-white/8 hover:text-[#ffd180]"
          >
            <Github size={17} />
          </a>
          <a
            href={`mailto:${profile.email}`}
            aria-label="Email"
            className="rounded-lg p-2 text-[#d7e5f8]/70 transition-all hover:bg-white/8 hover:text-[#67d5ff]"
          >
            <Mail size={17} />
          </a>
          <a
            href={profile.discordUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Discord"
            className="rounded-lg p-2 text-[#d7e5f8]/70 transition-all hover:bg-white/8 hover:text-[#ff7a59]"
          >
            <MessageCircle size={17} />
          </a>
          <a
            href="#home"
            aria-label="Back to top"
            className="glass btn-glow ml-1 flex h-9 w-9 items-center justify-center rounded-xl text-white hover:border-[#ff7a59]/50"
          >
            <ArrowUp size={16} />
          </a>
        </div>
      </div>
    </footer>
  )
}
