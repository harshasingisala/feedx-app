import React from 'react';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Image as SvgImage,
  LinearGradient as SvgLinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

export interface StreakBadgeShareSvgProps {
  svgRef: React.RefObject<any>;
  day: number;
  title: string;
  accentColor: string;
  studentName: string;
  badgeImageUri?: string | null;
  logoImageUri?: string | null;
  badgeSource?: any;
  onAssetLoad?: () => void;
}

export function StreakBadgeShareSvg({
  svgRef,
  day,
  title,
  accentColor,
  studentName,
  badgeImageUri,
  logoImageUri,
  badgeSource,
  onAssetLoad,
}: StreakBadgeShareSvgProps) {
  const safeName = (studentName || 'STUDENT').trim().toUpperCase().slice(0, 28);
  const safeTitle = (title || 'STREAK BADGE').trim().toUpperCase().slice(0, 26);
  const resolvedHref = badgeImageUri ? { uri: badgeImageUri } : badgeSource;
  const logoHref = logoImageUri ? { uri: logoImageUri } : undefined;

  return (
    <Svg ref={svgRef} width={720} height={900} viewBox="0 0 720 900">
      <Defs>
        <SvgLinearGradient id="badgeCardBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#111111" />
          <Stop offset="0.55" stopColor="#171717" />
          <Stop offset="1" stopColor="#242424" />
        </SvgLinearGradient>
        <SvgLinearGradient id="badgeAccentBand" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={accentColor} stopOpacity="0.95" />
          <Stop offset="1" stopColor="#FF8000" stopOpacity="0.95" />
        </SvgLinearGradient>
        <ClipPath id="badgeArtworkClip">
          <Circle cx="360" cy="245" r="96" />
        </ClipPath>
        <ClipPath id="feedxLogoClipBadge">
          <Circle cx="86" cy="78" r="24" />
        </ClipPath>
      </Defs>

      {/* Outer Card Surface */}
      <Rect x="0" y="0" width="720" height="900" rx="36" fill="url(#badgeCardBg)" />
      <Rect
        x="18"
        y="18"
        width="684"
        height="864"
        rx="28"
        fill="none"
        stroke={accentColor}
        strokeWidth="4"
      />
      <Rect
        x="34"
        y="34"
        width="652"
        height="832"
        rx="22"
        fill="none"
        stroke={accentColor}
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />

      {/* Brand Header */}
      {logoHref ? (
        <G>
          <Circle cx="86" cy="78" r="26" fill="#171717" stroke={accentColor} strokeWidth="2" />
          <SvgImage
            x="62"
            y="54"
            width="48"
            height="48"
            href={logoHref}
            preserveAspectRatio="xMidYMid slice"
            clipPath="url(#feedxLogoClipBadge)"
            onLoad={onAssetLoad}
          />
        </G>
      ) : (
        <Circle cx="86" cy="78" r="24" fill={accentColor} fillOpacity="0.2" stroke={accentColor} strokeWidth="2" />
      )}
      <SvgText x="126" y="74" fill="#FFFFFF" fontSize="20" fontWeight="900">
        FEEDX
      </SvgText>
      <SvgText x="126" y="95" fill="#94A3B8" fontSize="12" fontWeight="700">
        POLYTECHNIC COMMUNITY
      </SvgText>

      <Rect x="488" y="58" width="172" height="36" rx="18" fill={accentColor} fillOpacity="0.16" stroke={accentColor} strokeOpacity="0.45" strokeWidth="1.2" />
      <SvgText x="574" y="81" fill={accentColor} fontSize="13" fontWeight="800" textAnchor="middle">
        VERIFIED BADGE
      </SvgText>

      {/* Emblem Halo + Actual Streak Badge Image */}
      <Circle cx="360" cy="245" r="126" fill={accentColor} fillOpacity="0.1" />
      <Circle cx="360" cy="245" r="106" fill="#171717" stroke={accentColor} strokeWidth="4" />
      {resolvedHref ? (
        <SvgImage
          x="264"
          y="149"
          width="192"
          height="192"
          href={resolvedHref}
          preserveAspectRatio="xMidYMid meet"
          clipPath="url(#badgeArtworkClip)"
          onLoad={onAssetLoad}
        />
      ) : (
        <Path
          d="M360 170 C395 210 412 248 395 282 C384 304 360 315 360 315 C360 315 336 304 325 282 C308 248 325 210 360 170 Z"
          fill={accentColor}
        />
      )}

      {/* Badge Labels */}
      <SvgText x="360" y="405" fill={accentColor} fontSize="16" fontWeight="900" letterSpacing="2" textAnchor="middle">
        FEEDX STREAK HONORS
      </SvgText>
      <SvgText x="360" y="438" fill="#CBD5E1" fontSize="15" fontWeight="800" letterSpacing="1.5" textAnchor="middle">
        {`DAY ${day} STREAK BADGE`}
      </SvgText>
      <SvgText x="360" y="492" fill="#FFFFFF" fontSize="34" fontWeight="900" textAnchor="middle">
        {safeTitle}
      </SvgText>

      {/* Recipient Banner */}
      <Rect x="72" y="530" width="576" height="106" rx="18" fill="#FFFFFF" fillOpacity="0.04" stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth="1.2" />
      <SvgText x="360" y="564" fill="#94A3B8" fontSize="13" fontWeight="800" letterSpacing="1.8" textAnchor="middle">
        THIS CERTIFIES THAT
      </SvgText>
      <SvgText x="360" y="608" fill="#FFFFFF" fontSize="28" fontWeight="900" textAnchor="middle">
        {safeName}
      </SvgText>

      {/* Description */}
      <SvgText x="360" y="684" fill="#CBD5E1" fontSize="17" fontWeight="600" textAnchor="middle">
        {`Unlocked the ${title} badge by completing`}
      </SvgText>
      <SvgText x="360" y="712" fill={accentColor} fontSize="18" fontWeight="900" textAnchor="middle">
        {`${day} Consecutive Days of Daily Learning`}
      </SvgText>

      {/* Verification Footer */}
      <Rect x="64" y="756" width="592" height="82" rx="16" fill="#242424" stroke="#FFFFFF" strokeOpacity="0.08" strokeWidth="1" />
      <SvgText x="164" y="786" fill="#64748B" fontSize="11" fontWeight="800" textAnchor="middle">
        BADGE ID
      </SvgText>
      <SvgText x="164" y="814" fill="#FFFFFF" fontSize="16" fontWeight="900" textAnchor="middle">
        {`FX-STRK-0${day}`}
      </SvgText>

      <SvgText x="360" y="786" fill="#64748B" fontSize="11" fontWeight="800" textAnchor="middle">
        STATUS
      </SvgText>
      <SvgText x="360" y="814" fill="#0055FF" fontSize="16" fontWeight="900" textAnchor="middle">
        ✓ UNLOCKED
      </SvgText>

      <SvgText x="556" y="786" fill="#64748B" fontSize="11" fontWeight="800" textAnchor="middle">
        PLATFORM
      </SvgText>
      <SvgText x="556" y="814" fill={accentColor} fontSize="16" fontWeight="900" textAnchor="middle">
        FEEDX APP
      </SvgText>
    </Svg>
  );
}

