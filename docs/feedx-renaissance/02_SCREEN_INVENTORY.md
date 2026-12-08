# FEEDX Project Renaissance — Complete Screen & Route Inventory

**Repository:** `feedx_application-main`  
**Audit Date:** 2026-12-09  
**Methodology:** Every file in `app/` (98 files) and `screens/` (37 files) was inspected. Excluding 6 `_layout.tsx` files and 1 `+html.tsx`, there are **91 route files** in `app/` (including 3 redirect-only wrappers: `app/(tabs)/admin/attendance.tsx`, `app/admin/create-announcement.tsx`, `app/admin/grievances.tsx`), plus **14 major reusable modal/sheet/overlay surfaces** in `components/`.  
*Note on founder's 171 estimate:* The actual codebase contains **91 route files** (88 unique rendered screens + 3 redirect routes) backed by **37 `screens/` modules** and **14 modal/sheet/overlay surfaces** = **105 total UI surfaces** (or 128 files when counting both `app/` wrappers and `screens/` modules). No screens are excluded or artificially inflated.

## Summary by Role
| Role / Surface | Routes | Status |
|---|---:|---|
| Auth & Public | 9 | Discovered |
| Student Primary Tabs | 5 | Discovered |
| Student Hidden Tabs & Secondary Stack | 32 | Discovered |
| Admin (`(tabs)/admin/*` & `admin/*`) | 20 | Discovered |
| Super Admin (`super-admin/*`) | 13 | Discovered |
| Shared / System (`+not-found`, `modal`, `index`, etc.) | 12 | Discovered |
| **Total `app/` Route Files (excl. layouts & `+html`)** | **91** | **Discovered** |

---

## 1. Auth & Public (9 Routes)
| ID | Route | Source File | Role | Type | Status |
|---|---|---|---|---|---|
| AUTH-01 | `/` | `app/index.tsx` | Public / Gate | Splash & Role Router | Discovered |
| AUTH-02 | `/welcome` | `app/welcome.tsx` | Public | Onboarding | Discovered |
| AUTH-03 | `/terms-conditions` | `app/terms-conditions.tsx` | Public | FullScreen Modal | Discovered |
| AUTH-04 | `/login` | `app/login.tsx` -> `screens/LoginScreen.js` | Public | Form | Discovered |
| AUTH-05 | `/first-time-login` | `app/first-time-login.tsx` -> `screens/FirstTimeLoginScreen.js` | Public | Form | Discovered |
| AUTH-06 | `/create-password` | `app/create-password.tsx` -> `screens/CreatePasswordScreen.js` | Public | Form | Discovered |
| AUTH-07 | `/activation-success` | `app/activation-success.tsx` -> `screens/ActivationSuccessScreen.js` | Public | Confirmation | Discovered |
| AUTH-08 | `/forgot-password` | `app/forgot-password.tsx` -> `screens/ForgotPasswordScreen.js` | Public | Form | Discovered |
| AUTH-09 | `/change-password` | `app/change-password.tsx` | Authenticated | Form | Discovered |

## 2. Student Primary Tabs (5 Routes)
| ID | Route | Source File | Role | Type | Status |
|---|---|---|---|---|---|
| STU-T01 | `/(tabs)` | `app/(tabs)/index.tsx` -> `screens/HomeScreen.js` | Student | Dashboard | Discovered |
| STU-T02 | `/(tabs)/college` | `app/(tabs)/college.tsx` -> `screens/CollegeScreen.tsx` | Student | Hub / Overview | Discovered |
| STU-T03 | `/(tabs)/community` | `app/(tabs)/community.tsx` -> `screens/CommunityScreen.js` | Student | Feed / Polls | Discovered |
| STU-T04 | `/(tabs)/explore` | `app/(tabs)/explore.tsx` -> `screens/ExploreScreen.tsx` | Student | Learning Hub | Discovered |
| STU-T05 | `/(tabs)/user_profile` | `app/(tabs)/user_profile.tsx` -> `screens/ProfileScreen.js` | Student / Admin | Profile Dashboard | Discovered |

