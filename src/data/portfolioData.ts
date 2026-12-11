export interface EducationEntry {
  period: string;
  degree: string;
  institution: string;
  score: string;
  details?: string;
}

export interface HackathonEntry {
  event: string;
  outcome: string;
  summary: string;
}

export interface CertificationEntry {
  title: string;
  focus: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  tagline: string;
  description: string;
  problemSolved: string;
  features: string[];
  technologies: string[];
  githubUrl: string;
  liveDemoUrl?: string;
  previewImage?: string;
  previewAccent: string;
  previewKind: 'fti' | 'queuecare' | 'eventflow' | 'visualdsa' | 'portfolio';
}

export interface SkillCategory {
  id: string;
  category: string;
  items: string[];
}

export interface PortfolioData {
  profile: {
    name: string;
    initials: string;
    role: string;
    institution: string;
    location: string;
    tagline: string;
    bio: string[];
    languages: string[];
    availability: string;
  };
  contact: {
    personalEmail: string;
    collegeEmail: string;
    phone: string;
    location: string;
    githubUrl: string;
    linkedinUrl: string;
    previousPortfolioUrl: string;
  };
  education: EducationEntry[];
  entranceScores: { label: string; value: string }[];
  hackathons: HackathonEntry[];
  certifications: CertificationEntry[];
  skills: SkillCategory[];
  projects: ProjectItem[];
  resume: {
    available: boolean;
    pdfUrl: string;
    fileName: string;
    statusMessage: string;
  };
  assets: {
    wallpaperUrl: string;
    botanicalArtUrl: string;
    abstractArchArtUrl: string;
    windowGardenUrl: string;
  };
}

