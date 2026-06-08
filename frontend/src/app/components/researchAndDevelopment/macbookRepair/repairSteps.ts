export type PartId =
  | 'pentalobeScrews'
  | 'lowerCase'
  | 'batteryConnector'
  | 'cowlingsAndCables'
  | 'audioBoard'
  | 'usbcBoard'
  | 'speakers'
  | 'battery'
  | 'trackpad'
  | 'logicBoard'
  | 'touchId';

export interface ScrewSpec {
  count: number;
  length: string;
  driver: string;
  color: string;
  note?: string;
}

export interface RepairStep {
  index: number;
  id: string;
  title: string;
  subtitle: string;
  targetParts: PartId[];
  removedParts: PartId[];
  tools: string[];
  screws?: ScrewSpec[];
  instructions: string[];
  warning?: string;
  difficulty: 'Easy' | 'Moderate' | 'Difficult';
  /** Camera position in world units relative to center */
  camPos: [number, number, number];
  /** Camera look-at target */
  camTarget: [number, number, number];
  /** Suggested exploded factor (0 = assembled, 1 = fully exploded) */
  explodedFactor: number;
}

export const IFIXIT_DEVICE_URL =
  'https://www.ifixit.com/Device/MacBook_Air_13%22_Late_2020';
export const IFIXIT_GUIDE_URL =
  'https://www.ifixit.com/Guide/MacBook+Air+13-Inch+Late+2020+Logic+Board+Replacement/142562';