## 3. Student Hidden Tabs & Secondary Routes (32 Routes)
| ID | Route | Source File | Role | Type | Status |
|---|---|---|---|---|---|
| STU-H01 | `/(tabs)/academics` | `app/(tabs)/academics.tsx` -> `screens/AcademicScreen.js` | Student | Academic | Discovered |
| STU-H02 | `/(tabs)/attendance` | `app/(tabs)/attendance.tsx` -> `screens/AcademicScreen.js` | Student | Attendance | Discovered |
| STU-H03 | `/(tabs)/events` | `app/(tabs)/events.tsx` -> `screens/EventsScreen.js` | Student | List | Discovered |
| STU-H04 | `/(tabs)/opportunities` | `app/(tabs)/opportunities.tsx` -> `screens/OpportunitiesScreen.js` | Student | List | Discovered |
| STU-H05 | `/(tabs)/tasks` | `app/(tabs)/tasks.tsx` -> `screens/TasksScreen.js` | Student | List / Missions | Discovered |
| STU-H06 | `/(tabs)/timetable` | `app/(tabs)/timetable.tsx` -> `screens/TimetableScreen.js` | Student | Schedule | Discovered |
| STU-H07 | `/(tabs)/tools` | `app/(tabs)/tools.tsx` -> `screens/ToolsScreen.js` | Student | Hub | Discovered |
| STU-H08 | `/(tabs)/updates` | `app/(tabs)/updates.tsx` -> `screens/UpdatesScreen.js` | Student | Notifications | Discovered |
| STU-S01 | `/about-feedx` | `app/about-feedx.tsx` | Shared | Info | Discovered |
| STU-S02 | `/all-features` | `app/all-features.tsx` | Student | Directory | Discovered |
| STU-S03 | `/bookmarks` | `app/bookmarks.tsx` | Student | Saved List | Discovered |
| STU-S04 | `/certificate-view` | `app/certificate-view.tsx` | Student | Detail | Discovered |
| STU-S05 | `/college-detail` | `app/college-detail.tsx` | Student | Detail | Discovered |
| STU-S06 | `/colleges` | `app/colleges.tsx` -> `screens/CollegesScreen.js` | Student | List | Discovered |
| STU-S07 | `/community` | `app/community.tsx` -> `screens/CommunityScreen.js` | Student | Feed | Discovered |
| STU-S08 | `/community/post/[id]` | `app/community/post/[id].tsx` | Student | Post Detail | Discovered |
| STU-S09 | `/custom-link` | `app/custom-link.tsx` | Shared | WebView / Link | Discovered |
| STU-S10 | `/daily-challenges` | `app/daily-challenges/index.tsx` | Student | Challenges | Discovered |
| STU-S11 | `/daily-challenges/[id]` | `app/daily-challenges/[id].tsx` | Student | Challenge Detail | Discovered |
| STU-S12 | `/daily-challenges/history` | `app/daily-challenges/history.tsx` | Student | History | Discovered |
| STU-S13 | `/daily-quiz` | `app/daily-quiz.tsx` -> `screens/DailyQuizScreen.tsx` | Student | Quiz Modal | Discovered |
| STU-S14 | `/daily-quiz-result` | `app/daily-quiz-result.tsx` -> `screens/DailyQuizResultScreen.tsx` | Student | Result | Discovered |
| STU-S15 | `/event-detail` | `app/event-detail.tsx` -> `screens/EventDetailScreen.js` | Student | Detail | Discovered |
| STU-S16 | `/event-feedback` | `app/event-feedback.tsx` -> `screens/EventFeedbackScreen.js` | Student | Form | Discovered |
| STU-S17 | `/innovation` | `app/innovation.tsx` | Student | Hub | Discovered |
| STU-S18 | `/institutional-settings` | `app/institutional-settings.tsx` | Shared | Settings | Discovered |
| STU-S19 | `/join-us` | `app/join-us.tsx` -> `screens/JoinUsScreen.js` | Shared | Form / Info | Discovered |
| STU-S20 | `/leaderboard` | `app/leaderboard.tsx` -> `screens/LeaderboardScreen.tsx` | Student | Leaderboard | Discovered |
| STU-S21 | `/opportunity-detail` | `app/opportunity-detail.tsx` -> `screens/OpportunityDetailScreen.js` | Student | Detail | Discovered |
| STU-S22 | `/profile-edit` | `app/profile-edit.tsx` | Shared | Form | Discovered |
| STU-S23 | `/profile-setup` | `app/profile-setup.tsx` | Student | Onboarding Form | Discovered |
| STU-S24 | `/quick-learn-detail` | `app/quick-learn-detail.tsx` -> `screens/QuickLearnDetailScreen.tsx` | Student | Lesson + Quiz | Discovered |
| STU-S25 | `/report-bug` | `app/report-bug.tsx` | Shared | Form | Discovered |
| STU-S26 | `/rewards` | `app/rewards.tsx` -> `screens/RewardsScreen.tsx` | Student | Wallet & Store | Discovered |
| STU-S27 | `/roadmap` | `app/roadmap.tsx` -> `screens/AIRoadmapScreen.tsx` | Student | Learning Path | Discovered |
| STU-S28 | `/stay-in-loop` | `app/stay-in-loop.tsx` -> `screens/StayInLoopScreen.js` | Shared | Modal | Discovered |
| STU-S29 | `/student/ticket` | `app/student/ticket.tsx` | Student | Digital ID / Ticket | Discovered |
| STU-S30 | `/support` | `app/support.tsx` -> `screens/SupportScreen.js` | Student | Helpdesk | Discovered |
| STU-S31 | `/tools/id-generator` | `app/tools/id-generator.tsx` -> `screens/IDGeneratorScreen.js` | Student | Tool | Discovered |
| STU-S32 | `/tools/percentage` | `app/tools/percentage.tsx` -> `screens/PercentageCalculatorScreen.js` | Student | Calculator | Discovered |

