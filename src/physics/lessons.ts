import type { PhysicsModelType, PhysicsParameters } from './types';

export interface GuidedLessonStep {
  id: string;
  modelType: Exclude<PhysicsModelType, 'unsupported'>;
  title: string;
  subtitle: string;
  primaryLatex: string;
  predictQuestion: string;
  predictOptions: string[];
  correctPredictIndex: number;
  predictExplanation: string;
  experimentPrompt: string;
  targetControlKey: keyof PhysicsParameters;
  baselineParameters: PhysicsParameters;
  targetGoal: {
    label: string;
    check: (params: PhysicsParameters) => boolean;
  };
  followUpQuestion: string;
  followUpOptions: string[];
  correctFollowUpIndex: number;
  conceptTakeaway: string;
}

export const GUIDED_LESSONS: GuidedLessonStep[] = [
  {
    id: 'lesson-incline-angle',
    modelType: 'inclined_plane',
    title: 'Inclined Plane Decomposition',
    subtitle: 'How ramp angle θ redistributes gravity into mg sin θ & N',
    primaryLatex: 'a = g(\\sin\\theta - \\mu\\cos\\theta),\\quad N = mg\\cos\\theta',
    predictQuestion:
      'For a frictionless block (μ = 0), if you increase ramp angle θ from 15° to 45°, what happens to Normal force N?',
    predictOptions: [
      'N decreases because cos θ decreases',
      'N increases because mg sin θ increases',
      'N stays equal to mg at all angles',
    ],
    correctPredictIndex: 0,
    predictExplanation:
      'Normal force balances the perpendicular gravity component mg cos θ. As θ grows toward 90°, cos θ shrinks and more weight pulls down-slope instead.',
    experimentPrompt: 'Drag the angle slider θ above 45° and watch N shrink while mg sin θ grows.',
    targetControlKey: 'angle',
    baselineParameters: {
      modelType: 'inclined_plane',
      mass: 5,
      mass2: 5,
      angle: 20,
      mu: 0,
      appliedForce: 0,
      forceAngle: 0,
      initialVelocity: 0,
      velocity2: 0,
      accelerationInput: 0,
      initialHeight: 0,
      distance: 0,
      radius: 5,
      time: 4,
      gravity: 9.81,
      restitution: 1,
    },
    targetGoal: {
      label: 'Raise angle θ ≥ 45° to observe acceleration > 6.9 m/s²',
      check: (p) => p.angle >= 45,
    },
    followUpQuestion: 'What happens to frictionless down-slope acceleration if you double mass m?',
    followUpOptions: [
      'Acceleration stays the same (mass cancels)',
      'Acceleration doubles',
      'Acceleration halves',
    ],
    correctFollowUpIndex: 0,
    conceptTakeaway:
      'Because both driving force mg sin θ and inertia m scale linearly with m, mass cancels out in frictionless incline motion.',
  },
  {
    id: 'lesson-projectile-range',
    modelType: 'projectile_motion',
    title: 'Optimal Projectile Range',
    subtitle: 'Symmetric launch angles & apex horizontal speed',
    primaryLatex: 'R = \\frac{v_0^2 \\sin(2\\theta)}{g},\\quad v_{\\text{apex}} = v_0\\cos\\theta',
    predictQuestion:
      'On level ground (h₀ = 0 m), which launch angle θ maximizes horizontal range R for a fixed speed v₀?',
    predictOptions: ['45° (where sin 2θ = 1)', '60° (longer hang time)', '30° (faster horizontal speed)'],
    correctPredictIndex: 0,
    predictExplanation:
      'Range R = (v₀² / g) sin(2θ) peaks when 2θ = 90°, giving θ = 45°. Complementary angles like 30° and 60° yield identical ranges.',
    experimentPrompt: 'Sweep launch angle θ to 45° and verify peak range R while observing v_y = 0 at apex H.',
    targetControlKey: 'angle',
    baselineParameters: {
      modelType: 'projectile_motion',
      mass: 2,
      mass2: 2,
      angle: 25,
      mu: 0,
      appliedForce: 0,
      forceAngle: 0,
      initialVelocity: 20,
      velocity2: 0,
      accelerationInput: 0,
      initialHeight: 0,
      distance: 0,
      radius: 5,
      time: 4,
      gravity: 9.81,
      restitution: 1,
    },
    targetGoal: {
      label: 'Set launch angle near optimal 42°–48°',
      check: (p) => p.angle >= 42 && p.angle <= 48,
    },
    followUpQuestion: 'At the very top of the trajectory (peak height H), what is the projectile speed?',
    followUpOptions: [
      'v₀ cos θ (horizontal component remains)',
      '0 m/s (stops momentarily)',
      'g = 9.81 m/s',
    ],
    correctFollowUpIndex: 0,
    conceptTakeaway:
      'Only vertical velocity v_y passes through zero at the apex; horizontal velocity v_x = v₀ cos θ persists throughout flight.',
  },
  {
    id: 'lesson-circular-speed',
    modelType: 'circular_motion',
    title: 'Centripetal Scaling Law',
    subtitle: 'Quadratic dependence of radial acceleration on speed',
    primaryLatex: 'a_c = \\frac{v^2}{r},\\quad F_c = \\frac{mv^2}{r}',
    predictQuestion:
      'If a puck moves in a fixed-radius circle and you double its tangential speed v → 2v, how does F_c change?',
    predictOptions: [
      'Quadruples (4× larger)',
      'Doubles (2× larger)',
      'Halves (0.5×)',
    ],
    correctPredictIndex: 0,
    predictExplanation:
      'Centripetal force scales with the square of speed (v²). Doubling speed requires 2² = 4× more inward radial force to turn the velocity vector.',
    experimentPrompt: 'Increase tangential speed v to at least 12 m/s and compare ΔF_c against baseline.',
    targetControlKey: 'initialVelocity',
    baselineParameters: {
      modelType: 'circular_motion',
      mass: 2,
      mass2: 2,
      angle: 0,
      mu: 0,
      appliedForce: 0,
      forceAngle: 0,
      initialVelocity: 6,
      velocity2: 0,
      accelerationInput: 0,
      initialHeight: 0,
      distance: 0,
      radius: 4,
      time: 4,
      gravity: 9.81,
      restitution: 1,
    },
    targetGoal: {
      label: 'Double speed to v ≥ 12 m/s (watch F_c jump 4×)',
      check: (p) => p.initialVelocity >= 12,
    },
    followUpQuestion: 'Which direction does net acceleration a_c always point in uniform circular motion?',
    followUpOptions: [
      'Radially inward toward center',
      'Tangent to the path along velocity',
      'Radially outward',
    ],
    correctFollowUpIndex: 0,
    conceptTakeaway:
      'Uniform circular speed means zero tangential acceleration; the net force is purely centripetal, perpendicular to instantaneous velocity.',
  },
  {
    id: 'lesson-momentum-elastic',
    modelType: 'momentum_impulse',
    title: 'Elastic vs Inelastic Collisions',
    subtitle: 'Restitution e, momentum conservation, and KE loss',
    primaryLatex: 'm_1 v_1 + m_2 v_2 = m_1 v_1\' + m_2 v_2\'',
    predictQuestion:
      'In a head-on collision with zero external impulse, which quantity is ALWAYS conserved regardless of restitution e?',
    predictOptions: [
      'Total linear momentum p_total',
      'Total kinetic energy K_total',
      'Speed of the heavier cart',
    ],
    correctPredictIndex: 0,
    predictExplanation:
      'Internal collision forces form equal-and-opposite action-reaction pairs, conserving total momentum p_total for any restitution e ∈ [0, 1]. Only e = 1 also conserves kinetic energy.',
    experimentPrompt: 'Lower restitution e toward 0 (inelastic) and observe ΔKE grow while p_total stays constant.',
    targetControlKey: 'restitution',
    baselineParameters: {
      modelType: 'momentum_impulse',
      mass: 4,
      mass2: 2,
      angle: 0,
      mu: 0,
      appliedForce: 0,
      forceAngle: 0,
      initialVelocity: 6,
      velocity2: 0,
      accelerationInput: 0,
      initialHeight: 0,
      distance: 0,
      radius: 5,
      time: 4,
      gravity: 9.81,
      restitution: 1,
    },
    targetGoal: {
      label: 'Set restitution e ≤ 0.2 to observe inelastic KE dissipation',
      check: (p) => p.restitution <= 0.2,
    },
    followUpQuestion: 'When two carts stick completely together (e = 0), how do their final velocities compare?',
    followUpOptions: [
      'Both share the same center-of-mass velocity v_f',
      'The lighter cart bounces backward',
      'Total momentum drops to zero',
    ],
    correctFollowUpIndex: 0,
    conceptTakeaway:
      'Perfectly inelastic collisions (e = 0) yield zero relative separation velocity after impact, maximizing mechanical energy converted to heat/deformation while preserving p_total.',
  },
];
