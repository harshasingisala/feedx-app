import React from 'react';
import { View, StyleSheet, StyleProp } from 'react-native';
import {
  Home,
  Compass,
  GraduationCap,
  Users,
  User,
  Briefcase,
  Calendar,
  Layers,
  Map,
  TrendingUp,
  Award,
  Flame,
  Puzzle,
  Zap,
  BookOpen,
  Cpu,
  Megaphone,
  ShieldAlert,
  CreditCard,
  QrCode,
  Search,
  SlidersHorizontal,
  Bookmark,
  Heart,
  Share2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Info,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Settings,
  Lock,
  Upload,
  Download,
  Circle,
} from 'lucide-react-native';
import { useTheme } from '@/context/ThemeContext';

export type FeedXIconName =
  | 'home'
  | 'explore'
  | 'academic'
  | 'community'
  | 'profile'
  | 'career'
  | 'opportunity'
  | 'event'
  | 'project'
  | 'roadmap'
  | 'token'
  | 'xp'
  | 'achievement'
  | 'streak'
  | 'quiz'
  | 'quick-learn'
  | 'resources'
  | 'innovation'
  | 'notice'
  | 'support'
  | 'digital-id'
  | 'qr'
  | 'search'
  | 'filter'
  | 'bookmark'
  | 'like'
  | 'share'
  | 'calendar'
  | 'clock'
  | 'check'
  | 'alert'
  | 'info'
  | 'arrow-right'
  | 'arrow-left'
  | 'chevron-right'
  | 'chevron-down'
  | 'chevron-up'
  | 'settings'
  | 'lock'
  | 'upload'
  | 'download';

export type FeedxIconName = FeedXIconName;
export type FeedXIconSize = 12 | 14 | 16 | 18 | 20 | 22 | 24 | 28 | 32 | 40 | 48 | 56 | number;
export type FeedxIconSize = FeedXIconSize;

export interface FeedXIconProps {
  name: FeedXIconName;
  size?: FeedXIconSize;
  color?: string;
  variant?: 'outline' | 'filled';
  glow?: boolean;
  containerSize?: number;
  style?: StyleProp<any>;
}

export type FeedxIconProps = FeedXIconProps;

export function FeedXIcon({
  name,
  size = 20,
  color,
  variant = 'outline',
  glow = false,
  containerSize,
  style,
}: FeedXIconProps) {
  const { colors } = useTheme();
  const iconColor = color || colors.primary;
  const strokeWidth = variant === 'filled' ? 2.2 : 1.85;

  const renderIcon = () => {
    switch (name) {
      case 'home':
        return <Home size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'explore':
        return <Compass size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'academic':
        return <GraduationCap size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'community':
        return <Users size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'profile':
        return <User size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'career':
      case 'opportunity':
        return <Briefcase size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'event':
      case 'calendar':
        return <Calendar size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'project':
        return <Layers size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'roadmap':
        return <Map size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'xp':
        return <TrendingUp size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'achievement':
        return <Award size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'streak':
        return <Flame size={size} color={color || colors.orange} strokeWidth={strokeWidth} style={style} />;
      case 'quiz':
        return <Puzzle size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'quick-learn':
        return <Zap size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'resources':
        return <BookOpen size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'innovation':
        return <Cpu size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'notice':
        return <Megaphone size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'support':
        return <ShieldAlert size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'digital-id':
        return <CreditCard size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'qr':
        return <QrCode size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'search':
        return <Search size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'filter':
        return <SlidersHorizontal size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'bookmark':
        return (
          <Bookmark
            size={size}
            color={iconColor}
            fill={variant === 'filled' ? iconColor : 'none'}
            strokeWidth={strokeWidth}
            style={style}
          />
        );
      case 'like':
        return (
          <Heart
            size={size}
            color={variant === 'filled' ? '#FF8000' : iconColor}
            fill={variant === 'filled' ? '#FF8000' : 'none'}
            strokeWidth={strokeWidth}
            style={style}
          />
        );
      case 'share':
        return <Share2 size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'clock':
        return <Clock size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'check':
        return <CheckCircle2 size={size} color={color || '#0055FF'} strokeWidth={strokeWidth} style={style} />;
      case 'alert':
        return <AlertTriangle size={size} color={color || colors.orange} strokeWidth={strokeWidth} style={style} />;
      case 'info':
        return <Info size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'arrow-right':
        return <ArrowRight size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'arrow-left':
        return <ArrowLeft size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'chevron-right':
        return <ChevronRight size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'chevron-down':
        return <ChevronDown size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'chevron-up':
        return <ChevronUp size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'settings':
        return <Settings size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'lock':
        return <Lock size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'upload':
        return <Upload size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      case 'download':
        return <Download size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
      default:
        return <Circle size={size} color={iconColor} strokeWidth={strokeWidth} style={style} />;
    }
  };

  if (containerSize) {
    return (
      <View
        style={[
          styles.iconContainer,
          { width: containerSize, height: containerSize, borderRadius: containerSize / 2 },
          glow && { shadowColor: iconColor, shadowOpacity: 0.35, shadowRadius: 6, elevation: 3 },
        ]}
      >
        {renderIcon()}
      </View>
    );
  }

  return renderIcon();
}

export const FeedxIcon = FeedXIcon;
export default FeedXIcon;

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