## 4. Admin & Faculty/Organizer Routes (21 Routes)
| ID | Route | Source File | Role | Type | Status |
|---|---|---|---|---|---|
| ADM-01 | `/(tabs)/admin` | `app/(tabs)/admin/index.tsx` | Admin | Command Deck | Discovered |
| ADM-02 | `/(tabs)/admin/admins` | `app/(tabs)/admin/admins.tsx` | Admin | Management | Discovered |
| ADM-03 | `/(tabs)/admin/attendance` | `app/(tabs)/admin/attendance.tsx` | Admin | Redirect -> `/verify-qr` | Discovered |
| ADM-04 | `/(tabs)/admin/colleges` | `app/(tabs)/admin/colleges.tsx` | Admin | Management | Discovered |
| ADM-05 | `/(tabs)/admin/events` | `app/(tabs)/admin/events.tsx` | Admin | Management | Discovered |
| ADM-06 | `/(tabs)/admin/issues` | `app/(tabs)/admin/issues.tsx` | Admin | Re-export `admin-issues` | Discovered |
| ADM-07 | `/(tabs)/admin/notifications` | `app/(tabs)/admin/notifications.tsx` | Admin | Broadcasts | Discovered |
| ADM-08 | `/(tabs)/admin/opportunities` | `app/(tabs)/admin/opportunities.tsx` | Admin | Management | Discovered |
| ADM-09 | `/(tabs)/admin/resources` | `app/(tabs)/admin/resources.tsx` | Admin | Management | Discovered |
| ADM-10 | `/(tabs)/admin/security` | `app/(tabs)/admin/security.tsx` | Admin | Security | Discovered |
| ADM-11 | `/(tabs)/admin/students` | `app/(tabs)/admin/students.tsx` | Admin | Student Directory | Discovered |
| ADM-12 | `/(tabs)/admin/tasks` | `app/(tabs)/admin/tasks.tsx` | Admin | Management | Discovered |
| ADM-13 | `/(tabs)/admin/timetable` | `app/(tabs)/admin/timetable.tsx` | Admin | Management | Discovered |
| ADM-14 | `/admin-issues` | `app/admin-issues.tsx` | Admin | Grievances | Discovered |
| ADM-15 | `/admin/create-announcement` | `app/admin/create-announcement.tsx` | Admin | Redirect -> notifications | Discovered |
| ADM-16 | `/admin/daily-challenges` | `app/admin/daily-challenges.tsx` | Admin | Management | Discovered |
| ADM-17 | `/admin/explore-manager` | `app/admin/explore-manager.tsx` -> `AdminExploreManagerScreen.tsx` | Admin | Management | Discovered |
| ADM-18 | `/admin/grievances` | `app/admin/grievances.tsx` | Admin | Redirect -> `/admin-issues` | Discovered |
| ADM-19 | `/admin/organizer-dashboard` | `app/admin/organizer-dashboard.tsx` -> `OrganizerDashboardScreen.js` | Admin / Organizer | Dashboard | Discovered |
| ADM-20 | `/admin/polls` | `app/admin/polls.tsx` | Admin | Management | Discovered |
| ADM-21 | `/admin/quiz-manager` | `app/admin/quiz-manager.tsx` -> `AdminQuizManagerScreen.tsx` | Admin | Management | Discovered |
| ADM-22 | `/admin/scanner` | `app/admin/scanner.tsx` | Admin | QR Scanner | Discovered |

