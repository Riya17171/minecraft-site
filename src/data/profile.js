// Everything a visitor reads. Edit this file to change the site's text.

export const profile = {
  brand: 'MINECRAFT',
  name: 'Riya Aggarwal',
  handle: 'riya17171',
  intro: "I'm Riya. I build backends that keep running when servers fail, and 3D worlds you can walk into.",
  email: 'riya81aggarwal@gmail.com',
  github: 'https://github.com/Riya17171',

  about: {
    heading: 'Hi, I’m Riya',
    body: [
      'I study Computer Science at BITS Pilani and I like the parts of software that have to keep working: databases, consensus, and the servers behind a checkout.',
      'I co-founded Postro.in, where I build the storefront. On the side I make 3D sites for brands, like the ring builder in this world’s workshop.',
      'Right now I’m going deep on distributed systems, on the way to AI infrastructure.',
    ],
    skills: ['Java', 'TypeScript', 'React', 'Node.js', 'Next.js', 'Python', 'PostgreSQL', 'Redis', 'three.js', 'Raft'],
  },

  projects: [
    {
      id: 'raftis',
      name: 'Raftis',
      tagline: 'A Redis-compatible database that keeps your data when machines crash.',
      body: 'Plain Java 21 with no frameworks. Nodes agree on every write with Raft, and I test it by killing and freezing real processes while a linearizability checker watches the results.',
      facts: ['68 Redis commands', '~96,000 linearizable reads/s (3 nodes, one Mac)', 'Leader failover in 171–264 ms'],
      stack: 'Java 21 · Raft · Gradle',
      link: { label: 'View on GitHub', href: 'https://github.com/Riya17171/raftis' },
      place: 'Five towers, one leader: the light running between them is the heartbeat.',
    },
    {
      id: 'pramaan',
      name: 'Pramaan',
      tagline: 'An assistant that only answers from a business’s own documents.',
      body: 'It quotes the exact passage it used, says “I don’t know” when the answer isn’t there, and sends that question to the owner. A check in code rejects any answer whose citations or numbers don’t match the source.',
      facts: ['Cites the exact passage', 'Answers in Hinglish', 'Unanswered questions go to the owner'],
      stack: 'Next.js · PostgreSQL · Claude',
      link: null,
      note: 'Private repo. Demo on request.',
      place: 'The archive: nothing leaves it without a source.',
    },
    {
      id: 'hisaab',
      name: 'Hisaab',
      tagline: 'Turns purchase invoices into TallyPrime entries for CA firms.',
      body: 'AI reads each invoice, then plain code checks the GSTIN, the totals and the tax split. A person approves it, and it exports straight to Tally.',
      facts: ['Checks GSTIN, totals and tax split', 'A person approves every entry', 'Built for TallyPrime import'],
      stack: 'Next.js · FastAPI · PostgreSQL · OCR',
      link: null,
      note: 'In progress.',
      place: 'The counting house, where every entry is checked twice.',
    },
    {
      id: 'lumen',
      name: 'Lumen ring atelier',
      tagline: 'A ring builder with real jewellery lighting and webcam try-on.',
      body: 'Ten ring styles, a path-traced photo mode, and a try-on that tracks your hand through the camera so the ring sits on your finger.',
      facts: ['10 ring styles', 'Path-traced photo mode', 'Hand-tracked try-on'],
      stack: 'three.js · React · MediaPipe',
      link: { label: 'Open the live site', href: 'https://ring-atelier-gules.vercel.app' },
      place: 'The workshop, with its ring floating over the forge.',
    },
  ],

  experience: [
    {
      sign: 'BITS Pilani',
      role: 'B.Sc. Computer Science',
      when: 'Graduating 2029',
      body: 'Studying computer science while building the systems I read about.',
    },
    {
      sign: 'Postro.in',
      role: 'Co-founder and front-end developer',
      when: 'Aug 2025 – now',
      body: 'Building the storefront of a live e-commerce site with React, Node, MySQL and Redis.',
    },
    {
      sign: 'GSSoC 2026',
      role: 'Open-source contributor',
      when: '2026',
      body: 'Contributed to open-source projects in GirlScript Summer of Code.',
    },
    {
      sign: 'Freelance 3D',
      role: '3D web developer',
      when: '2026',
      body: 'Product builders and cinematic scroll sites in three.js for brands. Lumen was the first.',
    },
  ],

  contact: {
    heading: 'Step through the portal',
    body: 'I’m looking for backend and infrastructure internships, and I take on 3D web projects. Send me a note.',
  },
}
