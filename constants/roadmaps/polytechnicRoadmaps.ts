export type DiplomaBranchFilter =
  | 'All'
  | 'EEE'
  | 'ECE / EIE'
  | 'Mechanical / Automobile'
  | 'Civil'
  | 'CSE / IT / CPS'
  | 'Other';

export interface BranchOpportunityRow {
  branch: string;
  filterKey: Exclude<DiplomaBranchFilter, 'All'>;
  opportunitiesToExplore: string;
  whatToLearnNow: string;
}

export interface ReferencePortalItem {
  label: string;
  url?: string;
  note?: string;
}

export interface CareerDirectionRoadmap {
  id: string;
  number: string;
  title: string;
  icon: string;
  accent: string;
  summary: string;
  branchOpportunities: BranchOpportunityRow[];
  eligibilityAndOrganizations: string;
  beforeCompletingDiploma: string;
  pathwaySteps: string[];
  pathwayText: string;
  referencePortalsText: string;
  referencePortals: ReferencePortalItem[];
}

export const DIPLOMA_BRANCH_FILTERS: { id: DiplomaBranchFilter; label: string }[] = [
  { id: 'All', label: 'All Branches' },
  { id: 'EEE', label: 'EEE' },
  { id: 'ECE / EIE', label: 'ECE / EIE' },
  { id: 'Mechanical / Automobile', label: 'Mech / Auto' },
  { id: 'Civil', label: 'Civil' },
  { id: 'CSE / IT / CPS', label: 'CSE / IT / CPS' },
  { id: 'Other', label: 'Mining / Chem / Other' },
];

export const CAREER_ROADMAPS_META = {
  title: 'Career Roadmaps',
  subtitle: 'What after Polytechnic? • Telangana student edition',
  community: 'FEEDX Polytechnic Community',
  purposeTitle: 'Purpose and navigation',
  purposeText:
    'Explore ten career directions, select your diploma branch, identify possible roles and begin preparing before graduation. Each roadmap separates opportunity areas, preparation, entry steps and reference portals.',
  importantEligibilityTitle: 'Important eligibility note',
  importantEligibilityText:
    'This is introductory editorial content, not a live vacancy list. Branch mappings are examples to investigate, not confirmed eligibility. Exact diploma title, equivalence, age, marks, experience, medical standards and recruitment rules must be checked against the current official notice. Portal addresses are starting points and have not been live-verified for this draft.',
  suggestedNavigation:
    'Roadmaps → Career sector → Diploma branch → Opportunity → Preparation steps → Official resources.',
  opportunityContentFields: [
    'Sector and sub-sector',
    'Diploma branch and exact qualification accepted',
    'Job or training title and responsibilities',
    'Skills to learn before graduation',
    'Suggested practical project',
    'Entry route and selection stages',
    'Official notification URL, publication date and last verification date',
    'Eligibility status: illustrative / verified against notice / expired',
    'Alternative route if not eligible',
  ],
  prototypeDisclaimerTitle: 'Prototype disclaimer for students',
  prototypeDisclaimerText:
    'FEEDX Career Roadmaps is currently in its prototype and testing phase. These introductory pathways help Polytechnic students explore career possibilities. They are not guarantees of eligibility, admission, recruitment or income. Always refer to the relevant official notification. Future updates are intended to introduce personalized recommendations, detailed learning resources and additional branch-specific pathways.',
  editorialChecklistTitle: 'Editorial checklist before publishing',
  editorialChecklistItems: [
    'Verify official links and exact qualification names',
    'Distinguish current vacancies from career examples',
    'Avoid claiming diploma equivalence without evidence',
    'Record notification dates',
    'Review with branch faculty',
    'Provide a feedback option for corrections',
  ],
} as const;

