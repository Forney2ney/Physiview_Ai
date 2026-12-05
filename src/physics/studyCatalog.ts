import type { PhysicsModelType } from './types';

export interface StudyTopicCard {
  id: string;
  modelType: Exclude<PhysicsModelType, 'unsupported'>;
  title: string;
  symbolTag: string;
  imageUrl?: string;
  primaryLatex: string;
  secondaryLatex: string;
  keyRules: string[];
  trapEquation: string;
  exampleId: string;
}

export const STUDY_TOPIC_CATALOG: StudyTopicCard[] = [
  {
    id: 'study-inclined-plane',
    modelType: 'inclined_plane',
    title: 'Inclined Plane',
    symbolTag: 'θ · mg sin θ · N',
    imageUrl: '/src/assets/images/topic_mechanics_1795881138145.jpg',
    primaryLatex: 'a = g(\\sin\\theta - \\mu\\cos\\theta)',
    secondaryLatex: 'N = mg\\cos\\theta',
    keyRules: [
      '∥ axis: mg sin θ pulls down-slope',
      '⊥ axis: N = mg cos θ balances gravity',
      'μ = 0 → mass cancels out',
    ],
    trapEquation: 'N \\neq mg \\quad (\\text{on } \\theta > 0)',
    exampleId: 'ex-inclined-plane',
  },
  {
    id: 'study-projectile-motion',
    modelType: 'projectile_motion',
    title: 'Projectile Motion',
    symbolTag: 'v₀ · θ · R · H',
    imageUrl: '/src/assets/images/topic_kinematics_1795881138520.jpg',
    primaryLatex: 'R = \\frac{v_0^2 \\sin(2\\theta)}{g}',
    secondaryLatex: 'H = \\frac{(v_0\\sin\\theta)^2}{2g}',
    keyRules: [
      'v_x = v₀ cos θ stays constant',
      'At peak H: v_y = 0, speed = v_x',
      'a_y = -g throughout flight',
    ],
    trapEquation: 'v_{\\text{peak}} = v_x \\neq 0',
    exampleId: 'ex-projectile',
  },
  {
    id: 'study-newtons-second-law',
    modelType: 'newtons_second_law',
    title: "Newton's 2nd Law",
    symbolTag: 'ΣF = ma · F_f',
    imageUrl: '/src/assets/images/topic_mechanics_1795881138145.jpg',
    primaryLatex: 'a = \\frac{F_{\\text{app}}\\cos\\phi - \\mu N}{m}',
    secondaryLatex: 'N = mg - F_{\\text{app}}\\sin\\phi',
    keyRules: [
      'ΣF_x = m a determines acceleration',
      'Pulling upward reduces N and F_f',
      'Static holds if |F_x| ≤ μN',
    ],
    trapEquation: 'F_{\\text{net}} = F_{\\text{app}} - F_f \\neq F_{\\text{app}}',
    exampleId: 'ex-friction',
  },
  {
    id: 'study-constant-accel',
    modelType: 'constant_acceleration',
    title: '1D Kinematics',
    symbolTag: 'v · s · a · t',
    imageUrl: '/src/assets/images/topic_kinematics_1795881138520.jpg',
    primaryLatex: 's = v_0 t + \\tfrac{1}{2}a t^2',
    secondaryLatex: 'v = v_0 + a t',
    keyRules: [
      'v(t) slope equals acceleration a',
      'Area under v-t equals s',
      'From rest → v₀ = 0 m/s',
    ],
    trapEquation: 's \\neq v_{\\text{final}} \\cdot t',
    exampleId: 'ex-constant-accel',
  },
  {
    id: 'study-energy-work',
    modelType: 'energy_work',
    title: 'Work & Energy',
    symbolTag: 'KE · PE · W',
    imageUrl: '/src/assets/images/topic_energy_momentum_1795881139449.jpg',
    primaryLatex: 'W = F d \\cos\\theta',
    secondaryLatex: 'E = \\tfrac{1}{2}mv^2 + mgh',
    keyRules: [
      'KE scales with v²',
      'Only F∥ along d performs work',
      'F ⊥ d → W = 0 J',
    ],
    trapEquation: 'W = Fd\\cos\\theta \\neq Fd\\sin\\theta',
    exampleId: 'ex-energy-work',
  },
  {
    id: 'study-momentum-impulse',
    modelType: 'momentum_impulse',
    title: 'Momentum & Impulse',
    symbolTag: 'p = mv · e · J',
    imageUrl: '/src/assets/images/topic_energy_momentum_1795881139449.jpg',
    primaryLatex: 'm_1 v_1 + m_2 v_2 = m_1 v_1\' + m_2 v_2\'',
    secondaryLatex: 'e = \\frac{v_2\' - v_1\'}{v_1 - v_2}',
    keyRules: [
      'p_tot conserved when F_ext = 0',
      'e = 1 elastic (ΔKE = 0)',
      'e = 0 perfectly inelastic stick',
    ],
    trapEquation: '\\vec{p} \\text{ is signed (+ right, - left)}',
    exampleId: 'ex-momentum-collision',
  },
  {
    id: 'study-circular-motion',
    modelType: 'circular_motion',
    title: 'Circular Motion',
    symbolTag: 'a_c · F_c · T',
    imageUrl: '/src/assets/images/topic_circular_dynamics_1795881138985.jpg',
    primaryLatex: 'a_c = \\frac{v^2}{r}, \\quad F_c = \\frac{mv^2}{r}',
    secondaryLatex: 'T = \\frac{2\\pi r}{v}',
    keyRules: [
      'F_c always points radially inward',
      'v is tangent (⊥ to F_c)',
      '2× speed → 4× centripetal force',
    ],
    trapEquation: 'a_c = \\frac{v^2}{r} \\neq \\frac{v}{r}',
    exampleId: 'ex-circular-motion',
  },
];
