/**
 * Custom SVG Icons matching Moon Exchange design system.
 * Direct replacements for matching lucide-react-native icons.
 */
import React from 'react';
import Svg, { Path, Circle, Rect, SvgProps } from 'react-native-svg';

export interface IconProps extends SvgProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export const AreaIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#3E63DD',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path fill={color} fillRule="evenodd" d="M3 19.502v-4.5l5.3-6.2a1 1 0 0 1 1.5 0l3.2 3.5 5.3-6.6a1 1 0 0 1 1.7.6v13.2zm-1 1.5h20v1.5H2z" clipRule="evenodd"/>
  </Svg>
);

export const ArrowRightIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M5 12h14M12 5l7 7-7 7"/>
  </Svg>
);

export const AwardIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="m15.477 12.89 1.515 8.527a.501.501 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.47l1.514-8.525"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M18 8A6 6 0 1 1 6 8a6 6 0 0 1 12 0"/>
  </Svg>
);

export const BitcoinIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M11.766 19.089c4.924.868 6.14-6.025 1.216-6.894m-1.216 6.894-3.94-.695m3.94.695-.346 1.97m-3.593-2.665-1.968-.347m1.968.347-.348 1.97m.348-1.97 2.431-13.787M9.043 11.5l3.94.694c4.924.869 6.14-6.025 1.215-6.893h0m0 0-3.94-.695m3.94.695zm0 0 .347-1.97m-4.287 1.275L8.289 4.26m1.969.347.347-1.97"/>
  </Svg>
);

export const BotIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M12 8V4H8M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2M2 14h2M20 14h2M15 13v2M9 13v2"/>
  </Svg>
);

export const BrainIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M12 5.001a2.999 2.999 0 1 0-5.996.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588 4 4 0 1 0 7.967.517z"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M12 5.001a2.999 2.999 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588 4 4 0 1 1-7.967.517z"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M15 13a4.5 4.5 0 0 1-3-4 4.5 4.5 0 0 1-3 4M17.6 6.5a3 3 0 0 0 .399-1.375M6.004 5.125A3 3 0 0 0 6.402 6.5M3.477 10.896a4 4 0 0 1 .585-.396M19.938 10.5q.31.172.585.396M6 18a4 4 0 0 1-1.967-.516M19.967 17.484A4 4 0 0 1 18 18"/>
  </Svg>
);

export const BriefcaseIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#3E63DD',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path fill={color} fillRule="evenodd" d="M9 3h6a2 2 0 0 1 2 2v1h3a2 2 0 0 1 2 2v4.5h-8.5V12h-3v.5H2V8a2 2 0 0 1 2-2h3V5a2 2 0 0 1 2-2m0 2v1h6V5zm-7 9h8.5v1.5h3V14H22v5a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z" clipRule="evenodd"/>
  </Svg>
);

export const CandlesIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#3E63DD',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path fill={color} fillRule="evenodd" d="M6 2h2v3h1.5a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H8v5H6v-5H4.5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1H6zm10 2h2v5h1.5a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H18v4h-2v-4h-1.5a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1H16z" clipRule="evenodd"/>
  </Svg>
);

export const ChartNoAxesColumnIncreasingIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M12 20V10M18 20V4M6 20v-4"/>
  </Svg>
);

export const ChartPieIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M20.999 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.95c-.55-.056-.998.397-.998.95v8a1 1 0 0 0 1 1z"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M21.21 15.888A10 10 0 1 1 8 2.828"/>
  </Svg>
);

export const ChevronsUpDownIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="m7 15 5 5 5-5M7 9l5-5 5 5"/>
  </Svg>
);

export const CircleIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10"/>
  </Svg>
);

export const ClockIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M12 6v6l4 2"/>
  </Svg>
);

export const CoffeeIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M10 2v2M14 2v2M16 8a1 1 0 0 1 1 1v7m-1-8H4a1 1 0 0 0-1 1v8a4 4 0 0 0 4 4h6a4 4 0 0 0 4-4v-1m-1-8h2a4 4 0 1 1 0 8h-1M6 2v2"/>
  </Svg>
);

export const CompassIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="m16.24 7.762-1.804 5.41a2 2 0 0 1-1.265 1.266L7.76 16.242l1.804-5.411a2 2 0 0 1 1.265-1.265z"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10"/>
  </Svg>
);

export const ExternalLinkIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
  </Svg>
);

export const EyeOffIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M10.732 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49M14.084 14.156a3 3 0 0 1-4.242-4.242"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M17.48 17.498a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143M2 2l20 20"/>
  </Svg>
);

