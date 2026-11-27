export type Entry = {
  title: string;
  org: string;
  dates: string;
  points: string[];
  tags?: string[];
};

export const profile = {
  name: "Cyril Szekiel Costes",
  role: "Computer Science Student · Software Developer",
  location: "Montreal, Quebec",
  email: "cyrilszekiel@gmail.com",
  github: "https://github.com/zairil10",
  linkedin: "https://www.linkedin.com/in/cyril-costes/",
  about: [
    "I'm a Bachelor of Computer Science student at Concordia University in Montreal, graduating in 2027.",
    "I build software across the stack, from Python backends and web frontends to computer vision pipelines, ROS2 robotics nodes, XR apps, and hybrid quantum-classical algorithms in Qiskit. I'm looking for internships where I can ship real software and keep learning.",
  ],
};

export const skills: { label: string; items: string[] }[] = [
  { label: "Programming", items: ["C", "C++", "Java", "Python", "JavaScript", "SQL", "HTML", "CSS"] },
  { label: "Frameworks & Tools", items: ["ROS2", "OpenCV", "Git/GitHub", "Visual Studio", "Eclipse", "Vim"] },
  { label: "AI Tooling", items: ["Claude Code agent & subagent workflows", "Context & token optimization", "Prompt engineering"] },
  { label: "Quantum", items: ["Qiskit (novice)", "Quantum Machine Learning (novice)"] },
  { label: "Operating Systems", items: ["Windows", "Linux (Ubuntu)", "macOS"] },
  { label: "Languages", items: ["English (fluent)", "French (beginner)"] },
];

export const education = {
  degree: "Bachelor of Computer Science",
  school: "Concordia University, Montreal, QC",
  dates: "2023 – 2027 (expected)",
};

export const experience: Entry[] = [
  {
    title: "Application Developer, Full Focus Driver Tracker",
    org: "Full Focus Sim Lab, Singapore",
    dates: "Dec 2025 – Apr 2026",
    points: [
      "Improved Python backend performance.",
      "Contributed to frontend development to enhance tracking workflows and usability.",
      "Debugged backend and frontend issues to ensure smooth data flow and system reliability.",
      "Documented application workflows, feature logic, and development processes to improve team clarity and onboarding.",
    ],
  },
  {
    title: "Junior Web Developer",
    org: "Alloy and Research Laboratory, University of New Brunswick (UNB)",
    dates: "Jan 2023 – May 2023",
    points: [
      "Built a static personal website independently using Franklin.jl (Julia).",
      "Designed custom layouts, configured metadata, and optimized deployment for performance.",
    ],
  },
];

