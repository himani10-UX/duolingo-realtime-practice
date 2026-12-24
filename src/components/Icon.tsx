import type { Kind } from '../types'

const shapes = {
  Film: <><rect x="2" y="6" width="13" height="12" rx="3" /><path d="m16 11 5-3.5v9L16 13z" /></>,
  Book: <path d="M3 5c3-1 6-.5 8 1v14c-2-1.500-5-2-8-1zM21 5c-3-1-6-.5-8 1v14c2-1.500 5-2 8-1z" />,
  Star: <path d="m12 2.500 2.900 6 6.600.9-4.800 4.600 1.200 6.500-5.900-3.200-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.9z" />,
  // A ticket with a star: something you go to on a certain day.
  Ticket: <path fillRule="evenodd" d="M4 4.500h16a2 2 0 0 1 2 2v2.700a3 3 0 0 0 0 5.600v2.700a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2.700a3 3 0 0 0 0-5.600V6.500a2 2 0 0 1 2-2zm8 3-1.400 2.800-3.100.5 2.200 2.200-.5 3.100 2.800-1.500 2.800 1.500-.5-3.100 2.200-2.200-3.100-.5z" />,
  // A round cup on a saucer, with steam.
  Coffee: <><path d="M4 9h13v3.500A5.500 5.500 0 0 1 11.500 18h-2A5.500 5.500 0 0 1 4 12.500z" /><path d="M17 10.500h1a2 2 0 0 1 0 4h-1.500" fill="none" stroke="currentColor" strokeWidth="2.200" /><rect x="2" y="19.500" width="18" height="2.800" rx="1.400" /><path d="M8 6.500c-1.200-1.500 1-2.500 0-4M12.500 6.500c-1.200-1.500 1-2.500 0-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>,
  Check: <path d="m5 13 4.500 4.500L19 7" fill="none" stroke="currentColor" strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" />,
  People: <><circle cx="8" cy="8" r="4" /><circle cx="17" cy="9" r="3" /><path d="M1 20c0-4 3-6.500 7-6.500s7 2.500 7 6.500zM16.500 20c0-2.500-.7-4.500-2-6 4-1.500 8.500.5 8.500 6z" /></>,
  Headphones: <><path d="M4 15v-2a8 8 0 0 1 16 0v2" fill="none" stroke="currentColor" strokeWidth="3" /><rect x="2.500" y="13" width="6" height="8" rx="2.500" /><rect x="15.500" y="13" width="6" height="8" rx="2.500" /></>,
  Dumbbell: <g transform="rotate(-30 12 12)"><rect x="7" y="10.500" width="10" height="3" /><rect x="4.500" y="5" width="4.500" height="14" rx="2" /><rect x="15" y="5" width="4.500" height="14" rx="2" /><rect x="1" y="7.500" width="4" height="9" rx="1.800" /><rect x="19" y="7.500" width="4" height="9" rx="1.800" /></g>,
  Repeat: <><path d="M4.500 11V9.500a3 3 0 0 1 3-3H17M19.500 13v1.500a3 3 0 0 1-3 3H7" fill="none" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" /><path d="M16 2.800v7.400l5-3.700zM8 13.800v7.400l-5-3.700z" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" /></>,
  Route: <><circle cx="5.500" cy="18.500" r="3.500" /><path fillRule="evenodd" d="M17.500 1.500a5 5 0 0 1 5 5c0 3-3 5-5 7-2-2-5-4-5-7a5 5 0 0 1 5-5zm0 3.200a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z" /><path d="M10 18.500h6.500a2.500 2.500 0 0 0 0-5H9a2.500 2.500 0 0 1 0-5h1" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" /></>,
  Lock: <><rect x="4" y="10" width="16" height="11" rx="3" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="3" /></>,
  Notes: <><rect x="5" y="3" width="16" height="18" rx="3" /><path d="M2.500 8h4M2.500 12h4M2.500 16h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="M10 9h7M10 13h7" stroke="var(--green)" strokeWidth="2" strokeLinecap="round" /></>,
  Flame: <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1-5 2-6 .5 1.500 1.500 2 2.500 2C11 7 11 4 12 2z" />,
  Close: <path d="m5 5 14 14M19 5 5 19" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" />,
  Plus: <path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />,
  Moon: <path d="M10 2.500a9.800 9.800 0 1 0 11.500 12.700A8.500 8.500 0 0 1 10 2.500z" />,
  Sun: <><circle cx="12" cy="12" r="5" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.300 1.300M17.700 17.700 19 19M19 5l-1.300 1.300M6.300 17.700 5 19" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" /></>,
  Clock: <><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="3" /><path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></>,
  Pin: <path fillRule="evenodd" d="M12 2a8 8 0 0 1 8 8c0 5-5 9-8 12-3-3-8-7-8-12a8 8 0 0 1 8-8zm0 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />,
}
export type IconName = keyof typeof shapes

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">{shapes[name]}</svg>
}

// One icon for each kind, used on pins, filters, cards and details.
export const kindIcon: Record<Kind, IconName> = { event: 'Ticket', cafe: 'Coffee', meetup: 'People' }
