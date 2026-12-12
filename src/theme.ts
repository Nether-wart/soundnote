import {
  createDarkTheme,
  createLightTheme,
  type BrandVariants,
  type Theme,
} from '@fluentui/react-components'

/**
 * Soundnote brand ramp. Anchored around the app's original blue accent so the
 * identity survives the move to Fluent UI v9.
 */
const brand: BrandVariants = {
  10: '#051018',
  20: '#07192a',
  30: '#0a2236',
  40: '#0d2c45',
  50: '#103655',
  60: '#143f66',
  70: '#184a78',
  80: '#1d578d',
  90: '#2365a3',
  100: '#2b74b8',
  110: '#3d88c9',
  120: '#57a0db',
  130: '#78b8e9',
  140: '#9bd0f4',
  150: '#c0e4fb',
  160: '#e0f3fe',
}

const fontFamilyBase =
  "'Segoe UI Variable Text', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', system-ui, sans-serif"

const fontFamilyMonospace = "'Cascadia Code', 'JetBrains Mono', Consolas, monospace"

const shared: Partial<Theme> = {
  fontFamilyBase,
  fontFamilyMonospace,
  borderRadiusSmall: '4px',
  borderRadiusMedium: '6px',
  borderRadiusLarge: '10px',
  borderRadiusXLarge: '14px',
}

const darkOverrides: Partial<Theme> = {
  colorNeutralBackground1: '#1b1c20',
  colorNeutralBackground2: '#202227',
  colorNeutralBackground3: '#25272c',
  colorNeutralBackground4: '#2a2d33',
  colorNeutralBackground5: '#303339',
  colorNeutralBackground6: '#383c43',
  colorNeutralBackgroundInverted: '#e7e9ec',
  colorNeutralBackground1Hover: '#23252b',
  colorNeutralBackground1Pressed: '#191a1e',
  colorNeutralBackground1Selected: '#2a2d34',
  colorNeutralBackground2Hover: '#272a30',
  colorNeutralBackground2Pressed: '#1f2126',
  colorNeutralBackground2Selected: '#2e3138',
  colorNeutralBackground3Hover: '#2b2e34',
  colorNeutralBackground3Pressed: '#26282e',
  colorNeutralBackground3Selected: '#32353c',
  colorSubtleBackground: 'transparent',
  colorSubtleBackgroundHover: '#2a2d33',
  colorSubtleBackgroundPressed: '#23252a',
  colorSubtleBackgroundSelected: '#2e3138',
  colorNeutralStroke1: '#363940',
  colorNeutralStroke1Hover: '#42464f',
  colorNeutralStroke1Pressed: '#4d525c',
  colorNeutralStroke2: '#2e3137',
  colorNeutralStroke3: '#272a30',
  colorNeutralStrokeAccessible: '#9aa0a9',
  colorNeutralStrokeDisabled: '#3a3d44',
  colorNeutralForeground1: '#e7e9ec',
  colorNeutralForeground2: '#c3c7cd',
  colorNeutralForeground3: '#9398a1',
  colorNeutralForeground4: '#6e737b',
  colorNeutralForegroundDisabled: '#5f646c',
  colorNeutralForegroundOnBrand: '#ffffff',
  shadow4: '0 2px 8px rgba(0, 0, 0, 0.24)',
  shadow8: '0 6px 18px rgba(0, 0, 0, 0.32)',
  shadow16: '0 14px 40px -18px rgba(0, 0, 0, 0.62)',
  shadow28: '0 24px 64px -22px rgba(0, 0, 0, 0.72)',
  shadow64: '0 32px 88px -24px rgba(0, 0, 0, 0.8)',
}

export const soundnoteDarkTheme: Theme = {
  ...createDarkTheme(brand),
  ...shared,
  ...darkOverrides,
}

export const soundnoteLightTheme: Theme = {
  ...createLightTheme(brand),
  ...shared,
}
