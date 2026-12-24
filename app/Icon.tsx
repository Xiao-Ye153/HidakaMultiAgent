const paths: Record<string, string> = {
  menu: 'M4 8h16M4 16h10', new: 'M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z', up: 'M12 19V5M6 11l6-6 6 6', plus: 'M12 5v14M5 12h14',
  chat: 'M21 11.5a8.4 8.4 0 01-12.5 7.4L3 21l2.1-5.5A8.4 8.4 0 1121 11.5z', proyek: 'M3 7h6l2 2h10v10H3z', code: 'M9 7l-5 5 5 5M15 7l5 5-5 5', artefak: 'M8 8h11v13H8zM5 16V3h11',
}

export default function Icon({ n }: { n: string }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[n]} /></svg>
}
