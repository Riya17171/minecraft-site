// Everything a visitor reads. Edit this file to change the site's text.

export const profile = {
  brand: 'MINECRAFT',
  name: 'Riya Aggarwal',
  handle: 'riya',
  intro: "I'm Riya. I build backends and databases that keep running when servers fail.",
  email: 'riya81aggarwal@gmail.com',
  github: 'https://github.com/Riya17171',
  linkedin: 'https://www.linkedin.com/in/riya-aggarwal-a09279375',
  phone: { display: '+91 78142 21759', tel: '+917814221759' },

  about: {
    heading: 'Hi, I’m Riya',
    body: [
      'I study Computer Science at BITS Pilani and I like the parts of software that have to keep working: databases, consensus, and the servers behind a checkout.',
      'I build databases from scratch and test them the way production databases are tested: kill the leader, cut the network, check every result. Lately I’ve also been building a small chat assistant that answers only from a business’s own documents.',
      'Right now I’m going deep on distributed systems, on the way to AI infrastructure.',
    ],
    skills: ['Java', 'TypeScript', 'React', 'Node.js', 'Next.js', 'Python', 'PostgreSQL', 'Redis', 'three.js', 'Raft'],
  },

  projects: [
    {
      id: 'raftis',
      name: 'Raftis',
      tagline: 'A Redis-compatible database that keeps every acknowledged write when machines crash.',
      body: 'Plain Java 21 with no frameworks. Every write is replicated with Raft and acknowledged only once a majority has it on disk, so kill -9 on the leader loses nothing. A Jepsen-style chaos test and my own linearizability checker caught all 6 bugs I planted.',
      facts: ['68 Redis commands over RESP', '~96,000 linearizable reads/s on one laptop', 'Leader failover in 171–264 ms'],
      stack: 'Java 21 · Raft · Java NIO · Prometheus · Docker',
      link: { label: 'View on GitHub', href: 'https://github.com/Riya17171/raftis' },
      place: 'Five towers, one leader: the light running between them is the heartbeat.',
    },
    {
      id: 'crdtdb',
      name: 'CRDTdb',
      tagline: 'An offline-first SQL database whose copies keep working apart and agree again.',
      body: 'Its own SQL parser, planner and executor. Peers keep working offline and converge after reconnecting, with no central server: storage is built from CRDTs ordered by Hybrid Logical Clocks, synced by anti-entropy.',
      facts: ['Own parser, planner and executor', 'BLAKE3 Merkle digest finds diverged ranges', 'Property-based and chaos tested'],
      stack: 'Rust · Tokio · Axum · CRDTs · WebSockets · Next.js',
      link: { label: 'View on GitHub', href: 'https://github.com/Riya17171/crdt-engine' },
      place: 'The white archive: every record survives, even when the roads are cut.',
    },
    {
      id: 'extrusion',
      name: 'Extrusion line monitor',
      tagline: 'Watches a cable-extrusion line and opens a work order before it breaks.',
      body: 'A collector polls a simulated line over Modbus TCP every second and stores readings in SQLite. A rolling z-score detector flags slow drift before a hard limit is hit; a critical alert opens a maintenance work order and a webhook tells the team.',
      facts: ['9 sensor tags, 4 injectable faults', 'Rolling z-score drift detection', 'FastAPI service and live dashboard'],
      stack: 'Python · FastAPI · Modbus TCP · SQLite · Webhooks',
      link: { label: 'View on GitHub', href: 'https://github.com/Riya17171/extruder-monitor' },
      place: 'The workshop by the shore, where the cable spool never stops turning.',
    },
    {
      id: 'vela',
      name: 'Vela',
      tagline: 'A full-stack fashion store: storefront, admin dashboard and API.',
      body: 'An Express REST API with authentication, an admin dashboard, and Razorpay payments verified on the server (test mode). The store runs on Vercel, the API on Render and the data on MongoDB Atlas.',
      facts: ['Storefront and admin dashboard', 'Server-verified Razorpay payments (test mode)', 'Deployed on Vercel, Render and Atlas'],
      stack: 'React · Express · MongoDB · Razorpay',
      link: { label: 'Open the live site', href: 'https://vela-black.vercel.app' },
      place: 'The shop by the water, awning out and crates ready to ship.',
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
      sign: 'GSSoC 2026',
      role: 'Open-source contributor',
      when: '2026',
      body: 'Contributed to open-source projects in GirlScript Summer of Code.',
    },
    {
      sign: 'Freelance 3D',
      role: '3D web developer',
      when: '2026',
      body: 'Product builders and cinematic scroll sites in three.js for brands.',
    },
  ],

  contact: {
    heading: 'Step through the portal',
    body: 'I’m looking for backend and infrastructure internships, and I take on 3D web projects. Send me a note.',
  },
}
