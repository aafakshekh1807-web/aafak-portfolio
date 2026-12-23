/**
 * Free guides for students who make the file themselves. They bring people from search, so they have to be useful
 * on their own. Only common practice goes in here: formats differ, and each guide says the school's comes first.
 */
export interface GuideBlock { h: string; p?: string[]; steps?: [string, string][]; list?: string[]; /** `page` looks like a printed sheet, `note` is text to copy. */ sample?: { kind: 'page' | 'note'; label: string; lines: string[] } }
export interface Guide { slug: string; service: string; name: string; heading: string; lead: string; teaser: string; updated: string; blocks: GuideBlock[]; faqs: { q: string; a: string }[] }

export const GUIDES: Guide[] = [
  {
    slug: 'practical-file-format', service: 'practical-file', name: 'Practical file format', updated: '2026-12-23',
    heading: 'How to make a practical file', teaser: 'Page order, what each experiment needs, and the index.',
    lead: 'The order of the pages, what goes on each one, and the small things teachers check first.',
    blocks: [
      { h: 'The order of the pages', p: ['Most schools want the same order. If yours gave you a format, follow that one.'], steps: [['Cover page', 'School, subject, your name, class, roll number and session.'], ['Certificate', 'A few lines saying you did the work. Leave space for your teacher’s signature and the date.'], ['Acknowledgement', 'Optional in many schools. Three or four lines are enough.'], ['Index', 'Every experiment with its page number, date and a column for the teacher’s signature.'], ['Experiments', 'Each one starts on a new page.'], ['Activities and project', 'At the end, if your subject has them.']] },
      { h: 'What to write in each experiment', steps: [['Aim', 'One sentence. Start with “To find”, “To study” or “To verify”.'], ['Apparatus', 'Everything that was used, with ranges for meters and sizes for glassware.'], ['Theory', 'The principle and the formula, with each symbol explained.'], ['Diagram', 'On the plain side, in pencil, labelled on the right.'], ['Procedure', 'Numbered steps in the past tense.'], ['Observations', 'Your own readings in a table, with units in the headings.'], ['Calculations and graph', 'One full sample calculation. Label both axes and write the scale.'], ['Result', 'The answer with its unit, and what it was expected to be.'], ['Precautions', 'Three or four that apply to this experiment, not to every experiment.']] },
      { h: 'A sample index', p: ['Fill in the page numbers last, when nothing will move any more.'], sample: { kind: 'page', label: 'Index', lines: ['No. | Experiment | Page | Date | Sign', '1 | Resistance of a wire by Ohm’s law | 1 | |', '2 | Angle of minimum deviation of a prism | 5 | |', '3 | Focal length of a convex lens | 9 | |', '4 | I–V curve of a p–n junction diode | 13 | |'] } },
      { h: 'How many experiments do you need?', p: ['Your teacher’s list decides. Boards set a minimum in each subject’s syllabus, and it can change from one year to the next, so check the current syllabus on your board’s website instead of an old file.', 'Count activities separately from experiments. Many syllabuses ask for both.'] },
      { h: 'Before you hand it in', list: ['Page numbers in the index match the pages', 'Every table has units', 'Diagrams are labelled and in pencil', 'Graphs have a title, a scale and both axes named', 'Your name and roll number are on the cover', 'Pages are in order before you bind them'] },
    ],
    faqs: [
      { q: 'Should a practical file be handwritten?', a: 'Many schools ask for handwriting, and some accept print for Computer Science. Ask your teacher before you start.' },
      { q: 'Which side do diagrams go on?', a: 'In a practical notebook with one plain side, diagrams, tables and graphs go on the plain side and the written part goes on the ruled side.' },
      { q: 'Can I copy readings from a friend?', a: 'No. Use your own. If a reading looks wrong, repeat the experiment or ask your teacher. In the viva you may be asked how you got it.' },
    ],
  },
  {
    slug: 'assignment-front-page', service: 'assignment', name: 'Assignment front page', updated: '2026-12-23',
    heading: 'What to write on an assignment front page', teaser: 'A clean example for school and one for college.',
    lead: 'A front page has one job: your teacher should know in two seconds whose work it is and what it is about.',
    blocks: [
      { h: 'What to include', list: ['Name of your school or college', 'The word “Assignment” and its number, if there is one', 'Subject, with the subject code in college', 'Topic or title', 'Your name, class or course, section and roll number', 'Your teacher’s name', 'Date of submission'] },
      { h: 'Example for school', sample: { kind: 'page', label: 'School front page', lines: ['^Name of your school', '^Session 2026–27', '#Assignment', '^Subject: Economics', '^Topic: Money and Credit', 'Submitted by | Submitted to', 'Your name | Teacher’s name', 'Class 10 B, Roll no. 21 | Economics teacher'] } },
      { h: 'Example for college', sample: { kind: 'page', label: 'College front page', lines: ['^Name of your college', '^Department of Computer Science', '#Assignment 2', '^Subject: Database Management Systems (subject code)', '^Topic: Normalisation up to 3NF', 'Submitted by | Submitted to', 'Your name | Teacher’s name', 'BCA, Semester 3 | Assistant Professor', 'Roll no. or enrolment no. | Date of submission'] } },
      { h: 'How to lay it out', steps: [['Keep the centre for the title', 'It should be the largest thing on the page.'], ['Leave wide margins', 'About an inch on each side, and more on the left if it will be bound.'], ['Use one or two colours', 'A neat border is enough. Glitter and stickers get in the way.'], ['Put details at the bottom', 'Your name on the left, your teacher’s on the right.'], ['Check the spelling of names', 'Your teacher will notice theirs first.']] },
      { h: 'Handwritten or printed?', p: ['Match the rest of the assignment. A printed front page on a handwritten assignment is fine in most schools, but ask if you are not sure.'] },
    ],
    faqs: [
      { q: 'Does the front page count as a page?', a: 'Usually not. Page 1 is the first page of answers. If your college has a page limit, check whether it includes the front page.' },
      { q: 'Should I decorate the front page?', a: 'For younger classes a drawing about the topic is welcome. For Class 11, 12 and college, keep it plain.' },
    ],
  },
  {
    slug: 'project-file-format', service: 'project-file', name: 'School project file format', updated: '2026-12-23',
    heading: 'School project file: pages, certificate and acknowledgement', teaser: 'With certificate and acknowledgement text you can copy.',
    lead: 'The page order for a school project, with text for the two pages everyone gets stuck on.',
    blocks: [
      { h: 'The order of the pages', steps: [['Cover page', 'Topic, subject, your name, class, roll number and school.'], ['Certificate', 'Signed by your teacher.'], ['Acknowledgement', 'Thank the people who helped.'], ['Index', 'Every section with its page number.'], ['Introduction', 'What the topic is and why you chose it.'], ['Aim or objectives', 'Two to five short points.'], ['Main content', 'Split into sections, each with a heading and a picture, table or chart that explains something.'], ['Conclusion', 'What you found, in half a page.'], ['Bibliography', 'Books, websites and people you used.']] },
      { h: 'Certificate you can copy', sample: { kind: 'note', label: 'Certificate', lines: ['This is to certify that [your name], a student of Class [class and section], Roll No. [number], has completed the project titled “[topic]” in [subject] during the session 2026–27 under my guidance.', 'The work is the student’s own and is submitted as required by the school.', 'Signature of teacher                    Signature of principal'] } },
      { h: 'Acknowledgement you can copy', p: ['Change it so that it is true for you. Name the people who really helped.'], sample: { kind: 'note', label: 'Acknowledgement', lines: ['I would like to thank my [subject] teacher, [teacher’s name], for guiding me through this project and answering my questions.', 'I am also grateful to our principal, [principal’s name], for giving us the chance to work on it, and to my parents and friends for their help.', '[Your name]', 'Class [class and section]'] } },
      { h: 'How to write the bibliography', p: ['Write down each source while you work. It is hard to remember them at the end.'], list: ['Book: writer, title, publisher, year', 'Website: name of the site, title of the page, the address, the date you opened it', 'Person: name, who they are, the date you spoke to them'] },
      { h: 'What makes a project stand out', list: ['Something of your own: a small survey, photos you took, or a visit', 'A caption under every picture that says what it shows', 'Headings in the same size and colour all the way through', 'A conclusion that answers the aim'] },
    ],
    faqs: [
      { q: 'How many pages should a school project have?', a: 'Follow the number your teacher gave. If there is none, ask, because it differs a lot by class and subject.' },
      { q: 'Is the certificate page needed?', a: 'Schools usually ask for it in Classes 11 and 12. For younger classes, check with your teacher.' },
      { q: 'What comes first, certificate or acknowledgement?', a: 'The certificate usually comes first, then the acknowledgement, then the index.' },
    ],
  },
  {
    slug: 'project-report-format', service: 'project-report', name: 'College project report format', updated: '2026-12-23',
    heading: 'College project report format, page by page', teaser: 'Page order, chapters, and formatting that saves you time.',
    lead: 'The usual order for BCA, BBA, B.Tech, M.Com and similar reports, and how to set up the document so the last night is calm.',
    blocks: [
      { h: 'Get your college’s format first', p: ['Margins, font, line spacing and even the wording of the certificate are set by your college or university. Ask your guide for the current format or a report that was accepted last year. Use what follows only where the format says nothing.'] },
      { h: 'The order of the pages', steps: [['Title page', 'Title, your name and enrolment number, course, guide, college and year.'], ['Certificate', 'From your college, and from the company if you did an internship.'], ['Declaration', 'Your signed statement that the work is yours.'], ['Acknowledgement', 'Half a page.'], ['Abstract', 'The whole project in about one page: problem, method, result.'], ['Table of contents', 'Then lists of figures and tables.'], ['Chapters', 'See the next section.'], ['References', 'In the style your college uses.'], ['Appendix', 'Long code, questionnaires or data.']] },
      { h: 'A chapter plan that works for most projects', steps: [['Introduction', 'The problem, the aim, and what is outside the project.'], ['Background', 'What others have done, and what was missing.'], ['Method or design', 'For software: requirements, diagrams, database. For business: sample, questions, how you collected data.'], ['Work done', 'What you built or found, with screenshots, tables or charts.'], ['Testing or analysis', 'How you know it works, or what the numbers say.'], ['Conclusion', 'Result, limits, and what could come next.']] },
      { h: 'Set up the document once', p: ['These four things take ten minutes at the start and save hours at the end.'], list: ['Use Heading 1, 2 and 3 styles, so the contents page builds itself', 'Insert captions for figures and tables, so their lists build themselves', 'Use section breaks: roman page numbers before Chapter 1, ordinary numbers after it', 'Keep a wider left margin for binding'] },
      { h: 'A sample contents page', sample: { kind: 'page', label: 'Contents', lines: ['Chapter | Page', 'Certificate | i', 'Declaration | ii', 'Abstract | iv', '1. Introduction | 1', '2. Background | 6', '3. System design | 12', '4. Implementation | 21', '5. Testing | 34', '6. Conclusion | 40', 'References | 42'] } },
      { h: 'Before you print', list: ['Export to PDF and check that no table is cut in half', 'Update the contents page one last time', 'Every figure is mentioned in the text', 'Names and enrolment numbers match your college ID', 'You can explain each page in the viva'] },
    ],
    faqs: [
      { q: 'How long should an abstract be?', a: 'About one page unless your college sets a word limit. Write it last.' },
      { q: 'Where do page numbers start?', a: 'Usually the pages before Chapter 1 use i, ii, iii, and Chapter 1 starts at 1. Your college format may differ.' },
      { q: 'Can someone else write my report?', a: 'The project and its results have to be yours, and most colleges ask you to sign that they are. Help with typing, layout and printing is different. Check what your college allows.' },
    ],
  },
];
export const guidePage = (slug: string) => GUIDES.find((g) => g.slug === slug);
