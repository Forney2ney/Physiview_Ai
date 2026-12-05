# PhysiView AI — Interactive Scientific Physics Studio

PhysiView AI converts natural-language physics questions into validated physical models, deterministic SI calculations, interactive 2D/3D visualizations, synchronized equations and plots, DC/RC circuit schematics, electrostatic & Lorentz field labs, and Socratic AI tutoring.

---

## Core Architecture

- **Frontend (`src/`)**: React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + `motion` + KaTeX + Recharts + Three.js.
- **Backend (`server.ts`)**: Express server on port `3000` hosting `/api/health`, `/api/physics/interpret`, `/api/physics/tutor`, and `/api/physics/error-hunter`.
- **AI Gateway (`src/server/geminiService.ts`)**: Uses the `@google/genai` SDK (`gemini-4-hydrogen` primary with automatic fallback routing to `gemini-3.1-flash-lite` on rate-limit, transient overload, or circuit-breaker cooldowns). `GEMINI_API_KEY` stays strictly server-side.
- **Deterministic Physics Core (`src/physics/`)**:
  - `engine.ts`: Validates and computes exact SI physics quantities, force vectors, KaTeX step-by-step derivations, time-series arrays, and parameter sweep curves.
  - `circuits.ts`: Nodal conductance matrix solver (`solveCircuit`) for DC resistors, rheostats, bulbs, switches, ammeters, voltmeters, and RC charging transients ($\tau = R_{\text{Th}} C$), plus educational topology warnings (short circuits, open switches, voltmeters wired in series, disconnected branches).
  - `emFields.ts`: 2D & 3D Coulomb electrostatic field sampler, equipotential/field streamlines, and RK4 Lorentz trajectory integrator ($\vec{F} = q(\vec{E} + \vec{v} \times \vec{B})$).
  - `export.ts`: Exports CSV trajectories/time series, CSV experiment trial logs, and Markdown study reports.

---

## Supported vs. Unsupported Topics

| Domain | Status | Implementation Notes |
| --- | --- | --- |
| Inclined Plane (`inclined_plane`) | **Verified & Implemented** | Forces, normal force, static/kinetic friction threshold, 2D interactive slope & 3D lab, live sliders, equations, graphs, steps |
| Projectile Motion (`projectile_motion`) | **Verified & Implemented** | Launch speed, angle, height, range, peak height, flight time, parabolic 2D/3D trajectory & playback |
| Newton's 2nd Law (`newtons_second_law`) | **Verified & Implemented** | Angled applied force, normal reduction $N = mg - F\sin\phi$, friction equilibrium check |
| 1D Constant Acceleration (`constant_acceleration`) | **Verified & Implemented** | SUVAT kinematics ($s, v_f, v_{\text{avg}}, \Delta KE$), synchronized $x(t), v(t), a(t)$ graphs |
| Work & Mechanical Energy (`energy_work`) | **Verified & Implemented** | Angled force work $W = Fd\cos\theta$, kinetic/potential energy balance, work-energy theorem |
| 1D Momentum & Collisions (`momentum_impulse`) | **Verified & Implemented** | Two-cart elastic/inelastic collisions parameterized by restitution $e \in [0, 1]$, impulse $J$, $\Delta KE$ |
| Uniform Circular Motion (`circular_motion`) | **Verified & Implemented** | Speed, radius, mass, centripetal acceleration $a_c = v^2/r$, centripetal force $F_c$, period $T$, frequency $f$ |
| DC Circuits & RC Charging (`ElectricityLabView`) | **Verified & Implemented** | Dedicated **Circuit & E&M Labs** tab with nodal KVL/KCL solver, clickable switches, bulb brightness, ammeters, voltmeters, RC curves |
| Electrostatics & Lorentz Fields (`ElectricityLabView`) | **Verified & Implemented** | Dedicated **Circuit & E&M Labs** tab with draggable point charges, vector field, streamlines, 3D scene, and $q(\vec{E}+\vec{v}\times\vec{B})$ |
| Rotational Torque / SHM / Thermodynamics / Optics / Quantum / AC Phasors | **Unsupported** | Safely rejected with `problemType: "unsupported"` and explicit warnings rather than fabricated calculations |

---

## Local Development & Environment Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Copy `.env.example` to `.env` (or configure AI Studio Secrets):
   - `GEMINI_API_KEY`: Server-side Google Gemini API key (optional if testing only local presets/circuits/quizzes; required for live `/api/physics/*` AI calls).
   - `PORT`: Defaults to `3000`.
3. **Run in development**:
   ```bash
   npm run dev
   ```
4. **Type-check & build**:
   ```bash
   npm run lint
   npm run build
   ```
5. **Run unit tests** (physics solver, circuit solver, validation, API router, export, quiz evaluation):
   ```bash
   npx tsx --test src/physics/*.test.ts src/server/*.test.ts src/services/*.test.ts
   ```
6. **Production start**:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

---

## Persistence & Privacy Notes

- Problem bookmarks, session history, study progress, lesson completion, diagnostic mistake logs, and user preferences are stored locally in browser `localStorage`.
- Audio synthesis (`Web Audio API`) is muted by default (`soundEnabled: false`) and can be enabled in **Settings**.
