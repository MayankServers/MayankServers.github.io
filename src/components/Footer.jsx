import { Github, Mail, MessageCircle, ArrowUp } from 'lucide-react'
import { profile } from '../data/content.js'

export default function Footer() {
  const year = new Date().getFullYear()
  return (
    <footer className="relative border-t border-white/8 px-6 py-12">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 md:flex-row">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-[#8b3dff] to-[#24a8ff] font-display text-sm font-bold text-white shadow-[0_0_14px_rgba(139,61,255,0.4)]">
            M
          </span>
          <div>
            <p className="font-display text-sm font-semibold text-white">{profile.name}</p>
            <p className="text-xs text-[#c9c3e8]/55">&copy; {year} All rights reserved.</p>
          </div>
        </div>

        <p className="text-xs text-[#c9c3e8]/55">Built with passion for development and anime.</p>

        <div className="flex items-center gap-3">
          <a href={profile.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub"
            className="rounded-lg p-2 text-[#c9c3e8]/70 transition-all hover:text-white hover:shadow-[0_0_14px_rgba(139,61,255,0.35)]">
            <Github size={18} />
          </a>
          <a href={`mailto:${profile.email}`} aria-label="Email"
            className="rounded-lg p-2 text-[#c9c3e8]/70 transition-all hover:text-white hover:shadow-[0_0_14px_rgba(36,168,255,0.35)]">
            <Mail size={18} />
          </a>
          <a href={profile.discordUrl} target="_blank" rel="noopener noreferrer" aria-label="Discord"
            className="rounded-lg p-2 text-[#c9c3e8]/70 transition-all hover:text-white hover:shadow-[0_0_14px_rgba(139,61,255,0.35)]">
            <MessageCircle size={18} />
          </a>
          <a href="#home" aria-label="Back to top"
            className="glass btn-glow ml-2 flex h-10 w-10 items-center justify-center rounded-xl text-white">
            <ArrowUp size={17} />
          </a>
        </div>
      </div>
    </footer>
  )
}