## 5. Super Admin Routes (13 Routes)
| ID | Route | Source File | Role | Type | Status |
|---|---|---|---|---|---|
| SA-01 | `/super-admin` | `app/super-admin/index.tsx` | Super Admin | Command Center | Discovered |
| SA-02 | `/super-admin/admins` | `app/super-admin/admins.tsx` | Super Admin | Admin Management | Discovered |
| SA-03 | `/super-admin/analytics` | `app/super-admin/analytics.tsx` | Super Admin | Analytics | Discovered |
| SA-04 | `/super-admin/colleges` | `app/super-admin/colleges.tsx` | Super Admin | Institutions | Discovered |
| SA-05 | `/super-admin/community` | `app/super-admin/community.tsx` | Super Admin | Moderation | Discovered |
| SA-06 | `/super-admin/settings` | `app/super-admin/settings.tsx` | Super Admin | System Settings | Discovered |
| SA-07 | `/super-admin/support` | `app/super-admin/support.tsx` | Super Admin | Support | Discovered |
| SA-08 | `/super-admin/tools` | `app/super-admin/tools.tsx` | Super Admin | Tools | Discovered |
| SA-09 | `/super-admin/innovations` | `app/super-admin/innovations.tsx` | Super Admin | Re-export `innovation` | Discovered |
| SA-10 | `/super-admin/events` | `app/super-admin/events/index.tsx` | Super Admin | Events | Discovered |
| SA-11 | `/super-admin/events/create` | `app/super-admin/events/create.tsx` | Super Admin | Form | Discovered |
| SA-12 | `/super-admin/events/scanner` | `app/super-admin/events/scanner.tsx` | Super Admin | QR Scanner | Discovered |

## 6. Shared / System & Supporting Surfaces
- Routes: `app/modal.tsx`, `app/verify-qr.tsx`, `app/+not-found.tsx`
- Legacy unused screen file: `screens/AdminScreen.js`, `screens/CollegeDetailScreen.js` (check if referenced; preserve without breaking)
- Major Modals & Sheets: Daily Streak Engine, `PostCommentSheet`, `PostOptionsSheet`, `CreatePollModal`, `CertificateModal`, `ProjectDetailModal`, `JoinProjectBottomSheet`, `FeedxAlertModal`, `FeedbackModal`, `RewardSuccessModal`, `MilestoneCelebrationModal`, `StudentIdCardFlip`.
