export interface PageMeta { path: string; title: string; description: string }

/** One source for titles and descriptions: the server injects them into HTML, the client updates them on navigation. */
export const PAGES: PageMeta[] = [
  { path: '/', title: 'AssignArt | Assignments, practical files and projects in Jodhpur', description: 'Order school and college assignments, practical files and project reports in Jodhpur. See a page-wise price before you order, then track the work to your door.' },
  { path: '/about', title: 'About AssignArt | Student academic services in Jodhpur', description: 'AssignArt is a Jodhpur-based academic documentation service for Classes 8 to 12 and college students.' },
  { path: '/services', title: 'Services | AssignArt', description: 'Assignments, homework, practical files, project files and project reports for school and college students in Jodhpur.' },
  { path: '/pricing', title: 'Pricing by work and pages | AssignArt', description: 'AssignArt prices by type of work and number of pages, never by class. Try the calculator and see the full breakdown.' },
  { path: '/how-it-works', title: 'How it works | AssignArt', description: 'Send your brief, see the price or get a quotation, and track your file until it is delivered.' },
  { path: '/school', title: 'For school students, Classes 8 to 12 | AssignArt', description: 'Homework, assignments, practical files and project files for Classes 8 to 12 in Jodhpur, priced per page.' },
  { path: '/college', title: 'For college students | AssignArt', description: 'Send your college assignment, practical file or project report brief and get a custom quotation before you pay.' },
  { path: '/order', title: 'Place an order | AssignArt', description: 'Tell us what you need, upload your reference files and choose delivery in Jodhpur.' },
  { path: '/track', title: 'Track your order | AssignArt', description: 'Check your order status, answer a quotation or pay using your order ID and mobile number.' },
  { path: '/contact', title: 'Contact AssignArt in Jodhpur', description: 'Message AssignArt on WhatsApp or send a note about your order.' },
  { path: '/faqs', title: 'Frequently asked questions | AssignArt', description: 'Answers about pricing, deadlines, payments, delivery in Jodhpur and your files.' },
  { path: '/privacy', title: 'Privacy policy | AssignArt', description: 'What AssignArt collects, why, who can see it and how to ask for it to be removed.' },
  { path: '/terms', title: 'Terms and conditions | AssignArt', description: 'The terms that apply when you order from AssignArt.' },
  { path: '/refunds', title: 'Refund and cancellation policy | AssignArt', description: 'When you can cancel an AssignArt order and how refunds are handled.' },
];
export const NOT_FOUND_META: PageMeta = { path: '', title: 'Page not found | AssignArt', description: 'This page does not exist.' };