export const FileCheckIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M14 2v4a2 2 0 0 0 2 2h4M9 15l2 2 4-4"/>
  </Svg>
);

export const FingerprintIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4M14 13.121c0 2.38 0 6.38-1 8.88M17.29 21.02c.12-.6.43-2.3.5-3.02M2 12a10 10 0 0 1 18-6M2 16h.01M21.8 16c.2-2 .132-5.354 0-6"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2M8.65 22c.21-.66.45-1.32.57-2M9 6.8a6 6 0 0 1 9 5.2v2"/>
  </Svg>
);

export const FlashlightIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12zM6 6h12"/><Circle cx="12" cy="12" r=".875" fill={color}/>
  </Svg>
);

export const GemIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M6 3h12l4 6-10 13L2 9z"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M11 3 8 9l4 13 4-13-3-6M2 9h20"/>
  </Svg>
);

export const GraduationCapIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M21.42 10.922a1 1 0 0 0-.018-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0zM22 10v6"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M6 12.5V16c0 .796.632 1.559 1.757 2.121S10.41 19 12 19s3.117-.316 4.243-.879C17.368 17.56 18 16.796 18 16v-3.5"/>
  </Svg>
);

export const Grid3x3Icon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M3 9h18M3 15h18M9 3v18M15 3v18"/>
  </Svg>
);

export const GridIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#3E63DD',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path fill={color} fillRule="evenodd" d="M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1m11 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1m11 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1" clipRule="evenodd"/>
  </Svg>
);

export const HandshakeIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="m11 17 2 2a2.12 2.12 0 1 0 3-3"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="m14 14 2.5 2.5a2.122 2.122 0 0 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a2.121 2.121 0 0 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="m21 3 1 11h-2M3 3 2 14l6.5 6.5a2.121 2.121 0 0 0 3-3M3 4h8"/>
  </Svg>
);

export const HeartPulseIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>
  </Svg>
);

export const HomeIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#3E63DD',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path fill={color} fillRule="evenodd" d="M11.3 2.598a1 1 0 0 1 1.4 0l8 7.2a1 1 0 0 1 .3.8v9.4a2 2 0 0 1-2 2h-4v-6.5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v6.5H5a2 2 0 0 1-2-2v-9.4a1 1 0 0 1 .3-.8z" clipRule="evenodd"/>
  </Svg>
);

export const HouseIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M3 10a2 2 0 0 1 .709-1.529l7-5.999a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 9.998v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
  </Svg>
);

export const ImageIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2"/><Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M11 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0M21 15l-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>
  </Svg>
);

export const InfoIcon: React.FC<IconProps> = ({
  size = 24,
  color = '#A2A6B0',
  strokeWidth = 1.75,
  ...props
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
    <Path stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={strokeWidth} d="M22 12c0 5.523-4.477 10-10 10S2 17.523 2 12 6.477 2 12 2s10 4.477 10 10M12 16v-4M12 8h.01"/>
  </Svg>
);

// Lucide / drop-in aliases
export {
  AreaIcon as Area,
  ArrowRightIcon as ArrowRight,
  AwardIcon as Award,
  BitcoinIcon as Bitcoin,
  BotIcon as Bot,
  BrainIcon as Brain,
  BriefcaseIcon as Briefcase,
  CandlesIcon as Candles,
  CandlesIcon as CandlestickChart,
  ChartNoAxesColumnIncreasingIcon as BarChart2,
  ChartNoAxesColumnIncreasingIcon as ChartNoAxesColumnIncreasing,
  ChartPieIcon as ChartPie,
  ChartPieIcon as PieChart,
  ChevronsUpDownIcon as ChevronsUpDown,
  CircleIcon as Circle,
  ClockIcon as Clock,
  CoffeeIcon as Coffee,
  CompassIcon as Compass,
  ExternalLinkIcon as ExternalLink,
  EyeOffIcon as EyeOff,
  FileCheckIcon as FileCheck,
  FingerprintIcon as Fingerprint,
  FlashlightIcon as Flashlight,
  GemIcon as Gem,
  GraduationCapIcon as GraduationCap,
  Grid3x3Icon as Grid3x3,
  GridIcon as Grid,
  GridIcon as LayoutGrid,
  HandshakeIcon as Handshake,
  HeartPulseIcon as HeartPulse,
  HomeIcon as Home,
  HouseIcon as House,
  ImageIcon as ImageIconComponent,
  InfoIcon as Info,
};
