# FEEDX Project Renaissance — Role & Interface Matrix

| Role | Predicate (`utils/roles.ts`) | Entry Route | Navigation Architecture | Verified Status |
|---|---|---|---|---|
| **Student** | Default authenticated user (`!isAdminRole`) | `/(tabs)` | Floating 5-tab capsule (`Home`, `College`, `Community`, `Explore`, `Profile`) | Pending Android QA |
| **Faculty** | `isFaculty` (`role === 'faculty'`) | `/(tabs)` | Shares student `(tabs)` + authorized organizer/academic tools | Pending Android QA |
| **Admin / Organizer** | `isAdminRole(user)` (`admin`, `inst_admin`, `college_admin`, `campus_admin`) | `/(tabs)/admin` | 2-tab Admin bar (`Command`, `Profile`) + `/admin/*` stack | Pending Android QA |
| **Super Admin** | `isSuperAdminRole(user)` (`role === 'super_admin'`) | `/super-admin` | 6-tab Super Admin bar (`Global`, `Institutes`, `Admins`, `Community`, `Settings`, `Events`) | Pending Android QA |
| **Public / Unauthenticated** | `!user` | `/welcome` | Stack (`/welcome`, `/login`, `/first-time-login`, `/create-password`, `/activation-success`, `/forgot-password`, `/terms-conditions`) | Pending Android QA |