export const POLYTECHNIC_CAREER_ROADMAPS: CareerDirectionRoadmap[] = [
  {
    id: 'indian-railways',
    number: '01',
    title: 'Indian Railways',
    icon: 'train',
    accent: '#3B82F6',
    summary:
      'Explore South Central Railway and other railway zones through RRB recruitment. Technical work includes maintaining trains, tracks, power and signalling.',
    branchOpportunities: [
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'JE electrical; traction, power and electrical maintenance',
        whatToLearnNow: 'Machines, circuits, power systems, electrical safety',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'JE signalling and telecom where accepted',
        whatToLearnNow: 'Digital electronics, communication, instruments',
      },
      {
        branch: 'Mechanical / Automobile',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'JE mechanical, carriage and wagon, workshops',
        whatToLearnNow: 'Thermodynamics, manufacturing, drawings',
      },
      {
        branch: 'Civil',
        filterKey: 'Civil',
        opportunitiesToExplore: 'JE works, permanent way, bridges',
        whatToLearnNow: 'Surveying, structures, estimation',
      },
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'IT or signal/telecom posts only where the notified qualification matches',
        whatToLearnNow: 'Networking, databases, computer hardware',
      },
    ],
    eligibilityAndOrganizations:
      'RRB JE and other notified technical recruitment; Technician and ALP have separate qualification rules. A diploma does not automatically qualify for every trade-based post.',
    beforeCompletingDiploma:
      'Study branch subjects, mathematics, reasoning, science and general awareness; practise timed previous papers; check medical and vision standards.',
    pathwaySteps: [
      'Complete diploma',
      'Check RRB notification and exact discipline',
      'Apply',
      'Prescribed CBT stages',
      'Document verification and medical examination',
      'Appointment if selected',
    ],
    pathwayText:
      'Complete diploma → check RRB notification and exact discipline → apply → prescribed CBT stages → document verification and medical examination → appointment if selected.',
    referencePortalsText: 'rrbsecunderabad.gov.in; indianrailways.gov.in; scr.indianrailways.gov.in',
    referencePortals: [
      { label: 'rrbsecunderabad.gov.in', url: 'https://rrbsecunderabad.gov.in' },
      { label: 'indianrailways.gov.in', url: 'https://indianrailways.gov.in' },
      { label: 'scr.indianrailways.gov.in', url: 'https://scr.indianrailways.gov.in' },
    ],
  },
  {
    id: 'defence-uniformed-services',
    number: '02',
    title: 'Defence and uniformed services',
    icon: 'shield-star-outline',
    accent: '#10B981',
    summary:
      'Explore military entry, Coast Guard, civilian defence jobs and eligible police or paramilitary recruitment. Uniformed and civilian routes have different rules.',
    branchOpportunities: [
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'Air Force technical entries or Coast Guard Yantrik electrical where eligible',
        whatToLearnNow: 'Electrical machines, circuits, fitness',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'Eligible electronics and communication entries; civilian technician',
        whatToLearnNow: 'Electronics, communication, instruments',
      },
      {
        branch: 'Mechanical / Automobile',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'Yantrik mechanical or eligible equipment maintenance entries',
        whatToLearnNow: 'Machines, engines, workshop practice',
      },
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'Civilian computer support; notified technical entries',
        whatToLearnNow: 'Networking, computing, English',
      },
      {
        branch: 'Civil / other',
        filterKey: 'Other',
        opportunitiesToExplore: 'Civilian works posts; general uniformed entries if eligible',
        whatToLearnNow: 'Surveying or general aptitude, fitness',
      },
    ],
    eligibilityAndOrganizations:
      'Check Agniveer recruitment separately for Army, Navy and Air Force. Some entries require Class 10 or 12 subjects, specific diplomas, age limits or medical standards. SSC GD and police recruitment have separate rules.',
    beforeCompletingDiploma:
      'Build fitness progressively, study English, maths, reasoning and science; practise technical fundamentals and check medical requirements early.',
    pathwaySteps: [
      'Choose uniformed or civilian route',
      'Verify age, subjects and diploma',
      'Prepare written/physical tests as applicable',
      'Medical and document checks',
      'Training if selected',
    ],
    pathwayText:
      'Choose uniformed or civilian route → verify age, subjects and diploma → prepare written/physical tests as applicable → medical and document checks → training if selected.',
    referencePortalsText:
      'joinindianarmy.nic.in; joinindiannavy.gov.in; agnipathvayu.cdac.in; joinindiancoastguard.cdac.in; ssc.gov.in',
    referencePortals: [
      { label: 'joinindianarmy.nic.in', url: 'https://joinindianarmy.nic.in' },
      { label: 'joinindiannavy.gov.in', url: 'https://joinindiannavy.gov.in' },
      { label: 'agnipathvayu.cdac.in', url: 'https://agnipathvayu.cdac.in' },
      { label: 'joinindiancoastguard.cdac.in', url: 'https://joinindiancoastguard.cdac.in' },
      { label: 'ssc.gov.in', url: 'https://ssc.gov.in' },
    ],
  },
  {
    id: 'central-government-jobs',
    number: '03',
    title: 'Central Government jobs',
    icon: 'bank-outline',
    accent: '#6366F1',
    summary:
      'Explore recruitment through SSC and scientific, technical and administrative departments across India.',
    branchOpportunities: [
      {
        branch: 'Civil',
        filterKey: 'Civil',
        opportunitiesToExplore: 'SSC JE civil and notified departmental works posts',
        whatToLearnNow: 'Surveying, RCC, soil, estimation',
      },
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'SSC JE electrical and technical assistant posts',
        whatToLearnNow: 'Machines, power, measurements',
      },
      {
        branch: 'Mechanical',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'SSC JE mechanical and technical assistant posts',
        whatToLearnNow: 'Thermal, manufacturing, mechanics',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'ISRO Technical Assistant, DRDO technical posts, IB JIO technical where eligible',
        whatToLearnNow: 'Electronics, communication, instrumentation',
      },
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'Notified ISRO/DRDO computer posts or IB JIO technical where accepted',
        whatToLearnNow: 'Programming, networks, operating systems',
      },
    ],
    eligibilityAndOrganizations:
      'SSC JE is mainly civil, electrical and mechanical; some posts require experience. SSC CHSL and other general exams may require 12th or recognized equivalent; never assume a diploma is equivalent. ISRO, DRDO and IB specify exact disciplines.',
    beforeCompletingDiploma:
      'Prepare core subjects, aptitude, English, reasoning and general awareness; track recruitment calendars and practise mock tests.',
    pathwaySteps: [
      'Shortlist agencies',
      'Read detailed notification',
      'Verify qualification and experience',
      'Apply',
      'Written/skill tests as prescribed',
      'Verification',
    ],
    pathwayText:
      'Shortlist agencies → read detailed notification → verify qualification and experience → apply → written/skill tests as prescribed → verification.',
    referencePortalsText: 'ssc.gov.in; isro.gov.in; drdo.gov.in; mha.gov.in; employmentnews.gov.in',
    referencePortals: [
      { label: 'ssc.gov.in', url: 'https://ssc.gov.in' },
      { label: 'isro.gov.in', url: 'https://isro.gov.in' },
      { label: 'drdo.gov.in', url: 'https://drdo.gov.in' },
      { label: 'mha.gov.in', url: 'https://mha.gov.in' },
      { label: 'employmentnews.gov.in', url: 'https://employmentnews.gov.in' },
    ],
  },
  {
    id: 'telangana-government-jobs',
    number: '04',
    title: 'Telangana Government jobs',
    icon: 'office-building-marker-outline',
    accent: '#0EA5E9',
    summary:
      'Explore state engineering departments, utilities, transport and eligible general recruitment.',
    branchOpportunities: [
      {
        branch: 'Civil',
        filterKey: 'Civil',
        opportunitiesToExplore:
          'Assistant Engineer or other notified works posts in irrigation, roads and municipal bodies',
        whatToLearnNow: 'Survey, estimation, construction',
      },
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'Notified sub-engineer and electrical utility posts',
        whatToLearnNow: 'Power systems, machines, protection',
      },
      {
        branch: 'Mechanical / Automobile',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'Transport and mechanical maintenance posts where notified',
        whatToLearnNow: 'Engines, maintenance, workshop',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'Utility instrumentation and communication posts where notified',
        whatToLearnNow: 'Control, electronics, calibration',
      },
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'Notified computer support or technical posts',
        whatToLearnNow: 'IT support, databases, networking',
      },
    ],
    eligibilityAndOrganizations:
      'Track TGPSC, TGGENCO, TGTRANSCO, distribution utilities, TGSRTC and police recruitment. Some engineering posts require degrees; check local candidature and language rules.',
    beforeCompletingDiploma:
      'Study Telangana history, geography, economy and current affairs along with technical subjects; retain study certificates and other eligibility documents.',
    pathwaySteps: [
      'Identify department',
      'Verify diploma acceptance',
      'Prepare syllabus',
      'Apply during window',
      'Exam or skill test',
      'Verification and selection',
    ],
    pathwayText:
      'Identify department → verify diploma acceptance → prepare syllabus → apply during window → exam or skill test → verification and selection.',
    referencePortalsText:
      'tgpsc.gov.in (verify current official portal); tggenco.com; tgtransco.com; tgsrtc.telangana.gov.in',
    referencePortals: [
      { label: 'tgpsc.gov.in', url: 'https://tgpsc.gov.in', note: 'verify current official portal' },
      { label: 'tggenco.com', url: 'https://tggenco.com' },
      { label: 'tgtransco.com', url: 'https://tgtransco.com' },
      { label: 'tgsrtc.telangana.gov.in', url: 'https://tgsrtc.telangana.gov.in' },
    ],
  },
  {
    id: 'public-sector-undertakings',
    number: '05',
    title: 'Public sector undertakings (PSUs)',
    icon: 'factory',
    accent: '#F59E0B',
    summary:
      'Explore regular, fixed-term and trainee technical roles in public-sector companies. Hyderabad has aerospace, defence electronics and heavy engineering employers.',
    branchOpportunities: [
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'BHEL, NTPC, POWERGRID: electrical trainee or technical posts',
        whatToLearnNow: 'Machines, power, protection',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'ECIL, BEL, BDL: electronics testing and instrumentation',
        whatToLearnNow: 'Circuits, PCB, calibration',
      },
      {
        branch: 'Mechanical / Automobile',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'HAL, BHEL, BDL, SCCL: production and maintenance',
        whatToLearnNow: 'CAD, machining, quality',
      },
      {
        branch: 'Civil',
        filterKey: 'Civil',
        opportunitiesToExplore: 'NMDC, SCCL, NTPC: notified civil works posts',
        whatToLearnNow: 'Survey, estimation, safety',
      },
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'ECIL, BEL and other PSUs: notified computer or IT support posts',
        whatToLearnNow: 'Networking, Linux, databases',
      },
      {
        branch: 'Mining / Chemical / Metallurgy',
        filterKey: 'Other',
        opportunitiesToExplore: 'SCCL, NMDC, process industries: discipline-specific technical posts',
        whatToLearnNow: 'Mine/process safety, materials, operations',
      },
    ],
    eligibilityAndOrganizations:
      'Look for diploma engineer trainee, supervisor trainee, engineering assistant and technician posts. Titles and qualifications vary; technician posts may require ITI instead. Apprenticeships are not permanent appointments.',
    beforeCompletingDiploma:
      'Build core knowledge, drawing interpretation, safety, measurement and quality skills; complete an industry-related project.',
    pathwaySteps: [
      'Choose company and discipline',
      'Monitor careers page',
      'Check marks, age and experience',
      'Apply',
      'Test/interview as notified',
      'Joining formalities',
    ],
    pathwayText:
      'Choose company and discipline → monitor careers page → check marks, age and experience → apply → test/interview as notified → joining formalities.',
    referencePortalsText:
      'bhel.com; ecil.co.in; hal-india.co.in; bel-india.in; bdl-india.in; ntpc.co.in; powergrid.in; scclmines.com; nmdc.co.in',
    referencePortals: [
      { label: 'bhel.com', url: 'https://bhel.com' },
      { label: 'ecil.co.in', url: 'https://ecil.co.in' },
      { label: 'hal-india.co.in', url: 'https://hal-india.co.in' },
      { label: 'bel-india.in', url: 'https://bel-india.in' },
      { label: 'bdl-india.in', url: 'https://bdl-india.in' },
      { label: 'ntpc.co.in', url: 'https://ntpc.co.in' },
      { label: 'powergrid.in', url: 'https://powergrid.in' },
      { label: 'scclmines.com', url: 'https://scclmines.com' },
      { label: 'nmdc.co.in', url: 'https://nmdc.co.in' },
    ],
  },
  {
    id: 'apprenticeships-industrial-training',
    number: '06',
    title: 'Apprenticeships and industrial training',
    icon: 'tools',
    accent: '#EC4899',
    summary:
      'A practical bridge from diploma to employment. Explore technician apprenticeships through NATS and eligible trade opportunities through Apprenticeship India.',
    branchOpportunities: [
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'Electrical maintenance, panel assembly, power equipment',
        whatToLearnNow: 'Wiring diagrams, motors, safety',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'PCB testing, instrumentation, calibration',
        whatToLearnNow: 'Soldering, multimeter, sensors',
      },
      {
        branch: 'Mechanical / Automobile',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'Production, CNC, quality, vehicle service',
        whatToLearnNow: 'Drawings, metrology, workshop',
      },
      {
        branch: 'Civil',
        filterKey: 'Civil',
        opportunitiesToExplore: 'Site support, surveying, estimation',
        whatToLearnNow: 'CAD, quantity takeoff, site safety',
      },
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'IT support, networking, software testing',
        whatToLearnNow: 'Linux, troubleshooting, documentation',
      },
      {
        branch: 'Chemical / other',
        filterKey: 'Other',
        opportunitiesToExplore: 'Process operations, laboratory or quality support',
        whatToLearnNow: 'Process basics, safety, records',
      },
    ],
    eligibilityAndOrganizations:
      'Explore HAL, ECIL, BHEL, BDL, utilities and private manufacturers. Check pass-out year, prior apprenticeship, experience and stipend in each notice. Curriculum industrial training is not automatically a registered apprenticeship.',
    beforeCompletingDiploma:
      'Prepare a one-page resume, project portfolio, marksheets and identification; practise interviews and basic workplace communication.',
    pathwaySteps: [
      'Complete diploma',
      'Register on relevant portal',
      'Apply to establishment',
      'Selection and apprenticeship contract',
      'Supervised training',
      'Certificate',
      'Apply for jobs',
    ],
    pathwayText:
      'Complete diploma → register on relevant portal → apply to establishment → selection and apprenticeship contract → supervised training → certificate → apply for jobs.',
    referencePortalsText: 'nats.education.gov.in; apprenticeshipindia.gov.in; company careers pages',
    referencePortals: [
      { label: 'nats.education.gov.in', url: 'https://nats.education.gov.in' },
      { label: 'apprenticeshipindia.gov.in', url: 'https://apprenticeshipindia.gov.in' },
      { label: 'Company careers pages' },
    ],
  },
  {
    id: 'private-sector-employment',
    number: '07',
    title: 'Private sector employment',
    icon: 'briefcase-variant-outline',
    accent: '#8B5CF6',
    summary:
      'Explore Hyderabad and Telangana industries, including IT, telecom, electronics, manufacturing, construction, energy and pharmaceuticals.',
    branchOpportunities: [
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'IT support, helpdesk, junior web work, testing, network support',
        whatToLearnNow: 'Linux, Python basics, networking; build a small website or helpdesk lab',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'Telecom field technician, fibre technician, PCB testing, calibration',
        whatToLearnNow: 'Fibre basics, circuits, sensors; build a sensor project',
      },
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'Panel technician, maintenance, solar and automation support',
        whatToLearnNow: 'Motors, PLC basics, safety; build a supervised control demo',
      },
      {
        branch: 'Mechanical / Automobile',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'CNC operator, CAD technician, quality inspector, EV service',
        whatToLearnNow: 'CAD, metrology, machining; create a CAD portfolio',
      },
      {
        branch: 'Civil',
        filterKey: 'Civil',
        opportunitiesToExplore: 'Site supervisor trainee, CAD drafter, survey assistant',
        whatToLearnNow: 'AutoCAD, estimation, surveying; prepare a sample quantity sheet',
      },
      {
        branch: 'Chemical / Pharmacy / other',
        filterKey: 'Other',
        opportunitiesToExplore: 'Process or lab support, quality, production where qualified',
        whatToLearnNow: 'Safety, SOPs, documentation; practise relevant lab records',
      },
    ],
    eligibilityAndOrganizations:
      "Explore telecom operators and contractors, electronics suppliers, aerospace vendors, automobile service networks and construction firms. Industrial clusters include Balanagar, Jeedimetla, Patancheru, Cherlapally and Medchal; IT opportunities cluster around Hyderabad's technology corridor.",
    beforeCompletingDiploma:
      'Learn one employable skill deeply, complete two practical projects, prepare a resume and practise interviews. Check employer credentials, wages, shifts, safety and contract terms.',
    pathwaySteps: [
      'Select industry',
      'Build skills and portfolio',
      'Internship or trainee applications',
      'Interview/skill test',
      'Entry role',
      'Upskill toward specialist or supervisor',
    ],
    pathwayText:
      'Select industry → build skills and portfolio → internship or trainee applications → interview/skill test → entry role → upskill toward specialist or supervisor.',
    referencePortalsText:
      'ncs.gov.in; task.telangana.gov.in (check current programmes); employer careers pages',
    referencePortals: [
      { label: 'ncs.gov.in', url: 'https://ncs.gov.in' },
      { label: 'task.telangana.gov.in', url: 'https://task.telangana.gov.in', note: 'check current programmes' },
      { label: 'Employer careers pages' },
    ],
  },
  {
    id: 'higher-education',
    number: '08',
    title: 'Higher education',
    icon: 'school-outline',
    accent: '#06B6D4',
    summary:
      'Use further study to broaden eligibility and deepen engineering knowledge. TG ECET is a major lateral-entry route for eligible diploma holders.',
    branchOpportunities: [
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'Electrical or permitted allied degree branches',
        whatToLearnNow: 'Machines, circuits, maths',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'Electronics, communication or permitted allied branches',
        whatToLearnNow: 'Electronics, signals, maths',
      },
      {
        branch: 'Mechanical / Automobile',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'Mechanical or permitted allied branches',
        whatToLearnNow: 'Mechanics, thermal, maths',
      },
      {
        branch: 'Civil',
        filterKey: 'Civil',
        opportunitiesToExplore: 'Civil or permitted allied branches',
        whatToLearnNow: 'Structures, survey, maths',
      },
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'Computer-related degrees where branch mapping permits',
        whatToLearnNow: 'Programming, maths, computer fundamentals',
      },
      {
        branch: 'Other branches',
        filterKey: 'Other',
        opportunitiesToExplore: 'Check ECET paper and permitted degree mapping',
        whatToLearnNow: 'Relevant diploma subjects and entrance syllabus',
      },
    ],
    eligibilityAndOrganizations:
      'Verify current ECET eligibility, branch mapping, counselling, seat availability and fee reimbursement. Other degree routes may have different entry requirements; check recognition before paying.',
    beforeCompletingDiploma:
      'Study entrance syllabus, solve previous papers, compare colleges by labs, placements, accreditation and total cost; continue practical projects.',
    pathwaySteps: [
      'Prepare ECET',
      'Register and sit exam',
      'Rank and counselling',
      'Verify documents and select eligible college',
      'Lateral-entry degree',
      'Internships and employment',
    ],
    pathwayText:
      'Prepare ECET → register and sit exam → rank and counselling → verify documents and select eligible college → lateral-entry degree → internships and employment.',
    referencePortalsText: 'ecet.tgche.ac.in (confirm current admission cycle); tgche.ac.in; aicte-india.org',
    referencePortals: [
      { label: 'ecet.tgche.ac.in', url: 'https://ecet.tgche.ac.in', note: 'confirm current admission cycle' },
      { label: 'tgche.ac.in', url: 'https://tgche.ac.in' },
      { label: 'aicte-india.org', url: 'https://aicte-india.org' },
    ],
  },
  {
    id: 'entrepreneurship-self-employment',
    number: '09',
    title: 'Entrepreneurship and self-employment',
    icon: 'lightbulb-on-outline',
    accent: '#F97316',
    summary:
      'Start solving real problems while studying. A student can build a prototype, freelance or develop a small service business before graduation.',
    branchOpportunities: [
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'Websites, digital services, software tools',
        whatToLearnNow: 'Build a simple product for a local shop or college',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'Electronics repair, IoT monitoring, testing services',
        whatToLearnNow: 'Prototype a sensor-based solution',
      },
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'Solar or electrical services within licensing rules',
        whatToLearnNow: 'Develop a safe energy-monitoring demonstration',
      },
      {
        branch: 'Mechanical / Automobile',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'CAD, fabrication, 3D printing, service support',
        whatToLearnNow: 'Design and test a small component',
      },
      {
        branch: 'Civil',
        filterKey: 'Civil',
        opportunitiesToExplore: 'Drafting, estimation and permitted site services',
        whatToLearnNow: 'Prepare a sample drawing and cost estimate',
      },
      {
        branch: 'Other branches',
        filterKey: 'Other',
        opportunitiesToExplore: 'Branch-specific services or nontechnical business',
        whatToLearnNow: 'Interview customers and test a small offer',
      },
    ],
    eligibilityAndOrganizations:
      'Explore T-Hub, T-Works, Startup India and MSME support; participation and funding are not guaranteed. Obtain required licenses, supervision and registrations before regulated work.',
    beforeCompletingDiploma:
      'Interview potential users, learn pricing and basic accounting, build a prototype, test it, document feedback and improve. Avoid large debt before validating demand.',
    pathwaySteps: [
      'Identify problem',
      'Learn skill',
      'Build prototype',
      'Test with users',
      'First paying customer',
      'Formalize business as required',
      'Improve and scale',
    ],
    pathwayText:
      'Identify problem → learn skill → build prototype → test with users → first paying customer → formalize business as required → improve and scale.',
    referencePortalsText: 't-hub.co; tworks.telangana.gov.in; startupindia.gov.in; udyamregistration.gov.in',
    referencePortals: [
      { label: 't-hub.co', url: 'https://t-hub.co' },
      { label: 'tworks.telangana.gov.in', url: 'https://tworks.telangana.gov.in' },
      { label: 'startupindia.gov.in', url: 'https://startupindia.gov.in' },
      { label: 'udyamregistration.gov.in', url: 'https://udyamregistration.gov.in' },
    ],
  },
  {
    id: 'overseas-employment-education',
    number: '10',
    title: 'Overseas employment and education',
    icon: 'earth',
    accent: '#14B8A6',
    summary:
      'Explore international technical work or further education after developing relevant skills. Requirements vary by country and occupation.',
    branchOpportunities: [
      {
        branch: 'EEE',
        filterKey: 'EEE',
        opportunitiesToExplore: 'Electrical maintenance and industrial support',
        whatToLearnNow: 'Safety, machines, local licensing awareness',
      },
      {
        branch: 'ECE / EIE',
        filterKey: 'ECE / EIE',
        opportunitiesToExplore: 'Telecom, electronics and instrumentation support',
        whatToLearnNow: 'Fibre, testing, calibration',
      },
      {
        branch: 'Mechanical / Automobile',
        filterKey: 'Mechanical / Automobile',
        opportunitiesToExplore: 'Manufacturing, maintenance and vehicle service',
        whatToLearnNow: 'CAD, CNC, diagnostics',
      },
      {
        branch: 'Civil',
        filterKey: 'Civil',
        opportunitiesToExplore: 'Construction, surveying and drafting support',
        whatToLearnNow: 'CAD, estimation, safety',
      },
      {
        branch: 'CSE / IT / CPS',
        filterKey: 'CSE / IT / CPS',
        opportunitiesToExplore: 'IT support and networking',
        whatToLearnNow: 'English, networking, troubleshooting',
      },
      {
        branch: 'Other branches',
        filterKey: 'Other',
        opportunitiesToExplore: 'Recognized technical occupations or further study',
        whatToLearnNow: 'Relevant credentials and practical experience',
      },
    ],
    eligibilityAndOrganizations:
      'Verify qualification recognition, employer sponsorship, work visa, language requirements and licensing. Some jobs require experience or a degree. Never travel for employment on an inappropriate visa.',
    beforeCompletingDiploma:
      'Improve English, build a portfolio, obtain relevant recognized credentials and gain local experience. Check written contracts, salary, deductions and recruiter authorization.',
    pathwaySteps: [
      'Choose country and occupation',
      'Check official immigration rules',
      'Build qualifications/experience',
      'Verify employer and recruiter',
      'Secure correct visa',
      'Travel only after documentation',
    ],
    pathwayText:
      'Choose country and occupation → check official immigration rules → build qualifications/experience → verify employer and recruiter → secure correct visa → travel only after documentation.',
    referencePortalsText:
      'emigrate.gov.in; mea.gov.in; passportindia.gov.in; destination-country immigration and education portals',
    referencePortals: [
      { label: 'emigrate.gov.in', url: 'https://emigrate.gov.in' },
      { label: 'mea.gov.in', url: 'https://mea.gov.in' },
      { label: 'passportindia.gov.in', url: 'https://passportindia.gov.in' },
      { label: 'Destination-country immigration and education portals' },
    ],
  },
];

export const POLYTECHNIC_ROADMAP_BY_ID: Record<string, CareerDirectionRoadmap> =
  POLYTECHNIC_CAREER_ROADMAPS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<string, CareerDirectionRoadmap>
  );

/** Maps user profile branch text onto the matching DiplomaBranchFilter. */
export function inferDiplomaBranchFilter(branchInput?: string | null): DiplomaBranchFilter {
  const b = String(branchInput || '').trim().toLowerCase();
  if (!b) return 'All';
  if (b.includes('eee') || b.includes('electrical')) return 'EEE';
  if (b.includes('ece') || b.includes('eie') || b.includes('electronic') || b.includes('instrument')) {
    return 'ECE / EIE';
  }
  if (b.includes('mech') || b.includes('auto')) return 'Mechanical / Automobile';
  if (b.includes('civil')) return 'Civil';
  if (b.includes('cse') || b.includes('computer') || b.includes('it') || b.includes('cps') || b.includes('ai')) {
    return 'CSE / IT / CPS';
  }
  return 'Other';
}