export const REPAIR_STEPS: RepairStep[] = [
  {
    index: 0,
    id: 'overview',
    title: 'Overview — M1 MacBook Air (A2337)',
    subtitle: 'Late 2020 · Fanless Architecture · Inverted Bottom-Up View',
    targetParts: [],
    removedParts: [],
    tools: ['ESD Mat', 'Magnetic Screw Tray'],
    instructions: [
      'Power down your MacBook Air completely and close the lid.',
      'Flip the laptop upside down onto a soft, static-safe surface with the hinge facing away from you.',
      'Click any step below—or click directly on components in the 3D view—to step through disassembly.',
    ],
    warning:
      'Disable Auto Boot if possible on your macOS version, or disconnect the battery immediately after lifting the lower case.',
    difficulty: 'Easy',
    camPos: [0, 26, 28],
    camTarget: [0, 0, 0],
    explodedFactor: 0,
  },
  {
    index: 1,
    id: 'pentalobe-screws',
    title: 'Remove 10 P5 Pentalobe Screws',
    subtitle: 'Keep screws sorted by length on a magnetic mat',
    targetParts: ['pentalobeScrews'],
    removedParts: ['pentalobeScrews'],
    tools: ['P5 Pentalobe Driver', 'Magnetic Project Mat'],
    screws: [
      { count: 2, length: '7.9 mm', driver: 'P5', color: '#f59e0b', note: 'Rear hinge corners' },
      { count: 2, length: '7.3 mm', driver: 'P5', color: '#38bdf8', note: 'Rear center hinge' },
      { count: 6, length: '2.6 mm', driver: 'P5', color: '#cbd5e1', note: 'Front & side perimeter' },
    ],
    instructions: [
      'Use a P5 Pentalobe driver to remove all 10 external screws securing the aluminum lower case.',
      'Record exact screw positions: two 7.9 mm screws sit at the outer hinge corners, two 7.3 mm screws along the inner hinge edge, and six short 2.6 mm screws along the front and sides.',
    ],
    warning:
      'Mixing screw lengths during reassembly can puncture or permanently deform internal components and the chassis.',
    difficulty: 'Easy',
    camPos: [0, 28, 16],
    camTarget: [0, 0.4, 0],
    explodedFactor: 0,
  },
  {
    index: 2,
    id: 'lower-case',
    title: 'Lift Off Aluminum Lower Case',
    subtitle: 'Release hidden internal clips and slide free',
    targetParts: ['lowerCase'],
    removedParts: ['pentalobeScrews', 'lowerCase'],
    tools: ['Suction Handle', 'Opening Pick', 'Spudger'],
    instructions: [
      'Place a suction handle near the front lip of the lower case and pull gently upward to pop the front clips loose.',
      'Work an opening pick carefully along the left and right edges to disengage the side retaining clips.',
      'Slide the cover slightly toward the front edge to unhook it from the hinge clips and lift straight off.',
    ],
    difficulty: 'Easy',
    camPos: [20, 24, 24],
    camTarget: [0, 1.5, 0],
    explodedFactor: 0,
  },
  {
    index: 3,
    id: 'battery-connector',
    title: 'Disconnect Battery (Safety First)',
    subtitle: 'Isolate power before touching any other component',
    targetParts: ['batteryConnector'],
    removedParts: ['pentalobeScrews', 'lowerCase', 'batteryConnector'],
    tools: ['Spudger', 'Tweezers'],
    instructions: [
      'Locate the battery data/power connector on the right edge of the logic board near the central battery cells.',
      'Peel back the small protective black tape tab over the locking arm.',
      'Flip up the thin metal retaining bail and slide the battery flex cable gently away from the socket using a plastic spudger.',
    ],
    warning:
      'Never use metal tools to pry battery connectors. Disconnect power before loosening any screws on the logic board.',
    difficulty: 'Easy',
    camPos: [8, 16, 13],
    camTarget: [2.2, 0.6, 0.6],
    explodedFactor: 0,
  },
  {
    index: 4,
    id: 'cowlings-cables',
    title: 'Remove Cowlings & Disconnect Flex Cables',
    subtitle: 'Clear display, trackpad, audio, and antenna ribbons',
    targetParts: ['cowlingsAndCables'],
    removedParts: ['pentalobeScrews', 'lowerCase', 'batteryConnector', 'cowlingsAndCables'],
    tools: ['T3 Torx Driver', 'T4 Torx Driver', 'Spudger', 'ESD Tweezers'],
    screws: [
      { count: 2, length: 'Cowling screws', driver: 'T3/T4', color: '#a78bfa', note: 'Audio & display brackets' },
    ],
    instructions: [
      'Remove the protective metal connector brackets covering the audio board, display flex, and antenna leads.',
      'Use the flat end of a plastic spudger to pop up press-fit connectors straight vertically—never pry diagonally.',
      'Flip up ZIF latches for the trackpad and keyboard flex cables before sliding the ribbons gently out.',
    ],
    difficulty: 'Moderate',
    camPos: [-6, 17, 14],
    camTarget: [0, 0.7, -3.6],
    explodedFactor: 0,
  },
  {
    index: 5,
    id: 'audio-board',
    title: 'Remove Audio Daughterboard (3.5 mm Jack)',
    subtitle: 'Right-flank headphone jack assembly',
    targetParts: ['audioBoard'],
    removedParts: [
      'pentalobeScrews',
      'lowerCase',
      'batteryConnector',
      'cowlingsAndCables',
      'audioBoard',
    ],
    tools: ['T3/T4 Torx Driver', 'ESD Tweezers', 'Spudger'],
    instructions: [
      'Verify the audio board connector cover and ribbon cable are fully disconnected.',
      'Unfasten the securing Torx screws anchoring the audio board to the upper case.',
      'Angle the board gently inward to clear the 3.5 mm headphone jack from the chassis cutout and lift out.',
    ],
    warning:
      'If replacing the audio board, match the exact finish color variant for your A2337 chassis.',
    difficulty: 'Moderate',
    camPos: [19, 15, -4],
    camTarget: [10.8, 0.8, -5.8],
    explodedFactor: 0,
  },
  {
    index: 6,
    id: 'usbc-board',
    title: 'Remove USB-C / Thunderbolt I/O Board',
    subtitle: 'Left-flank dual USB-C / USB 4 daughterboard',
    targetParts: ['usbcBoard'],
    removedParts: [
      'pentalobeScrews',
      'lowerCase',
      'batteryConnector',
      'cowlingsAndCables',
      'audioBoard',
      'usbcBoard',
    ],
    tools: ['T5 Torx Driver', 'Spudger'],
    instructions: [
      'Disconnect the short flex bridge linking the USB-C board to the M1 logic board.',
      'Remove the T5 Torx bracket screws holding the dual USB-C port shroud tight against the side wall.',
      'Slide the modular I/O board inward away from the chassis cutouts and lift straight out.',
    ],
    difficulty: 'Moderate',
    camPos: [-20, 15, -4],
    camTarget: [-11.5, 0.8, -4.5],
    explodedFactor: 0,
  },
  {
    index: 7,
    id: 'speakers',
    title: 'Remove Left & Right Stereo Speakers',
    subtitle: 'Molded acoustic enclosures flanking the battery',
    targetParts: ['speakers'],
    removedParts: [
      'pentalobeScrews',
      'lowerCase',
      'batteryConnector',
      'cowlingsAndCables',
      'audioBoard',
      'usbcBoard',
      'speakers',
    ],
    tools: ['T3/T5 Torx Driver', 'Spudger'],
    instructions: [
      'Disconnect both speaker wire connectors at the logic board.',
      'Unfasten the Torx mounting screws at each speaker enclosure and gently lift out the left and right acoustic chambers.',
      'Removing the speakers exposes full access to the outer battery adhesive pull-tabs.',
    ],
    difficulty: 'Moderate',
    camPos: [0, 21, 20],
    camTarget: [0, 0.7, 2.2],
    explodedFactor: 0,
  },
  {
    index: 8,
    id: 'battery',
    title: 'Lift Out A2389 Battery Pack',
    subtitle: '4-cell lithium-polymer battery (49.9 Wh)',
    targetParts: ['battery'],
    removedParts: [
      'pentalobeScrews',
      'lowerCase',
      'batteryConnector',
      'cowlingsAndCables',
      'audioBoard',
      'usbcBoard',
      'speakers',
      'battery',
    ],
    tools: ['Tweezers', 'Isopropyl Alcohol (if adhesive breaks)', 'Nylon Card'],
    instructions: [
      'Grip each white stretch-release pull tab firmly and pull low and steady parallel to the chassis.',
      'If a tab snaps, apply a small amount of >90% isopropyl alcohol along the cell edge to soften the adhesive—never force or bend the cells.',
      'Lift the 4-cell A2389 battery straight up out of the palm rest bay.',
    ],
    warning:
      'Never puncture, bend, or pry lithium-ion cells with sharp metal tools. Damaged cells pose a fire hazard.',
    difficulty: 'Difficult',
    camPos: [0, 20, 22],
    camTarget: [0, 1.0, 2.6],
    explodedFactor: 0,
  },
  {
    index: 9,
    id: 'trackpad',
    title: 'Remove Force Touch Trackpad',
    subtitle: 'Modular glass haptic trackpad assembly',
    targetParts: ['trackpad'],
    removedParts: [
      'pentalobeScrews',
      'lowerCase',
      'batteryConnector',
      'cowlingsAndCables',
      'audioBoard',
      'usbcBoard',
      'speakers',
      'battery',
      'trackpad',
    ],
    tools: ['T5 Torx Driver', 'ESD Tweezers'],
    instructions: [
      'With the battery cleared, remove the perimeter Torx screws anchoring the Force Touch trackpad bracket.',
      'Detach the trackpad flex cable carefully from the underside.',
      'Lift the trackpad out vertically through the battery bay cutout.',
    ],
    warning:
      'Replacement trackpads require post-repair calibration for uniform Force Touch click pressure.',
    difficulty: 'Moderate',
    camPos: [0, 19, 20],
    camTarget: [0, 0.4, 5.2],
    explodedFactor: 0,
  },
  {
    index: 10,
    id: 'logic-board',
    title: 'Extract M1 Logic Board & Heat Spreader',
    subtitle: 'Fanless Apple M1 SoC + integrated passive aluminum spreader',
    targetParts: ['logicBoard', 'touchId'],
    removedParts: [
      'pentalobeScrews',
      'lowerCase',
      'batteryConnector',
      'cowlingsAndCables',
      'audioBoard',
      'usbcBoard',
      'speakers',
      'battery',
      'trackpad',
      'logicBoard',
      'touchId',
    ],
    tools: ['T3/T4/T5 Torx Drivers', 'ESD Tweezers', 'Spudger'],
    instructions: [
      'Confirm every flex cable—display, Wi-Fi/BT antennas, keyboard, Touch ID, and I/O links—is lifted clear of the board.',
      'Remove the remaining Torx screws securing the L-shaped M1 logic board and its attached left-side aluminum heat spreader.',
      'Lift the logic board upward slowly while checking for any snagged ribbon cables.',
      'Unfasten the paired Touch ID sensor board if transferring it along with the logic board.',
    ],
    warning:
      'Do NOT detach the heat spreader from the logic board. Touch ID is cryptographically paired to the factory logic board—swapping boards without its paired Touch ID disables biometric unlock.',
    difficulty: 'Difficult',
    camPos: [-12, 21, 14],
    camTarget: [-1.5, 1.4, -4.5],
    explodedFactor: 0,
  },
  {
    index: 11,
    id: 'exploded',
    title: 'Full Exploded Teardown View',
    subtitle: 'Inspect every major M1 MacBook Air A2337 subassembly',
    targetParts: [],
    removedParts: [
      'pentalobeScrews',
      'lowerCase',
      'batteryConnector',
      'cowlingsAndCables',
      'audioBoard',
      'usbcBoard',
      'speakers',
      'battery',
      'trackpad',
      'logicBoard',
      'touchId',
    ],
    tools: ['Full Precision Driver Kit'],
    instructions: [
      'Use the Exploded slider to smoothly expand or collapse all internal layers.',
      'Orbit with left-drag, zoom with scroll wheel, and pan with right-drag.',
      'Click any floating component to jump directly to its removal step and warnings.',
    ],
    difficulty: 'Easy',
    camPos: [26, 26, 30],
    camTarget: [0, 3.2, 0],
    explodedFactor: 1,
  },
];
