import { PhysicsInterpretation } from './types';

export interface BuiltInExample {
  id: string;
  label: string;
  topicBadge: string;
  prompt: string;
  expectedSummary: string;
  presetInterpretation: PhysicsInterpretation;
}

export const BUILT_IN_EXAMPLES: BuiltInExample[] = [
  {
    id: 'ex-inclined-plane',
    label: 'Inclined Plane',
    topicBadge: 'Newtonian Mechanics',
    prompt:
      'A 5 kg block slides down a frictionless inclined plane at an angle of 30 degrees. Calculate its acceleration.',
    expectedSummary: 'a = 4.905 m/s² · W = 49.05 N · N ≈ 42.48 N',
    presetInterpretation: {
      problemType: 'inclined_plane',
      topic: 'Newtonian Mechanics',
      title: 'Frictionless Inclined Plane Acceleration',
      summary: 'A 5 kg block accelerates down a 30° frictionless ramp under gravity.',
      objects: [
        { id: 'block_1', type: 'block', label: 'Sliding Block', mass: { value: 5, unit: 'kg' } },
        { id: 'ramp_1', type: 'inclined_plane', label: '30° Frictionless Ramp' },
      ],
      knownVariables: [
        { symbol: 'm', name: 'Mass', value: 5, unit: 'kg' },
        { symbol: 'theta', name: 'Incline Angle', value: 30, unit: 'deg' },
        { symbol: 'mu', name: 'Friction Coefficient', value: 0, unit: '' },
      ],
      unknownVariables: [{ symbol: 'a', name: 'Acceleration', unit: 'm/s^2' }],
      relevantEquations: [
        { label: 'Weight', latex: 'W = mg', description: 'Downward gravitational force.' },
        { label: 'Normal Force', latex: 'N = mg\\cos\\theta', description: 'Perpendicular surface reaction.' },
        { label: 'Parallel Force', latex: 'F_\\parallel = mg\\sin\\theta', description: 'Gravitational component along the slope.' },
        { label: "Newton's Second Law", latex: 'a = g\\sin\\theta', description: 'Net acceleration down the frictionless slope.' },
      ],
      assumptions: [
        'The inclined surface is frictionless (μ = 0).',
        'Air resistance is negligible.',
        'Standard Earth gravity g = 9.81 m/s².',
      ],
      coordinateSystem: {
        origin: 'Center of mass of the block',
        xAxis: 'Parallel to the inclined plane, positive down the slope',
        yAxis: 'Perpendicular to the inclined plane, positive away from surface',
        angleConvention: 'θ measured above the horizontal ground',
      },
      physicsModel: {
        type: 'inclined_plane',
        parameters: { mass: 5, angle: 30, mu: 0, appliedForce: 0, gravity: 9.81 },
      },
      visualization: { type: 'inclined_plane' },
      warnings: [],
      needsClarification: false,
      hints: [
        'Start by identifying all forces acting on the block and drawing them from its center of mass.',
        'Rotate your coordinate axes so one axis is parallel to the incline and the other is perpendicular.',
        'Which trigonometric component of gravitational weight mg acts parallel to the 30° slope?',
        'Apply Newton’s Second Law along the slope: ma = mg sin(θ), so mass cancels out.',
      ],
      insights: {
        physicalSituation:
          'Because the block is constrained to move along the ramp, gravity splits into a component pressing into the ramp (balanced by the normal force) and an unbalanced component pulling the block down the slope.',
        whyEquationsApply: [
          'Choosing slope-aligned axes reduces motion to 1D along the plane with zero perpendicular acceleration.',
          'Since there is no friction, the parallel component mg sin(θ) is the sole net force.',
        ],
        importantObservations: [
          'Acceleration g sin(θ) is independent of the block’s mass on a frictionless plane.',
          'Normal force N = mg cos(θ) decreases as the incline becomes steeper.',
        ],
        commonMisconceptions: [
          'Confusing sin(θ) and cos(θ) when decomposing weight onto the ramp axes.',
          'Assuming Normal force always equals total weight mg even on tilted surfaces.',
        ],
      },
    },
  },
  {
    id: 'ex-projectile',
    label: 'Projectile Motion',
    topicBadge: '2D Kinematics',
    prompt:
      'A ball is launched at 20 m/s at an angle of 45 degrees above the horizontal. Ignore air resistance. Calculate its maximum height, time of flight, and horizontal range. Assume it lands at its launch height.',
    expectedSummary: 'H = 10.19 m · T = 2.88 s · R = 40.77 m',
    presetInterpretation: {
      problemType: 'projectile_motion',
      topic: '2D Kinematics & Projectile Motion',
      title: 'Angled Projectile Trajectory',
      summary: 'A ball launched at 20 m/s and 45° follows a symmetric parabolic trajectory.',
      objects: [{ id: 'ball_1', type: 'projectile', label: 'Launched Ball', mass: { value: 1, unit: 'kg' } }],
      knownVariables: [
        { symbol: 'v0', name: 'Launch Speed', value: 20, unit: 'm/s' },
        { symbol: 'theta', name: 'Launch Angle', value: 45, unit: 'deg' },
        { symbol: 'h0', name: 'Initial Height', value: 0, unit: 'm' },
      ],
      unknownVariables: [
        { symbol: 'H', name: 'Maximum Height', unit: 'm' },
        { symbol: 'T', name: 'Time of Flight', unit: 's' },
        { symbol: 'R', name: 'Horizontal Range', unit: 'm' },
      ],
      relevantEquations: [
        { label: 'Velocity Components', latex: 'v_x = v_0\\cos\\theta, \\; v_{y0} = v_0\\sin\\theta', description: 'Orthogonal launch velocity components.' },
        { label: 'Maximum Height', latex: 'H = \\frac{v_0^2 \\sin^2\\theta}{2g}', description: 'Peak vertical altitude where v_y = 0.' },
        { label: 'Time of Flight', latex: 'T = \\frac{2 v_0 \\sin\\theta}{g}', description: 'Total duration until returning to launch elevation.' },
        { label: 'Horizontal Range', latex: 'R = \\frac{v_0^2 \\sin(2\\theta)}{g}', description: 'Total horizontal distance traveled.' },
      ],
      assumptions: [
        'Air resistance is negligible.',
        'Uniform downward gravitational acceleration g = 9.81 m/s².',
        'Launch and landing elevations are equal (h₀ = 0 m).',
      ],
      coordinateSystem: {
        origin: 'Launch position (0, 0)',
        xAxis: 'Horizontal direction of motion, positive forward',
        yAxis: 'Vertical direction, positive upward',
        angleConvention: 'θ measured counterclockwise above +x axis',
      },
      physicsModel: {
        type: 'projectile_motion',
        parameters: { initialVelocity: 20, angle: 45, initialHeight: 0, mass: 1, gravity: 9.81 },
      },
      visualization: { type: 'projectile_motion' },
      warnings: [],
      needsClarification: false,
      hints: [
        'Decompose the 20 m/s launch velocity into independent horizontal (v_x) and vertical (v_{y0}) components.',
        'What is the vertical velocity v_y at the exact instant the ball reaches maximum height?',
        'Use v_y = v_{y0} - gt to find time to peak, then double it for symmetric flight time T.',
        'Multiply constant horizontal velocity v_x by total flight time T to find horizontal range R.',
      ],
      insights: {
        physicalSituation:
          'Horizontal motion proceeds at steady speed while vertical motion experiences constant downward acceleration g, tracing out a symmetric parabola.',
        whyEquationsApply: [
          'Orthogonal components are independent: horizontal acceleration is zero while vertical acceleration is -g.',
          'At 45° on level ground, sin(2θ) = 1 maximizes horizontal range for a given launch speed.',
        ],
        importantObservations: [
          'At peak height, total speed is not zero—it equals the constant horizontal component v_x.',
          'Time to ascend equals time to descend when landing at launch elevation.',
        ],
        commonMisconceptions: [
          'Assuming velocity is completely zero at maximum height (only v_y is zero).',
          'Forgetting to double the peak time when calculating full flight duration.',
        ],
      },
    },
  },
  {
    id: 'ex-newtons-second-law',
    label: "Newton's Second Law",
    topicBadge: 'Dynamics',
    prompt: 'A 10 kg object experiences a net horizontal force of 50 N. Calculate its acceleration.',
    expectedSummary: 'a = 5 m/s² · F_net = 50 N',
    presetInterpretation: {
      problemType: 'newtons_second_law',
      topic: 'Newtonian Mechanics',
      title: "Newton's Second Law Horizontal Force",
      summary: 'A 10 kg object accelerates under a net 50 N horizontal force.',
      objects: [{ id: 'obj_1', type: 'block', label: '10 kg Object', mass: { value: 10, unit: 'kg' } }],
      knownVariables: [
        { symbol: 'm', name: 'Mass', value: 10, unit: 'kg' },
        { symbol: 'F_app', name: 'Net Horizontal Force', value: 50, unit: 'N' },
        { symbol: 'mu', name: 'Friction Coefficient', value: 0, unit: '' },
      ],
      unknownVariables: [{ symbol: 'a', name: 'Acceleration', unit: 'm/s^2' }],
      relevantEquations: [
        { label: "Newton's Second Law", latex: 'F_{\\text{net}} = m a', description: 'Relates net force, mass, and acceleration.' },
      ],
      assumptions: [
        '50 N represents the net horizontal force (no additional opposing friction).',
        'Motion occurs along a horizontal surface.',
      ],
      coordinateSystem: {
        origin: 'Center of mass of object',
        xAxis: 'Horizontal direction of net force, positive right',
        yAxis: 'Vertical direction, positive upward',
        angleConvention: 'Force applied horizontally (φ = 0°)',
      },
      physicsModel: {
        type: 'newtons_second_law',
        parameters: { mass: 10, appliedForce: 50, forceAngle: 0, mu: 0, gravity: 9.81, time: 5 },
      },
      visualization: { type: 'newtons_second_law' },
      warnings: [],
      needsClarification: false,
      hints: [
        'Identify the net force acting along the horizontal axis.',
        'Recall Newton’s Second Law linking net force, mass, and acceleration.',
        'Rearrange F_net = ma to solve directly for a.',
      ],
      insights: {
        physicalSituation:
          'Vertical weight and normal force balance each other, leaving the 50 N horizontal force unbalanced to accelerate the 10 kg mass.',
        whyEquationsApply: [
          'Newton’s Second Law states acceleration equals net force divided by inertial mass.',
        ],
        importantObservations: [
          'Doubling the mass at constant force halves the acceleration.',
        ],
        commonMisconceptions: [
          'Confusing weight (mg = 98.1 N) with the horizontal accelerating force.',
        ],
      },
    },
  },
  {
    id: 'ex-constant-accel',
    label: 'Constant Acceleration',
    topicBadge: '1D Kinematics',
    prompt:
      'A car accelerates from rest at 3 m/s² for 5 seconds. Calculate its final velocity and displacement.',
    expectedSummary: 'v = 15 m/s · s = 37.5 m',
    presetInterpretation: {
      problemType: 'constant_acceleration',
      topic: '1D Kinematics',
      title: 'Uniformly Accelerating Car',
      summary: 'A car starts from rest and accelerates at 3 m/s² for 5 s.',
      objects: [{ id: 'car_1', type: 'car', label: 'Accelerating Car', mass: { value: 1200, unit: 'kg' } }],
      knownVariables: [
        { symbol: 'v0', name: 'Initial Velocity', value: 0, unit: 'm/s' },
        { symbol: 'a', name: 'Acceleration', value: 3, unit: 'm/s^2' },
        { symbol: 't', name: 'Time', value: 5, unit: 's' },
      ],
      unknownVariables: [
        { symbol: 'v', name: 'Final Velocity', unit: 'm/s' },
        { symbol: 's', name: 'Displacement', unit: 'm' },
      ],
      relevantEquations: [
        { label: 'Velocity-Time', latex: 'v = v_0 + a t', description: 'Final velocity under constant acceleration.' },
        { label: 'Displacement-Time', latex: 's = v_0 t + \\frac{1}{2}a t^2', description: 'Displacement over time interval t.' },
      ],
      assumptions: [
        'Starting "from rest" means initial velocity v₀ = 0 m/s.',
        'Acceleration remains constant at 3 m/s² over the 5 s interval.',
      ],
      coordinateSystem: {
        origin: 'Car starting position (x = 0 m at t = 0 s)',
        xAxis: 'Straight road along direction of motion',
        yAxis: 'Not active in 1D motion',
        angleConvention: 'Rectilinear 1D motion',
      },
      physicsModel: {
        type: 'constant_acceleration',
        parameters: { initialVelocity: 0, accelerationInput: 3, time: 5, mass: 1200 },
      },
      visualization: { type: 'constant_acceleration' },
      warnings: [],
      needsClarification: false,
      hints: [
        'Translate "from rest" into a numerical value for initial velocity v₀.',
        'Use v = v₀ + at to find velocity after 5 seconds.',
        'Remember displacement under constant acceleration uses ½at², not v_final × t.',
      ],
      insights: {
        physicalSituation:
          'Because velocity grows linearly from 0 to 15 m/s, the distance covered grows quadratically with time.',
        whyEquationsApply: [
          'Constant acceleration validates the standard SUVAT kinematic equations.',
        ],
        importantObservations: [
          'Displacement equals the triangular area under the velocity-time line: ½ × 5 s × 15 m/s = 37.5 m.',
        ],
        commonMisconceptions: [
          'Multiplying final velocity (15 m/s) by time (5 s) to get 75 m instead of using average velocity.',
        ],
      },
    },
  },
  {
    id: 'ex-friction',
    label: 'Horizontal Friction',
    topicBadge: 'Forces & Friction',
    prompt:
      'A 10 kg block is pulled horizontally with a force of 50 N across a horizontal surface. The coefficient of kinetic friction is 0.2. Calculate its acceleration. Assume g = 9.81 m/s².',
    expectedSummary: 'N = 98.1 N · F_f = 19.62 N · a = 3.038 m/s²',
    presetInterpretation: {
      problemType: 'newtons_second_law',
      topic: 'Newtonian Mechanics & Friction',
      title: 'Horizontal Pull with Kinetic Friction',
      summary: 'A 10 kg block pulled by 50 N against μ = 0.2 kinetic friction.',
      objects: [{ id: 'block_1', type: 'block', label: '10 kg Block', mass: { value: 10, unit: 'kg' } }],
      knownVariables: [
        { symbol: 'm', name: 'Mass', value: 10, unit: 'kg' },
        { symbol: 'F_app', name: 'Applied Force', value: 50, unit: 'N' },
        { symbol: 'mu', name: 'Kinetic Friction Coefficient', value: 0.2, unit: '' },
        { symbol: 'g', name: 'Gravity', value: 9.81, unit: 'm/s^2' },
      ],
      unknownVariables: [
        { symbol: 'N', name: 'Normal Force', unit: 'N' },
        { symbol: 'F_f', name: 'Friction Force', unit: 'N' },
        { symbol: 'a', name: 'Acceleration', unit: 'm/s^2' },
      ],
      relevantEquations: [
        { label: 'Normal Force', latex: 'N = mg', description: 'Vertical equilibrium on horizontal ground.' },
        { label: 'Kinetic Friction', latex: 'F_f = \\mu N', description: 'Opposing resistive force.' },
        { label: "Newton's Second Law", latex: 'a = \\frac{F_{\\text{app}} - F_f}{m}', description: 'Horizontal acceleration from net force.' },
      ],
      assumptions: [
        'Surface is flat and horizontal.',
        'Applied force acts horizontally (0°).',
        'g = 9.81 m/s².',
      ],
      coordinateSystem: {
        origin: 'Center of mass of the block',
        xAxis: 'Horizontal along the surface, positive in pull direction',
        yAxis: 'Vertical perpendicular to surface, positive upward',
        angleConvention: 'Horizontal force at φ = 0°',
      },
      physicsModel: {
        type: 'newtons_second_law',
        parameters: { mass: 10, appliedForce: 50, forceAngle: 0, mu: 0.2, gravity: 9.81, time: 5 },
      },
      visualization: { type: 'newtons_second_law' },
      warnings: [],
      needsClarification: false,
      hints: [
        'First find the normal force N supporting the 10 kg block vertically.',
        'Multiply N by the kinetic friction coefficient μ = 0.2 to find the opposing friction force.',
        'Subtract friction from the 50 N applied force to obtain net force, then divide by mass.',
      ],
      insights: {
        physicalSituation:
          'While 50 N pulls the block forward, kinetic friction (19.62 N) resists motion, leaving 30.38 N of net accelerating force.',
        whyEquationsApply: [
          'Vertical equilibrium determines the normal force, which directly sets the magnitude of kinetic friction.',
        ],
        importantObservations: [
          'Even though friction depends on mass via N = mg, the applied force does not, so acceleration depends on mass.',
        ],
        commonMisconceptions: [
          'Dividing the 50 N applied force directly by 10 kg without subtracting friction first.',
        ],
      },
    },
  },
  {
    id: 'ex-energy-work',
    label: 'Work & Energy',
    topicBadge: 'Work & Energy',
    prompt:
      'A 4 kg crate moving at 6 m/s at an elevation of 5 m is pushed 8 m horizontally by a 30 N force angled 25 degrees above the horizontal. Calculate its kinetic energy, gravitational potential energy, and mechanical work done.',
    expectedSummary: 'KE = 72 J · PE = 196.2 J · W ≈ 217.5 J',
    presetInterpretation: {
      problemType: 'energy_work',
      topic: 'Work, Energy & Power',
      title: 'Mechanical Energy & Angled Work',
      summary: 'A moving elevated 4 kg crate receives mechanical work from an angled 30 N force.',
      objects: [{ id: 'crate_1', type: 'block', label: '4 kg Crate', mass: { value: 4, unit: 'kg' } }],
      knownVariables: [
        { symbol: 'm', name: 'Mass', value: 4, unit: 'kg' },
        { symbol: 'v', name: 'Speed', value: 6, unit: 'm/s' },
        { symbol: 'h', name: 'Height', value: 5, unit: 'm' },
        { symbol: 'F', name: 'Applied Force', value: 30, unit: 'N' },
        { symbol: 'd', name: 'Displacement', value: 8, unit: 'm' },
        { symbol: 'theta', name: 'Force Angle', value: 25, unit: 'deg' },
      ],
      unknownVariables: [
        { symbol: 'KE', name: 'Kinetic Energy', unit: 'J' },
        { symbol: 'PE', name: 'Potential Energy', unit: 'J' },
        { symbol: 'W', name: 'Mechanical Work', unit: 'J' },
      ],
      relevantEquations: [
        { label: 'Kinetic Energy', latex: 'KE = \\frac{1}{2} m v^2', description: 'Translational kinetic energy.' },
        { label: 'Potential Energy', latex: 'PE = mgh', description: 'Gravitational potential energy relative to ground.' },
        { label: 'Mechanical Work', latex: 'W = Fd\\cos\\theta', description: 'Work performed by the parallel force component.' },
      ],
      assumptions: [
        'Gravitational potential energy reference h = 0 m is at ground level.',
        'Applied force remains constant over the 8 m displacement.',
      ],
      coordinateSystem: {
        origin: 'Ground level beneath crate starting position',
        xAxis: 'Horizontal along displacement direction',
        yAxis: 'Vertical upward',
        angleConvention: 'θ = 25° between force vector F and displacement d',
      },
      physicsModel: {
        type: 'energy_work',
        parameters: {
          mass: 4,
          initialVelocity: 6,
          initialHeight: 5,
          appliedForce: 30,
          distance: 8,
          forceAngle: 25,
          time: 4,
          gravity: 9.81,
        },
      },
      visualization: { type: 'energy_work' },
      warnings: [],
      needsClarification: false,
      hints: [
        'Compute kinetic energy KE = ½mv² and potential energy PE = mgh independently.',
        'Only the component of force parallel to displacement does mechanical work.',
        'Multiply F × d × cos(25°) to find the work done.',
      ],
      insights: {
        physicalSituation:
          'Energy is a scalar quantity: translational motion gives kinetic energy, altitude gives potential energy, and the horizontal component of the 30 N pull transfers additional energy as work.',
        whyEquationsApply: [
          'Work equals the dot product F · d = Fd cos(θ) for a constant force along a straight path.',
        ],
        importantObservations: [
          'Vertical force component F sin(25°) is perpendicular to horizontal displacement and does zero work.',
        ],
        commonMisconceptions: [
          'Using W = F × d without multiplying by cos(25°), or using sin(25°) instead of cos(25°).',
        ],
      },
    },
  },
  {
    id: 'ex-momentum-collision',
    label: 'Momentum & Collisions',
    topicBadge: 'Momentum & Impulse',
    prompt:
      'A 4 kg cart moving right at 6 m/s collides elastically head-on with a 2 kg cart initially at rest. Calculate total momentum, final velocities of both carts, and impulse.',
    expectedSummary: 'p_tot = 24 kg·m/s · v₁′ = 2 m/s · v₂′ = 8 m/s',
    presetInterpretation: {
      problemType: 'momentum_impulse',
      topic: 'Momentum & Collisions',
      title: '1D Elastic Two-Cart Collision',
      summary: 'A 4 kg cart strikes a stationary 2 kg cart in a perfectly elastic collision (e = 1).',
      objects: [
        { id: 'cart_1', type: 'cart', label: '4 kg Cart', mass: { value: 4, unit: 'kg' } },
        { id: 'cart_2', type: 'cart', label: '2 kg Cart', mass: { value: 2, unit: 'kg' } },
      ],
      knownVariables: [
        { symbol: 'm1', name: 'Mass 1', value: 4, unit: 'kg' },
        { symbol: 'v1', name: 'Initial Velocity 1', value: 6, unit: 'm/s' },
        { symbol: 'm2', name: 'Mass 2', value: 2, unit: 'kg' },
        { symbol: 'v2', name: 'Initial Velocity 2', value: 0, unit: 'm/s' },
        { symbol: 'e', name: 'Coefficient of Restitution', value: 1, unit: '' },
      ],
      unknownVariables: [
        { symbol: 'p_tot', name: 'Total Momentum', unit: 'kg·m/s' },
        { symbol: 'v1f', name: 'Final Velocity 1', unit: 'm/s' },
        { symbol: 'v2f', name: 'Final Velocity 2', unit: 'm/s' },
      ],
      relevantEquations: [
        { label: 'Momentum Conservation', latex: 'm_1 v_1 + m_2 v_2 = m_1 v_1\' + m_2 v_2\'', description: 'Total momentum is conserved without external horizontal forces.' },
        { label: 'Restitution Law', latex: 'e = \\frac{v_2\' - v_1\'}{v_1 - v_2}', description: 'Relative separation speed equals relative approach speed for e = 1.' },
      ],
      assumptions: [
        'Track is horizontal and frictionless during the brief impact.',
        'Elastic collision means coefficient of restitution e = 1 (ΔKE = 0).',
      ],
      coordinateSystem: {
        origin: 'Point of impact along the straight track',
        xAxis: 'Positive to the right along the track',
        yAxis: 'Vertical forces balanced',
        angleConvention: '1D signed velocities (+ right, - left)',
      },
      physicsModel: {
        type: 'momentum_impulse',
        parameters: {
          mass: 4,
          initialVelocity: 6,
          mass2: 2,
          velocity2: 0,
          restitution: 1,
          time: 0.1,
        },
      },
      visualization: { type: 'momentum_impulse' },
      warnings: [],
      needsClarification: false,
      hints: [
        'Compute initial total momentum p_tot = m₁v₁ + m₂v₂ before the collision.',
        'Because the collision is elastic (e = 1), relative speed of separation equals relative speed of approach.',
        'Solve the momentum conservation equation simultaneously with v₂′ - v₁′ = v₁ - v₂.',
      ],
      insights: {
        physicalSituation:
          'When a heavier 4 kg cart hits a lighter stationary 2 kg cart elastically, both continue forward: the heavier cart slows to 2 m/s while transferring impulse to launch the lighter cart at 8 m/s.',
        whyEquationsApply: [
          'Internal collision forces are equal and opposite (Newton’s 3rd Law), conserving total linear momentum.',
        ],
        importantObservations: [
          'Try dragging the Restitution slider from e = 1 down to e = 0 to observe how ΔKE becomes negative while total momentum remains fixed.',
        ],
        commonMisconceptions: [
          'Treating momentum as scalar without signs when objects rebound in opposite directions.',
        ],
      },
    },
  },
  {
    id: 'ex-circular-motion',
    label: 'Circular Motion',
    topicBadge: 'Circular Dynamics',
    prompt:
      'A 1.5 kg ball swings in a horizontal circle of radius 2.5 m at a constant speed of 8 m/s. Calculate its centripetal acceleration, centripetal force, and orbital period.',
    expectedSummary: 'a_c = 25.6 m/s² · F_c = 38.4 N · T ≈ 1.963 s',
    presetInterpretation: {
      problemType: 'circular_motion',
      topic: 'Uniform Circular Motion',
      title: 'Horizontal Circular Orbit Dynamics',
      summary: 'A 1.5 kg mass moves at 8 m/s along a circle of radius 2.5 m under inward centripetal force.',
      objects: [{ id: 'ball_1', type: 'particle', label: '1.5 kg Orbiting Mass', mass: { value: 1.5, unit: 'kg' } }],
      knownVariables: [
        { symbol: 'm', name: 'Mass', value: 1.5, unit: 'kg' },
        { symbol: 'v', name: 'Tangential Speed', value: 8, unit: 'm/s' },
        { symbol: 'r', name: 'Path Radius', value: 2.5, unit: 'm' },
      ],
      unknownVariables: [
        { symbol: 'a_c', name: 'Centripetal Acceleration', unit: 'm/s^2' },
        { symbol: 'F_c', name: 'Centripetal Force', unit: 'N' },
        { symbol: 'T', name: 'Orbital Period', unit: 's' },
      ],
      relevantEquations: [
        { label: 'Centripetal Acceleration', latex: 'a_c = \\frac{v^2}{r}', description: 'Inward radial acceleration turning the velocity vector.' },
        { label: 'Centripetal Force', latex: 'F_c = \\frac{mv^2}{r}', description: 'Net inward force required to sustain circular path.' },
        { label: 'Orbital Period', latex: 'T = \\frac{2\\pi r}{v}', description: 'Time for one complete 2π rad revolution.' },
      ],
      assumptions: [
        'Speed remains constant (uniform circular motion, zero tangential acceleration).',
        'Radius stays fixed at 2.5 m.',
      ],
      coordinateSystem: {
        origin: 'Center of the circular path',
        xAxis: 'Radial-tangential polar frame rotating with the object',
        yAxis: 'Perpendicular to orbital plane',
        angleConvention: 'v is tangent to the circle; F_c points radially inward',
      },
      physicsModel: {
        type: 'circular_motion',
        parameters: {
          mass: 1.5,
          initialVelocity: 8,
          radius: 2.5,
        },
      },
      visualization: { type: 'circular_motion' },
      warnings: [],
      needsClarification: false,
      hints: [
        'Even at constant speed, changing velocity direction produces inward acceleration a_c = v² / r.',
        'Multiply mass m by centripetal acceleration a_c to find the required inward centripetal force.',
        'Divide circumference 2πr by speed v to obtain the period T for one full revolution.',
      ],
      insights: {
        physicalSituation:
          'Velocity is always tangent to the circle while the net force points strictly toward the center, perpendicular to motion—turning the path without changing kinetic energy.',
        whyEquationsApply: [
          'In uniform circular motion, inward radial force alters velocity direction at constant magnitude v.',
        ],
        importantObservations: [
          'Doubling tangential speed v quadruples the required centripetal force F_c.',
        ],
        commonMisconceptions: [
          'Drawing an outward "centrifugal force" on the free-body diagram in an inertial frame.',
        ],
      },
    },
  },
];
