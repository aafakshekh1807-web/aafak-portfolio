/**
 * Words for each service's own page. General facts about the kind of file, not promises about price or time:
 * those come from the dashboard. `inside` is the usual order of the file; a school's own format always wins.
 */
export interface ServicePage { slug: string; heading: string; lead: string; about: string[]; inside: [string, string][]; send: string[]; faqs: { q: string; a: string }[] }

export const SERVICE_PAGES: ServicePage[] = [
  {
    slug: 'practical-file', heading: 'Practical files, from aim to conclusion',
    lead: 'Physics, Chemistry, Biology and other lab files for school and college students in Jodhpur, handwritten or printed.',
    about: ['A practical file is the written record of the experiments you did in the lab. Teachers look for the same thing every time: each experiment complete, in order, with a clean diagram and readings that match.', 'We write it up from your experiment list and your own readings, in the format your school or college follows. If you only have the list, send that and tell us what is missing.'],
    inside: [['Cover and index', 'Your name, class and subject, then every experiment with its page number.'], ['Aim and apparatus', 'What the experiment sets out to find, and what was used.'], ['Theory and procedure', 'The principle and formula, then the steps in order.'], ['Diagram', 'Ray diagrams, circuits, apparatus or specimens, drawn and labelled.'], ['Observations', 'Tables, calculations and graphs from the readings you give us.'], ['Result and precautions', 'What was found, and what to be careful about.']],
    send: ['The list of experiments, or a photo of the index page', 'Your readings, if the lab work is done', 'A friend’s or last year’s file as a format sample, if you have one', 'The subject, class and submission date'],
    faqs: [{ q: 'Can the practical file be handwritten?', a: 'Yes. Choose Handwritten in the order form. You can also choose typed and printed, drawings only, or a mix.' }, { q: 'Will you make up my readings?', a: 'No. Observations should be your own from the lab. Send them with the order and we will set them out in tables and work through the calculations.' }, { q: 'How many pages does one experiment take?', a: 'It depends on the experiment and your school’s format, so check a sample file if you can. The price follows the total pages, and you can change the number before you order.' }, { q: 'Which subjects do you take?', a: 'Physics, Chemistry, Biology, Computer Science, Geography and other subjects with a practical file. If yours is unusual, order Something else and describe it.' }],
  },
  {
    slug: 'assignment', heading: 'Assignments, written out and ready to hand in',
    lead: 'School and college assignments in Jodhpur, handwritten or typed to the brief your teacher gave you.',
    about: ['An assignment usually fails on small things: a missed question, no headings, the wrong page size, a cover page left out. We work from your question paper, so every part that was asked for has its place.', 'Send your notes or the chapter as well. The answers then stay close to what was taught in your class.'],
    inside: [['Cover page', 'Name, class or course, roll number, subject and date, if your teacher wants one.'], ['Every question', 'Written out in order, each with its answer under it.'], ['Headings and points', 'Long answers broken up so they are easy to read and mark.'], ['Diagrams and tables', 'Added where the question calls for them.'], ['References', 'Listed at the end when your college asks for them.']],
    send: ['The question paper or a clear photo of the questions', 'Your notes, or the chapter name and book', 'Word limit, page size and any marking scheme', 'The submission date'],
    faqs: [{ q: 'Can I get a handwritten assignment in Jodhpur?', a: 'Yes. Pick Handwritten when you order. We deliver inside our service area, or you can collect it.' }, { q: 'Do you take college assignments?', a: 'Yes. College work is priced by quotation. Fill in the form, attach the guidelines, and you owe nothing until you accept the quotation.' }, { q: 'What if a question is unclear?', a: 'Send your class notes with the paper and say in the brief which part is unclear, so we can sort it out with you on WhatsApp.' }],
  },
  {
    slug: 'homework', heading: 'Homework help for the week it piles up',
    lead: 'Daily and holiday homework for Classes 8 to 12 in Jodhpur, laid out neatly and delivered to you.',
    about: ['Holiday homework arrives for five subjects at once, and so does everything else. Send photos of the questions for one subject or all of them, and tell us which notebook or sheet format your school wants.', 'Read through it before you submit it. The topic will come back in the exam, and your teacher may ask you about it.'],
    inside: [['Each subject on its own', 'Separate sheets or files, so nothing gets mixed up.'], ['Questions with answers', 'In the order they were set.'], ['Neat working', 'Steps shown for Maths and Science, not only the final answer.'], ['Charts and drawings', 'Maps, posters and labelled figures, if they are part of the homework.']],
    send: ['Photos of the questions or the homework sheet', 'Subject and class for each part', 'Notebook, A4 sheet or file, whichever your school asked for', 'The date school reopens or the due date'],
    faqs: [{ q: 'Do you do holiday homework?', a: 'Yes, for Classes 8 to 12. Order early if you can, because an urgent deadline can add a charge. The form shows it before you order.' }, { q: 'Can I order several subjects together?', a: 'Place one order per subject. Each then has its own price and progress, and you can put them on the same address.' }, { q: 'Does a parent need to order?', a: 'If you are under 18, please ask a parent or guardian first. The form asks you to confirm that they agree.' }],
  },
  {
    slug: 'project-file', heading: 'Project files that look finished',
    lead: 'Complete school and college project files in Jodhpur, with index, pictures, sections and binding.',
    about: ['A project file is judged as a whole, so it needs a clear topic, sections that follow from each other, and pictures that explain something. We put all of that together on your topic and in your school’s format.', 'No topic yet? Ask your teacher for the list first, or talk it over with us on WhatsApp before you order.'],
    inside: [['Cover, certificate and acknowledgement', 'The opening pages most schools ask for. Your teacher signs the certificate.'], ['Index', 'Every section with its page number.'], ['Introduction and aim', 'What the project is about and why.'], ['Main sections', 'The topic in order, with photos, charts, maps or drawings.'], ['Conclusion', 'What the project shows, in a few lines.'], ['Bibliography', 'The books and sites that were used.']],
    send: ['The topic, and anything your teacher said about it', 'Your school’s project guidelines or a sample', 'Names to print on the cover and certificate', 'Any photos or survey results of your own'],
    faqs: [{ q: 'Is binding included?', a: 'Spiral binding is an option in the order form. If it has a charge, you see it on its own line before you order.' }, { q: 'Can you make a group project?', a: 'Yes. Send every name and roll number in the special instructions. If each member needs a copy, set the number of copies in the form.' }, { q: 'What is the difference between a project file and a practical file?', a: 'A practical file records lab experiments. A project file explores one topic from introduction to conclusion.' }],
  },
  {
    slug: 'project-report', heading: 'Project reports to your college’s guidelines',
    lead: 'Typed, formatted and bound project reports for college students in Jodhpur. College work is priced after we read your brief.',
    about: ['College reports come with rules: margins, font, spacing, chapter order, reference style. Attach the guidelines and we will follow them from the first page to the last.', 'The work behind the report should be yours. Send your code, data, screenshots or field notes, and we will turn them into clear chapters, tables and figures.'],
    inside: [['Title page and certificate', 'In your college’s wording, with space for signatures.'], ['Abstract and contents', 'A short summary, then chapters, figures and tables with page numbers.'], ['Introduction and background', 'The problem, the aim and what has been done before.'], ['Method and work done', 'How you did it, with diagrams, screenshots or tables.'], ['Results and conclusion', 'What came out of it, its limits and what could come next.'], ['References and appendix', 'In the style your college uses.']],
    send: ['The college’s report format or guidelines', 'Your project files, data, code or screenshots', 'Title, course, semester and guide’s name', 'Number of copies and type of binding'],
    faqs: [{ q: 'How much does a project report cost?', a: 'It depends on the chapters, figures and formatting. Send the brief and you will get a quotation with each part priced on its own line. You owe nothing until you accept it.' }, { q: 'Can you format a report I have already written?', a: 'Yes. Attach your Word file and the guidelines, and say in the brief that you need formatting only.' }, { q: 'Should I check my college’s rules?', a: 'Yes. Follow what your college allows for outside help, and read the whole report so you can explain it in your viva.' }],
  },
];
export const servicePage = (slug: string) => SERVICE_PAGES.find((s) => s.slug === slug);
