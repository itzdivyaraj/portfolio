// All the site's content.
window.SITE = {
  "github": "itzdivyaraj",
  "resume": {
    "file": "",
    "summary": "B.Tech graduate in Computer Science and Business Systems, based in Kolkata. I work in Python, C++ and FastAPI, and build apps on top of large language models using RAG, vector search and AI agents.",
    "education": [
      {
        "title": "B.Tech, Computer Science and Business Systems",
        "place": "Netaji Subhash Engineering College, Kolkata",
        "when": "October 2022 to July 2026",
        "note": "CGPA 8.03"
      }
    ],
    "certifications": [
      {
        "title": "Full stack generative and agentic AI with Python",
        "place": "Udemy",
        "link": "https://www.udemy.com/certificate/UC-cf6797fa-c56c-4f19-a740-453cf6cd2d4b/"
      },
      {
        "title": "FastAPI with GenAI and agentic AI project",
        "place": "Udemy",
        "link": "https://www.udemy.com/certificate/UC-ae19f08f-0bd9-4df2-a60a-f9dc6d7d4701/"
      }
    ]
  },
  "projects": [
    {
      "title": "Book Exchange",
      "year": "2026",
      "text": "A marketplace where students buy and sell used books, with email-verified accounts, photo listings and in-app chat.",
      "details": "The API is the only thing that touches the database. It’s covered by 47 tests that run on both SQLite and Postgres. If you open a chat that isn’t yours, you get a 404, so you can’t even learn it exists.",
      "skills": [
        "React",
        "FastAPI",
        "SQLModel",
        "Alembic",
        "PostgreSQL",
        "Cloudinary"
      ],
      "also": [
        "Python",
        "SQL",
        "Tailwind CSS",
        "Vite",
        "REST APIs",
        "pytest",
        "Git",
        "Vercel",
        "Render"
      ],
      "live": "https://book-exchange-ashy.vercel.app",
      "code": "https://github.com/itzdivyaraj/book-exchange",
      "image": "images/book-exchange-light.webp",
      "imageDark": "images/book-exchange-dark.webp",
      "pinned": true,
      "demo": "books"
    },
    {
      "title": "Workspace Coding Agent",
      "year": "",
      "text": "A coding assistant for the command line that reads, writes and edits your project files by itself.",
      "details": "The model works in a loop: pick a tool, run it, read the result, decide what’s next. It can’t leave the project folder, it stops after a set number of steps, and it’s careful about overwriting files.",
      "skills": [
        "Python",
        "Groq API",
        "LLM tool calling"
      ],
      "also": [
        "Prompt engineering",
        "AI agents"
      ],
      "live": "",
      "code": "",
      "image": "",
      "imageDark": "",
      "pinned": true,
      "demo": ""
    },
    {
      "title": "PDF Intelligence",
      "year": "",
      "text": "Ask a question about a PDF and get an answer that points to the page it came from.",
      "details": "It splits the document into chunks, turns them into embeddings and searches them by meaning in Qdrant. Page numbers travel with every chunk, so each answer can be traced back.",
      "skills": [
        "Python",
        "LangChain",
        "Qdrant",
        "Sentence Transformers",
        "Groq API"
      ],
      "also": [
        "RAG",
        "Prompt engineering"
      ],
      "live": "",
      "code": "",
      "image": "",
      "imageDark": "",
      "pinned": true,
      "demo": ""
    },
    {
      "title": "Work Done Tracker",
      "year": "2026",
      "text": "Log the hours you actually worked, half an hour at a time.",
      "details": "The first version was a small Express app in July 2025. In December 2026 it was rebuilt with FastAPI and Postgres, with private accounts, monthly history and tests on both ends. Unsaved hours survive a refresh.",
      "skills": [
        "React",
        "Tailwind CSS",
        "FastAPI",
        "PostgreSQL",
        "JWT cookies",
        "pytest"
      ],
      "also": [
        "Python",
        "SQL",
        "Vite",
        "REST APIs",
        "Git",
        "Vercel"
      ],
      "live": "https://timer-web-app-theta.vercel.app",
      "code": "https://github.com/itzdivyaraj/Timer-WebApp",
      "image": "",
      "imageDark": "",
      "pinned": true,
      "demo": "tracker"
    },
    {
      "title": "Aurelia Café",
      "year": "2026",
      "text": "A café website that becomes another café’s website by editing one file.",
      "details": "Name, colours, menu, opening hours and every section live in a single config. Change it below and watch the page follow.",
      "skills": [
        "React",
        "Vite",
        "Tailwind CSS"
      ],
      "also": [
        "JavaScript",
        "Vercel"
      ],
      "live": "https://aurelia-cafe-nu.vercel.app/",
      "code": "https://github.com/itzdivyaraj/Aurelia-Cafe",
      "image": "",
      "imageDark": "",
      "pinned": true,
      "demo": "cafe"
    },
    {
      "title": "Learning platform",
      "year": "2026",
      "text": "Teachers publish courses, students buy them, and teachers see where the class loses interest.",
      "details": "It began as the GreatStack Edemy course project, a MERN app with Clerk sign-in and Stripe payments. An analytics page shows the share of students who finish each lecture.",
      "skills": [
        "React",
        "Express",
        "MongoDB",
        "Clerk",
        "Stripe",
        "Recharts"
      ],
      "also": [
        "Node.js",
        "JavaScript",
        "Tailwind CSS",
        "Vite",
        "REST APIs"
      ],
      "live": "",
      "code": "https://github.com/itzdivyaraj/AI-enhanced-LMS",
      "image": "",
      "imageDark": "",
      "pinned": true,
      "demo": "lectures"
    },
    {
      "title": "OrionAI",
      "year": "2025",
      "text": "A chat app for a large language model that remembers every conversation.",
      "details": "Chats name themselves, answers render as formatted Markdown, and history stays in your browser. Replies come from Groq’s API.",
      "skills": [
        "React",
        "Context API",
        "Tailwind CSS",
        "Groq API"
      ],
      "also": [
        "JavaScript",
        "Vite",
        "Vercel",
        "Prompt engineering"
      ],
      "live": "https://orion-ai-gen-ai-chat-app.vercel.app",
      "code": "https://github.com/itzdivyaraj/OrionAI-GenAI-ChatApp",
      "image": "images/orion.webp",
      "imageDark": "",
      "pinned": true,
      "demo": ""
    },
    {
      "title": "Smart Todo Manager",
      "year": "2025",
      "text": "A React to-do list that moves finished tasks down and clears the day in one click.",
      "details": "",
      "skills": [
        "React",
        "Context API",
        "Tailwind CSS"
      ],
      "also": [
        "JavaScript",
        "Vite",
        "Vercel"
      ],
      "live": "https://smart-todo-manager-with-persistent.vercel.app",
      "code": "https://github.com/itzdivyaraj/Smart-Todo-Manager-with-Persistent-Storage",
      "image": "",
      "imageDark": "",
      "pinned": false,
      "demo": ""
    },
    {
      "title": "Quiz App",
      "year": "2025",
      "text": "An interactive quiz written in plain JavaScript, with no framework.",
      "details": "",
      "skills": [
        "HTML",
        "CSS",
        "JavaScript"
      ],
      "also": [],
      "live": "",
      "code": "https://github.com/itzdivyaraj/Quiz-App",
      "image": "",
      "imageDark": "",
      "pinned": false,
      "demo": ""
    },
    {
      "title": "Cart page",
      "year": "2025",
      "text": "A shopping cart that remembers what’s in it after a refresh.",
      "details": "",
      "skills": [
        "HTML",
        "CSS",
        "JavaScript"
      ],
      "also": [],
      "live": "",
      "code": "https://github.com/itzdivyaraj/Ecommerce-Cart-Page",
      "image": "",
      "imageDark": "",
      "pinned": false,
      "demo": ""
    }
  ],
  "topRepos": [
    "book-exchange",
    "Timer-WebApp",
    "OrionAI-GenAI-ChatApp",
    "Aurelia-Cafe",
    "AI-enhanced-LMS"
  ],
  "skills": {
    "Languages": [
      "Python",
      "C++",
      "JavaScript",
      "SQL",
      "HTML",
      "CSS"
    ],
    "AI": [
      "RAG",
      "AI agents",
      "LLM tool calling",
      "LangChain",
      "Qdrant",
      "Sentence Transformers",
      "Groq API",
      "Prompt engineering"
    ],
    "Back end": [
      "FastAPI",
      "REST APIs",
      "PostgreSQL",
      "SQLModel",
      "Alembic",
      "MongoDB",
      "Express",
      "Node.js"
    ],
    "Front end": [
      "React",
      "Tailwind CSS",
      "Vite"
    ],
    "Shipping": [
      "pytest",
      "Git",
      "Vercel",
      "Render"
    ],
    "Foundations": [
      "Data structures and algorithms",
      "OOP",
      "DBMS"
    ]
  },
  "skillProof": {
    "C++": [
      {
        "label": "LeetCode",
        "link": "https://leetcode.com/u/itzdivyaraj/"
      }
    ],
    "Data structures and algorithms": [
      {
        "label": "LeetCode",
        "link": "https://leetcode.com/u/itzdivyaraj/"
      }
    ],
    "OOP": [
      {
        "label": "B.Tech, Computer Science and Business Systems",
        "link": "#resume"
      }
    ],
    "DBMS": [
      {
        "label": "B.Tech, Computer Science and Business Systems",
        "link": "#resume"
      }
    ]
  },
  "learning": [
    {
      "title": "Dynamic programming",
      "text": "The next big topic on LeetCode, with 6 solved so far."
    },
    {
      "title": "Tries and advanced structures",
      "text": "Just started, after a lot of arrays and linked lists."
    },
    {
      "title": "Installable web apps",
      "text": "To turn Book Exchange into an app you can add to your phone."
    }
  ],
  "path": [
    {
      "when": "October 2022",
      "title": "Started B.Tech",
      "text": "Computer Science and Business Systems, in Kolkata."
    },
    {
      "when": "Summer 2025",
      "title": "JavaScript, by building",
      "text": "An hours tracker, a quiz, a cart and other small apps."
    },
    {
      "when": "December 2025",
      "title": "React",
      "text": "Smart Todo Manager, then the OrionAI chat app."
    },
    {
      "when": "July 2026",
      "title": "Graduated",
      "text": "And built a learning platform on MongoDB and Express."
    },
    {
      "when": "November 2026",
      "title": "FastAPI and Postgres",
      "text": "Book Exchange, then the rebuilt Work Done Tracker."
    }
  ],
  "leetcode": {
    "updated": "23 December 2026",
    "easy": 65,
    "medium": 59,
    "hard": 5,
    "streak": 38,
    "topics": {
      "Array": 71,
      "Linked list": 35,
      "Math": 28,
      "Two pointers": 27,
      "Hash table": 24,
      "Sorting": 18,
      "Binary search": 17,
      "String": 14
    }
  },
  "savedRepos": [
    {
      "name": "Timer-WebApp",
      "description": "Daily work hours tracker",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/Timer-WebApp",
      "homepage": "https://timer-web-app-theta.vercel.app",
      "pushed_at": "2026-12-14T16:00:00Z"
    },
    {
      "name": "Aurelia-Cafe",
      "description": "Demo website for local cafe",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/Aurelia-Cafe",
      "homepage": "https://aurelia-cafe-nu.vercel.app/",
      "pushed_at": "2026-11-12T09:14:18Z"
    },
    {
      "name": "book-exchange",
      "description": "Platform for buying and selling books ",
      "language": "Python",
      "html_url": "https://github.com/itzdivyaraj/book-exchange",
      "homepage": "https://book-exchange-ashy.vercel.app",
      "pushed_at": "2026-11-05T17:10:39Z"
    },
    {
      "name": "AI-enhanced-LMS",
      "description": null,
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/AI-enhanced-LMS",
      "homepage": "https://ai-enhanced-lms-server.vercel.app",
      "pushed_at": "2026-07-15T05:56:07Z"
    },
    {
      "name": "OrionAI-GenAI-ChatApp",
      "description": "A full-featured AI chat application with conversation management, persistent history, and real-time responses.",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/OrionAI-GenAI-ChatApp",
      "homepage": "https://orion-ai-gen-ai-chat-app.vercel.app",
      "pushed_at": "2025-12-28T10:50:43Z"
    },
    {
      "name": "Smart-Todo-Manager-with-Persistent-Storage",
      "description": "A React-based todo application that supports task creation, editing, completion-based reordering, localStorage persistence, and a one-click daily reset for a fresh start.",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/Smart-Todo-Manager-with-Persistent-Storage",
      "homepage": "https://smart-todo-manager-with-persistent.vercel.app",
      "pushed_at": "2025-12-27T08:11:21Z"
    },
    {
      "name": "LearnMate",
      "description": "Learning Management System for Students and Teachers",
      "language": null,
      "html_url": "https://github.com/itzdivyaraj/LearnMate",
      "homepage": null,
      "pushed_at": "2025-12-03T18:35:23Z"
    },
    {
      "name": "work-tracker",
      "description": "Track work done everyday",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/work-tracker",
      "homepage": null,
      "pushed_at": "2025-11-01T22:10:45Z"
    },
    {
      "name": "Quiz-App",
      "description": "A simple interactive Quiz App built with JavaScript to practice DOM manipulation, event handling, and dynamic UI updates.",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/Quiz-App",
      "homepage": null,
      "pushed_at": "2025-09-21T21:17:09Z"
    },
    {
      "name": "Expense-Tracker",
      "description": "Track your expenses effectively!",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/Expense-Tracker",
      "homepage": null,
      "pushed_at": "2025-09-19T12:59:38Z"
    },
    {
      "name": "Ecommerce-Cart-Page",
      "description": "Built an e-commerce cart page with localStorage integration.",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/Ecommerce-Cart-Page",
      "homepage": null,
      "pushed_at": "2025-09-12T10:04:04Z"
    },
    {
      "name": "Keypress-Tracker",
      "description": "Webpg displays the key you've pressed on your keyboard.",
      "language": "HTML",
      "html_url": "https://github.com/itzdivyaraj/Keypress-Tracker",
      "homepage": null,
      "pushed_at": "2025-08-18T07:48:15Z"
    },
    {
      "name": "Unlimited-Colors-Generator",
      "description": "Automatically change bg color of webpg every 1s with a random color.",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/Unlimited-Colors-Generator",
      "homepage": null,
      "pushed_at": "2025-08-18T06:58:56Z"
    },
    {
      "name": "Guess-Number-Game",
      "description": "Users have to guess a random number in 10 attempts",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/Guess-Number-Game",
      "homepage": null,
      "pushed_at": "2025-08-16T05:22:34Z"
    },
    {
      "name": "Your-Local-Time",
      "description": "Tells your current local time",
      "language": "HTML",
      "html_url": "https://github.com/itzdivyaraj/Your-Local-Time",
      "homepage": null,
      "pushed_at": "2025-08-10T14:12:07Z"
    },
    {
      "name": "BMI-Calculator",
      "description": "Tells if you're Under Weight, Over Weight or Normal Weight",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/BMI-Calculator",
      "homepage": null,
      "pushed_at": "2025-08-10T13:36:32Z"
    },
    {
      "name": "To-Do-List",
      "description": "Created a 'To Do List' using HTML, CSS and JS showcasing CRUD operations.",
      "language": "JavaScript",
      "html_url": "https://github.com/itzdivyaraj/To-Do-List",
      "homepage": "",
      "pushed_at": "2025-08-07T07:58:57Z"
    },
    {
      "name": "Color-Scheme-Switcher",
      "description": "The background color of webpage changes on clicking a specific color.",
      "language": "HTML",
      "html_url": "https://github.com/itzdivyaraj/Color-Scheme-Switcher",
      "homepage": null,
      "pushed_at": "2025-07-26T08:06:47Z"
    },
    {
      "name": "apna-website",
      "description": null,
      "language": "HTML",
      "html_url": "https://github.com/itzdivyaraj/apna-website",
      "homepage": null,
      "pushed_at": "2023-09-04T00:21:06Z"
    }
  ]
};