export const PORTFOLIO_DATA: PortfolioData = {
  profile: {
    name: 'Swapnali Mandave',
    initials: 'SM',
    role: 'B.Tech Computer Science & Engineering Student',
    institution: "MKSSS's Cummins College of Engineering for Women, Pune",
    location: 'Pune, Maharashtra, India',
    tagline:
      'Computer Engineering student exploring data structures, algorithms, and real-world full-stack applications.',
    bio: [
      'I am a Computer Science and Engineering undergraduate at MKSSS’s Cummins College of Engineering for Women, Pune, with a strong interest in programming, problem solving, and building practical software.',
      'Across coursework and hackathons, I enjoy turning ideas into responsive full-stack web applications — from hospital queue workflows and financial literacy simulations to interactive algorithm visualizers and DBMS-backed event platforms.',
      'I continuously strengthen my foundations in C, C++, Java, TypeScript, React, and core computer science while collaborating on student engineering projects.'
    ],
    languages: ['English', 'Hindi', 'Marathi'],
    availability: 'Open to internships, collaborations, and engineering projects'
  },
  contact: {
    personalEmail: 'mandaveswapnali2006@gmail.com',
    collegeEmail: 'swapnali.mandave@cumminscollege.in',
    phone: '+91 87883 04785',
    location: 'Pune, Maharashtra, India',
    githubUrl: 'https://github.com/swapnalimandave',
    linkedinUrl: 'https://www.linkedin.com/in/swapnali-mandave-436968331/',
    previousPortfolioUrl: 'https://creative-puppy-a11619.netlify.app/'
  },
  education: [
    {
      period: '2024 – Present',
      degree: 'B.Tech in Computer Science & Engineering',
      institution: "MKSSS's Cummins College of Engineering for Women, Pune",
      score: 'Sem 3 SGPA: 7.6'
    },
    {
      period: 'HSC',
      degree: 'Higher Secondary Certificate',
      institution: 'Maharashtra State Board',
      score: '79.67%'
    },
    {
      period: 'SSC',
      degree: 'Secondary School Certificate',
      institution: 'Maharashtra State Board',
      score: '95.20%'
    }
  ],
  entranceScores: [
    { label: 'MHT-CET', value: '96.51%' },
    { label: 'JEE-Mains', value: '86%' }
  ],
  hackathons: [
    {
      event: 'RIT Hackathon',
      outcome: '2nd Runner Up',
      summary: 'Secured 2nd Runner Up position in team software build.'
    },
    {
      event: 'Sparkulate Business Hackathon',
      outcome: 'Finalist',
      summary: 'Reached the finals stage with product and technical pitch.'
    },
    {
      event: 'SAGE University Hackathon',
      outcome: 'Hackathon Build',
      summary: 'Built FTI-bySTring financial literacy platform for first-time earners.'
    },
    {
      event: 'SPIT Mumbai Hackathon',
      outcome: 'Participant',
      summary: 'Competed in rapid prototyping challenge at SPIT Mumbai.'
    },
    {
      event: 'Smart India Hackathon',
      outcome: 'Participant',
      summary: 'National-level student engineering participation.'
    }
  ],
  certifications: [
    { title: 'C Language Course', focus: 'Programming Foundation' },
    { title: 'C++ Language Course', focus: 'Object-Oriented Programming' },
    { title: 'Java Language Course', focus: 'Java Programming Fundamentals' },
    { title: 'GCC TBC 30–40 English', focus: 'Technical Writing & Typing Proficiency' }
  ],
  skills: [
    {
      id: 'languages',
      category: 'Programming Languages',
      items: ['C', 'C++', 'Java', 'JavaScript', 'TypeScript', 'HTML5', 'CSS3']
    },
    {
      id: 'frontend',
      category: 'Frontend Development',
      items: ['React', 'Vite', 'Tailwind CSS', 'Responsive Web Design']
    },
    {
      id: 'backend',
      category: 'Backend Development',
      items: ['Node.js', 'Express']
    },
    {
      id: 'databases',
      category: 'Databases & Cloud',
      items: ['SQL (Basic)', 'Firebase / Firestore']
    },
    {
      id: 'cs-core',
      category: 'Core Computer Science',
      items: ['Data Structures', 'Algorithms', 'Object-Oriented Programming (OOP)', 'DBMS', 'Problem Solving']
    },
    {
      id: 'tools',
      category: 'Tools & Platforms',
      items: ['Git', 'GitHub', 'VS Code', 'Netlify', 'Gemini API']
    }
  ],
  projects: [
    {
      id: 'fti-bystring',
      name: 'FTI-bySTring',
      tagline: 'Financial literacy platform for first-time earners',
      description:
        'An interactive web platform built during the SAGE University Hackathon that simulates real-life financial scenarios and provides structured learning paths on budgeting, taxes, and investments for young professionals.',
      problemSolved:
        'First-time earners often step into full-time salaries without practical exposure to budgeting, tax deductions, or early-stage investing.',
      features: [
        'Interactive financial scenario simulations',
        'Structured learning paths on budgeting, taxes, and investing',
        'Accessible component-driven interface for guided decision practice'
      ],
      technologies: ['React', 'TypeScript', 'Vite', 'Tailwind CSS', 'Radix UI'],
      githubUrl: 'https://github.com/swapnalimandave/FTI-bySTring',
      liveDemoUrl: 'https://ftiapp.netlify.app/',
      previewImage: '/src/assets/images/project_fti_preview_1796897104589.jpg',
      previewAccent: '#6B8F71',
      previewKind: 'fti'
    },
    {
      id: 'queuecare',
      name: 'QueueCare',
      tagline: 'Smart hospital queue & appointment management system',
      description:
        'A centralized hospital queue and appointment management web platform enabling patients to book visits, obtain digital tokens, and track live queue progression while helping hospital staff monitor department flow.',
      problemSolved:
        'Traditional hospital waiting rooms suffer from long wait times, lack of queue transparency, overcrowded lobbies, and manual coordination bottlenecks.',
      features: [
        'Appointment scheduling and digital token generation',
        'Real-time queue tracking and estimated waiting time display',
        'Doctor schedule management and department-wise monitoring dashboard',
        'AI-assisted healthcare workflow support'
      ],
      technologies: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Gemini API'],
      githubUrl: 'https://github.com/swapnalimandave/QueueCare',
      liveDemoUrl: 'https://mellow-starburst-d9806a.netlify.app/',
      previewImage: '/src/assets/images/project_queuecare_preview_1796897103996.jpg',
      previewAccent: '#0E7490',
      previewKind: 'queuecare'
    },
    {
      id: 'eventflow-ai',
      name: 'EventFlow AI',
      tagline: 'Real-time event planning & DBMS management system',
      description:
        'An upgraded DBMS-backed event management platform combining client tracking, calendar organization, venue discovery, task checklists, and a Gemini-powered AI assistant to streamline event workflows.',
      problemSolved:
        'Event coordinators often lose track of client milestones, venue bookings, and operational checklists when managing events across disconnected spreadsheets.',
      features: [
        'Client management and event planning dashboard',
        'Interactive calendar organization and task checklists',
        'Venue directory and Firebase-backed persistence',
        'Gemini-powered AI event assistant for workflow automation'
      ],
      technologies: ['React', 'TypeScript', 'Tailwind CSS', 'Firebase', 'Express', 'Gemini API'],
      githubUrl: 'https://github.com/swapnalimandave/EventFlow-DBMS-project-upgraded',
      liveDemoUrl: 'https://dynamic-fox-f3676d.netlify.app/',
      previewImage: '/src/assets/images/project_eventflow_preview_1796897104387.jpg',
      previewAccent: '#9A6B77',
      previewKind: 'eventflow'
    },
    {
      id: 'visualdsa',
      name: 'VisualDSA',
      tagline: 'Learning DSA by using DSA — interactive algorithm visualizer',
      description:
        'A developer-focused full-stack visualization suite providing interactive step-by-step animations, play/pause/step controls, pseudocode references, and interview preparation resources for core data structures and algorithms.',
      problemSolved:
        'Learners struggle to build intuition for sorting, graph traversal, tree balancing, and recursion when studying static textbook diagrams alone.',
      features: [
        'Interactive visualizers for sorting, searching, graphs, trees, linked lists, and recursion',
        'Play, pause, and step-through execution controls',
        'Step-by-step code reference, pseudocode viewer, and interview question bank',
        'Node/Express execution trace API'
      ],
      technologies: ['React', 'TypeScript', 'Tailwind CSS', 'Vite', 'Node.js', 'Express'],
      githubUrl: 'https://github.com/swapnalimandave/VisualDSA-DSA-Project-',
      liveDemoUrl: 'https://eclectic-rabanadas-ca3e09.netlify.app/',
      previewAccent: '#B56576',
      previewKind: 'visualdsa'
    },
    {
      id: 'myportfolio',
      name: 'myportfolio',
      tagline: 'Personal developer portfolio & achievement showcase',
      description:
        'An interactive web portfolio highlighting technical projects, academic timeline, hackathon achievements, skills, and downloadable resume generation.',
      problemSolved:
        'Brings projects, academic history, hackathons, and contact channels together in one accessible showcase for internships and collaborations.',
      features: [
        'Interactive project showcase and education timeline',
        'Hackathon and technical skills presentation',
        'Client-side PDF export support with jsPDF and html2canvas',
        'Responsive multi-device layout deployed on Netlify'
      ],
      technologies: ['React', 'TypeScript', 'CSS3', 'Vite', 'jsPDF', 'Netlify'],
      githubUrl: 'https://github.com/swapnalimandave/myportfolio',
      liveDemoUrl: 'https://spectacular-semolina-c9ffbd.netlify.app/',
      previewAccent: '#C47F95',
      previewKind: 'portfolio'
    }
  ],
  resume: {
    available: false,
    pdfUrl: '',
    fileName: 'Swapnali_Mandave_Resume.pdf',
    statusMessage:
      'The PDF viewer and download integration are ready. Once your latest resume PDF is placed in public/resume/Swapnali_Mandave_Resume.pdf and linked in portfolioData.ts, it will render and download here directly.'
  },
  assets: {
    wallpaperUrl: '/src/assets/images/blush_wallpaper_1796897101637.jpg',
    botanicalArtUrl: '/src/assets/images/art_botanical_triptych_1796996152187.jpg',
    abstractArchArtUrl: '/src/assets/images/art_abstract_arch_1796996150888.jpg',
    windowGardenUrl: '/src/assets/images/window_garden_scenery_1796996154694.jpg'
  }
};