export const projects: Entry[] = [
  {
    title: "NeuroLoop: Closed-Loop EEG Feedback System",
    org: "ANT Neuro NeuroLoop Challenge · In progress",
    dates: "Aug 2026 – Present",
    tags: ["EEG", "fNIRS", "Signal processing"],
    points: [
      "Researching feature-extraction methods to identify cognitive and physical-state indicators in live 12-lead EEG and fNIRS recordings from industry-grade ANT Neuro hardware.",
      "Developing an algorithm that correlates these signals with real-time task performance, driving a closed loop that adapts user prompts or a virtual environment as the user's mental state changes.",
    ],
  },
  {
    title: "Quantum Image Analysis: Grover-Based Duplicate Detection",
    org: "iQuCodefest 2026, Quantum Concordia / Université de Sherbrooke",
    dates: "Jun 2026",
    tags: ["Qiskit", "Grover search"],
    points: [
      "Co-developed a quantum algorithm that finds duplicate patches in an image, reformulating the classical quadratic all-pairs search as a Grover search over a superposition of index pairs (i, j).",
      "Analyzed limitations (QRAM assumption, noise and near-duplicate sensitivity) and proposed perceptual hashing and feature-based state preparation as extensions.",
    ],
  },
  {
    title: "FRQI Quantum Image Encoding",
    org: "iQuCodefest 2026, Quantum Concordia / Université de Sherbrooke",
    dates: "Jun 2026",
    tags: ["Qiskit", "Aer"],
    points: [
      "Encoded grayscale images as quantum states with FRQI, mapping pixel intensities to controlled RY rotations on a colour qubit addressed by position qubits in superposition.",
      "Built the Qiskit encoder and decoder, reconstructing images from Aer simulator counts via the amplitude-ratio method and measuring fidelity with mean absolute error.",
      "Applied single-gate transformations on the encoded state: a photo negative via one gate on the colour qubit, and a horizontal mirror of an 8x8 image by flipping the x address bits.",
    ],
  },
  {
    title: "Hybrid Quantum-Classical Portfolio Risk Engine",
    org: "Personal project",
    dates: "Jun 2026",
    tags: ["C++", "Eigen", "OpenMP", "Qiskit", "CMake"],
    points: [
      "Built an end-to-end pipeline pairing a C++ pre-processor with a Qiskit back end to estimate portfolio tail risk (VaR and CVaR).",
      "Computed log returns, covariance matrices and efficient-frontier candidates in C++ with Eigen and OpenMP, serialized to JSON via nlohmann/json.",
      "Amplitude-encoded the loss distribution and ran Iterative Quantum Amplitude Estimation, benchmarking against closed-form analytical VaR/CVaR.",
      "Ranked portfolios by Sharpe ratio and CVaR under constraints, with CMake/CTest and pytest coverage of each stage.",
    ],
  },
  {
    title: "Crystal Highlighter",
    org: "Research collaboration, UP Lab",
    dates: "May 2026",
    tags: ["Python", "OpenCV"],
    points: [
      "Built an adaptive OpenCV pipeline that detects and highlights Blumea balsamifera crystals in microscopy images, eliminating per-image manual tuning.",
      "Combined CLAHE normalization with a dual mask (adaptive Gaussian thresholding and median-relative HSV saturation) to catch colorless and yellow-green crystals in one pass.",
      "Split touching crystals with distance-transform watershed segmentation, filtered contours by area and solidity, and filled each by its convex hull.",
      "Scaled thresholds to image size so defaults hold from VGA to 4K, and batch-processed a 380+ image dataset.",
    ],
  },
  {
    title: "CareXR",
    org: "McGillXR Hackathon, Montreal, QC",
    dates: "Mar 2026",
    tags: ["Unity", "C#", "XR"],
    points: [
      "Co-developed a Unity XR healthcare application in C#, contributing gameplay systems and interaction logic.",
      "Implemented gaze-based interaction so users select objects by dwelling on them with the headset camera.",
      "Built therapeutic mini-games (target slicing, balloon popping, vision clearing) driven by a shared session and scoring manager.",
      "Added comfort safeguards that monitor head speed and warn during sustained motion to reduce simulator sickness.",
    ],
  },
  {
    title: "ArUco Marker Tracking",
    org: "Space Concordia, Robotics Division",
    dates: "Oct 2025 – Jan 2026",
    tags: ["ROS2", "Python", "OpenCV"],
    points: [
      "Developed a ROS2 node in Python to detect and track multiple ArUco markers placed on each side of a keyboard.",
      "Computed 6-DoF pose using quaternion-based transformations to estimate accurate 3D coordinates.",
      "Implemented multi-marker tracking to improve pose stability, and published real-time pose data to ROS2 topics.",
      "Conducted validation testing and documented workflows and testing procedures.",
    ],
  },
  {
    title: "Warzone",
    org: "Academic project, Concordia University",
    dates: "Jan 2025 – Apr 2026",
    tags: ["C++", "Graphs", "OOP"],
    points: [
      "Implemented C++ classes modelling a Warzone map as a connected graph of territories and adjacencies.",
      "Validated continent connectivity and the single-continent rule for every territory.",
      "Built a MapLoader for Domination .map files that handles valid and invalid maps, plus a MapDriver demonstrating validation and error handling.",
    ],
  },
  {
    title: "STM Game",
    org: "Hackathon project, Concordia University",
    dates: "Jan 2026",
    tags: ["Game dev", "Team lead"],
    points: [
      "Developed a Montreal STM-themed game where players throw bananas on train tracks to derail trains.",
      "Acted as semi-lead: integrated modules, coordinated contributions and mentored teammates.",
      "Debugged issues across game components to keep the build stable and playable.",
    ],
  },
];

export const activities: Entry[] = [
  {
    title: "AI & Machine Learning Workshop Participant",
    org: "IEEE, Montreal, QC",
    dates: "Feb 2025",
    points: [
      "Gained hands-on experience with Python in model training.",
      "Explored applications of AI in manufacturing and automation.",
    ],
  },
  {
    title: "Cybersecurity Hackathon Participant",
    org: "@Hack, Montreal, QC",
    dates: "Feb 2025",
    points: [
      "Took part in team challenges covering ethical hacking, digital forensics, and network security.",
      "Applied analytical problem-solving under time constraints.",
    ],
  },
];
