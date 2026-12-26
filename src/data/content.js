export const profile = {
  name: 'Mayank Baswal',
  shortName: 'Mayank',
  role: 'Full Stack Developer',
  tagline: 'Beyond the ordinary.',
  intro:
    'Passionate about creating innovative web solutions with modern technologies. Specialized in Python, JavaScript, and building scalable applications.',
  about: [
    "I'm a passionate full-stack developer with expertise in modern web technologies. I love creating innovative solutions and have experience building various web applications and hosting services. My journey in development has led me to work on multiple projects ranging from hosting platforms to domain registry services.",
    "When I'm not coding, you'll find me exploring the latest anime series or diving deep into new programming frameworks. I believe in continuous learning and staying updated with the latest industry trends.",
  ],
  stats: [
    { value: '5+', label: 'Projects Completed' },
    { value: '37+', label: 'Anime Watched' },
    { value: '2', label: 'Active Projects' },
  ],
  email: 'contact@mayank.is-a.dev',
  github: 'https://github.com/MayankServers',
  githubStatsUser: 'LightHostingFree',
  discordUrl: 'https://discord.com/users/mayank.dev',
  discordHandle: 'mayank.dev',
  discordUserId: '1146756653505593441',
  formspree: 'https://formspree.io/f/mqalkbdv',
  siteUrl: 'https://mayank.is-a.dev',
  anime: [
    'Naruto', 'Naruto Shippuden', 'Boruto', 'Demon Slayer', 'Jujutsu Kaisen',
    'Solo Leveling', 'Dandadan', "Hell's Paradise", 'The Eminence in Shadow',
    "Wise Man's Grandchild", "Aristocrat's Otherworldly Adventure", 'Mushoku Tensei',
    'My Instant Death Ability is So Overpowered', 'The Misfit of Demon King Academy',
    'My Dress-Up Darling', 'Rent-a-Girlfriend', 'Please Put Them On, Takamine-san',
    'Alya Sometimes Hides Her Feelings in Russian', 'Sword Art Online', 'High School DxD',
    'Gachiakuta', 'That Time I Got Reincarnated as a Slime', 'Horimiya', 'Overlord',
    'Rascal Does Not Dream of Bunny Girl Senpai', 'May I Ask For One Final Thing',
    'New Saga', 'Tsukimichi: Moonlit Fantasy',
    'The Reincarnation of the Strongest Exorcist in Another World', 'KonoSuba',
    'The 100 Girlfriends Who Really, Really, Really, Really, Really Love You',
    'Lord of Mysteries', 'Gate', 'No Game No Life',
    "Can a Boy and Girl Friendship Hold Up? (No, It Can't!!)", 'Chainsaw Man',
    'Farming Life in Another World', 'Oshi no Ko',
  ],
}

export const projects = [
  {
    title: 'Free Subdomain Registry',
    status: 'Active',
    description:
      'A free subdomain registry service allowing users to register and manage their own subdomains. Built with modern web technologies for scalability and user experience.',
    tech: ['Python', 'JavaScript', 'Web Service'],
    links: [{ label: 'View on GitHub', href: 'https://github.com/is-cool-me/register', external: true }],
    featured: true,
  },
  {
    title: 'SSL Generator',
    status: 'Active',
    description:
      'Automated SSL certificate issuance and lifecycle management powered by Next.js, Prisma, ACME DNS-01, and Cloudflare DNS automation.',
    tech: ['Next.js', 'SSL/TLS', 'Cloudflare'],
    links: [{ label: 'Visit Project', href: 'https://sslgen.mayank.is-a.dev', external: true }],
    featured: true,
  },
  {
    title: 'Mayank Servers',
    status: 'Discontinued',
    description:
      'A comprehensive hosting service platform providing various server solutions and web hosting services.',
    tech: ['Web Hosting', 'Server Management'],
    domain: 'mayankservers.in',
  },
  {
    title: 'Light Hosting',
    status: 'Discontinued',
    description:
      'A lightweight hosting solution focused on providing fast and reliable web hosting services.',
    tech: ['Web Hosting', 'Performance'],
    domain: 'lighthosting.eu.org',
  },
  {
    title: 'Aorzo Hosting',
    status: 'Discontinued',
    description:
      'A professional hosting platform offering various web hosting and domain services.',
    tech: ['Web Hosting', 'Domain Services'],
    domain: 'aorzohosting.tech',
  },
  {
    title: 'iShort URL Shortener',
    status: 'Discontinued',
    description:
      'A URL shortening service that provided quick and easy link shortening capabilities for users.',
    tech: ['URL Shortener', 'Web Service'],
    domain: 'ishort.tech',
  },
]

export const skills = [
  { name: 'Python', color: '#3776AB', desc: 'Backend development, automation, and data processing' },
  { name: 'JavaScript', color: '#F7DF1E', desc: 'Frontend development, React, Node.js, and modern frameworks' },
  { name: 'HTML', color: '#E34F26', desc: 'Responsive design, modern layouts, and semantic markup' },
  { name: 'CSS', color: '#1572B6', desc: 'Modern layouts, animations, and user interfaces' },
  { name: 'React', color: '#61DAFB', desc: 'Component-driven frontend architecture' },
  { name: 'Node.js', color: '#5FA04E', desc: 'Server-side JavaScript and APIs' },
  { name: 'Next.js', color: '#FFFFFF', desc: 'Full-stack React framework (used in SSL Generator)' },
  { name: 'Cloudflare', color: '#F38020', desc: 'DNS automation and edge services' },
]

export const navLinks = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Projects', href: '#projects' },
  { label: 'Skills', href: '#skills' },
  { label: 'Contact', href: '#contact' },
]