export interface RoadmapShareSvgProps {
  svgRef: React.RefObject<any>;
  title: string;
  studentName: string;
  branch: string;
  academicYear: string;
  careerGoal: string;
  verifiedScore: number;
  completedPhases: number;
  totalPhases: number;
  completedTopics: number;
  totalTopics: number;
  currentPhaseTitle: string;
  skills: string[];
  logoImageUri?: string | null;
  onAssetLoad?: () => void;
}

export function RoadmapShareSvg({
  svgRef,
  title,
  studentName,
  branch,
  academicYear,
  careerGoal,
  verifiedScore,
  completedPhases,
  totalPhases,
  completedTopics,
  totalTopics,
  currentPhaseTitle,
  skills,
  logoImageUri,
  onAssetLoad,
}: RoadmapShareSvgProps) {
  const safePct = Math.min(100, Math.max(0, Math.round(verifiedScore || 0)));
  const progressBarWidth = Math.max(safePct > 0 ? 18 : 0, Math.round((552 * safePct) / 100));
  const safeTitle = (title || 'Career Roadmap').trim().slice(0, 34);
  const safeStudent = (studentName || 'Student').trim().slice(0, 28);
  const safePhase = (currentPhaseTitle || 'Phase 1: Foundations').trim().slice(0, 44);
  const topSkills = (skills || []).slice(0, 4);
  const logoHref = logoImageUri ? { uri: logoImageUri } : undefined;

  return (
    <Svg ref={svgRef} width={720} height={900} viewBox="0 0 720 900">
      <Defs>
        <SvgLinearGradient id="rmCardBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#111111" />
          <Stop offset="0.55" stopColor="#171717" />
          <Stop offset="1" stopColor="#242424" />
        </SvgLinearGradient>
        <SvgLinearGradient id="rmProgressGrad" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#0055FF" />
          <Stop offset="0.5" stopColor="#0055FF" />
          <Stop offset="1" stopColor="#0055FF" />
        </SvgLinearGradient>
        <ClipPath id="feedxLogoClipRm">
          <Circle cx="76" cy="74" r="24" />
        </ClipPath>
      </Defs>

      {/* Canvas Background & Outer Frame */}
      <Rect x="0" y="0" width="720" height="900" rx="36" fill="url(#rmCardBg)" />
      <Circle cx="620" cy="110" r="170" fill="#0055FF" fillOpacity="0.14" />
      <Circle cx="100" cy="820" r="150" fill="#0055FF" fillOpacity="0.1" />
      <Rect x="18" y="18" width="684" height="864" rx="28" fill="none" stroke="#0055FF" strokeOpacity="0.45" strokeWidth="2.5" />

      {/* Top Brand Bar */}
      {logoHref ? (
        <G>
          <Circle cx="76" cy="74" r="26" fill="#242424" stroke="#0055FF" strokeWidth="2" />
          <SvgImage
            x="52"
            y="50"
            width="48"
            height="48"
            href={logoHref}
            preserveAspectRatio="xMidYMid slice"
            clipPath="url(#feedxLogoClipRm)"
            onLoad={onAssetLoad}
          />
        </G>
      ) : (
        <Circle cx="76" cy="74" r="24" fill="#0055FF" />
      )}
      <SvgText x="116" y="70" fill="#FFFFFF" fontSize="22" fontWeight="900">
        FEEDX
      </SvgText>
      <SvgText x="116" y="91" fill="#94A3B8" fontSize="12" fontWeight="700">
        AI CAREER ROADMAP
      </SvgText>

      <Rect x="446" y="54" width="218" height="36" rx="18" fill="#0055FF" fillOpacity="0.16" stroke="#0055FF" strokeOpacity="0.4" strokeWidth="1.2" />
      <SvgText x="555" y="77" fill="#0055FF" fontSize="12" fontWeight="900" textAnchor="middle">
        VERIFIED LEARNING PATH
      </SvgText>

      {/* Hero Title Block */}
      <SvgText x="54" y="156" fill="#0055FF" fontSize="13" fontWeight="900" letterSpacing="1.6">
        PERSONALIZED ENGINEERING BLUEPRINT
      </SvgText>
      <SvgText x="54" y="206" fill="#FFFFFF" fontSize="34" fontWeight="900">
        {safeTitle}
      </SvgText>
      <SvgText x="54" y="242" fill="#CBD5E1" fontSize="16" fontWeight="600">
        {`Learner: ${safeStudent}  •  ${academicYear || 'Polytechnic'}`}
      </SvgText>
      <SvgText x="54" y="268" fill="#94A3B8" fontSize="14" fontWeight="600">
        {`Track: ${branch || 'Engineering'}  •  Goal: ${careerGoal || 'Career Readiness'}`}
      </SvgText>

      {/* Readiness Progress Card */}
      <Rect x="54" y="302" width="612" height="196" rx="22" fill="#242424" fillOpacity="0.92" stroke="#0055FF" strokeOpacity="0.3" strokeWidth="1.5" />
      <SvgText x="84" y="344" fill="#94A3B8" fontSize="13" fontWeight="800" letterSpacing="1.2">
        OVERALL VERIFIED PROGRESS
      </SvgText>
      <SvgText x="636" y="352" fill="#0055FF" fontSize="36" fontWeight="900" textAnchor="end">
        {`${safePct}%`}
      </SvgText>

      {/* Progress Track */}
      <Rect x="84" y="374" width="552" height="16" rx="8" fill="#333333" />
      {progressBarWidth > 0 && (
        <Rect x="84" y="374" width={progressBarWidth} height="16" rx="8" fill="url(#rmProgressGrad)" />
      )}

      {/* Stat Sub-boxes inside Progress Card */}
      <Rect x="84" y="414" width="264" height="62" rx="14" fill="#FFFFFF" fillOpacity="0.04" />
      <SvgText x="104" y="440" fill="#94A3B8" fontSize="11" fontWeight="800">
        PHASES COMPLETED
      </SvgText>
      <SvgText x="104" y="464" fill="#0055FF" fontSize="20" fontWeight="900">
        {`${completedPhases} / ${totalPhases || 6} Phases`}
      </SvgText>

      <Rect x="372" y="414" width="264" height="62" rx="14" fill="#FFFFFF" fillOpacity="0.04" />
      <SvgText x="392" y="440" fill="#94A3B8" fontSize="11" fontWeight="800">
        TOPICS COVERED
      </SvgText>
      <SvgText x="392" y="464" fill="#FF8000" fontSize="20" fontWeight="900">
        {`${completedTopics} / ${totalTopics || 0} Topics`}
      </SvgText>

      {/* Current Focus Stage Card */}
      <Rect x="54" y="522" width="612" height="104" rx="20" fill="#FFFFFF" fillOpacity="0.04" stroke="#FFFFFF" strokeOpacity="0.1" strokeWidth="1" />
      <SvgText x="82" y="556" fill="#0055FF" fontSize="12" fontWeight="900" letterSpacing="1.2">
        CURRENT FOCUS MILESTONE
      </SvgText>
      <SvgText x="82" y="592" fill="#FFFFFF" fontSize="21" fontWeight="800">
        {safePhase}
      </SvgText>

      {/* Key Skills Covered */}
      <SvgText x="54" y="668" fill="#94A3B8" fontSize="13" fontWeight="800" letterSpacing="1.2">
        CORE SKILLS & STACK
      </SvgText>
      {topSkills.map((skill, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const chipX = 54 + col * 314;
        const chipY = 686 + row * 52;
        return (
          <G key={`${skill}_${idx}`}>
            <Rect x={chipX} y={chipY} width="298" height="40" rx="12" fill="#0055FF" fillOpacity="0.16" stroke="#0055FF" strokeOpacity="0.35" strokeWidth="1" />
            <SvgText x={chipX + 18} y={chipY + 25} fill="#E2E5EB" fontSize="15" fontWeight="700">
              {`✓  ${String(skill).slice(0, 26)}`}
            </SvgText>
          </G>
        );
      })}

      {/* Brand Footer */}
      <Rect x="54" y="802" width="612" height="58" rx="16" fill="#242424" stroke="#FFFFFF" strokeOpacity="0.08" strokeWidth="1" />
      <SvgText x="82" y="836" fill="#CBD5E1" fontSize="14" fontWeight="800">
        FEEDX Polytechnic Community  •  Skills • Opportunities • Knowledge
      </SvgText>
    </Svg>
  );
}
