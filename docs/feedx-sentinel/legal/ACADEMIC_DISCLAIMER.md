# FEEDX Academic & Career Utility Disclaimer

**Application:** FEEDX (Target Package: `com.feedxpolytechnic.app`; prior inspected build: `com.bhanu121245.feedx`, v1.2.8)  
**Publisher:** FEEDX Polytechnic Community | **Organization:** FEEDX POLYTECHNIC  
**Scope:** Exam Alerts, Academic Calendars, Career Roadmaps (`roadmapService.ts`), Quick Learn (`exploreService.ts`), and College Directories (`CollegesScreen.js`)  
**Status:** Draft v2.0 — Pending `[LEGAL REVIEW REQUIRED]`

---

## 1. Supplementary Nature of Academic Information
All academic calendars, examination alerts, syllabus references, college details, and resource PDFs provided through FEEDX are for **general informational and student convenience purposes only**.

- **Official Source Primacy:** Students must always verify examination schedules, hall tickets, results, attendance rules, and official circulars directly with their **Participating Institution**, the **State Board of Technical Education and Training (SBTET)**, or the **Department/Commissionerate of Technical Education**.
- **No Warranty of Accuracy or Timeliness:** While FEEDX and Participating Institutions strive to keep notices current, **FEEDX POLYTECHNIC / FEEDX Polytechnic Community** does not warrant that academic alerts or third-party links are error-free, complete, or delivered without delay.

---

## 2. Career Roadmaps & Quick Learn Content
- Career Roadmaps, Quick Learn lessons, quizzes, and resume builder links (e.g., Overleaf in `screens/ToolsScreen.js:105`) are educational aids and do **not** constitute accredited academic credit, guaranteed job placement, or formal career/legal advice.
- Local progress stored on-device (`poly_roadmap_*` in `MMKV/AsyncStorage`) may be cleared upon sign-out or app reinstallation (`context/UserContext.tsx:602`).
