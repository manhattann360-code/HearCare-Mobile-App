import React from 'react';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/tokens';

function renderIcon(name: string, color: string, checkColor: string) {
  const stroke = {
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (name) {
    case 'home':
      return (
        <>
          <Path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" {...stroke} />
        </>
      );
    case 'home_filled':
      return (
        <>
          <Path
            d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"
            fill={color}
            fillOpacity={0.18}
            {...stroke}
          />
        </>
      );
    case 'medical_services':
      return (
        <>
          <Path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" {...stroke} />
          <Path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" {...stroke} />
          <Circle cx="20" cy="10" r="2" {...stroke} />
        </>
      );
    case 'calendar_month':
    case 'event':
      return (
        <>
          <Rect x="3" y="4" width="18" height="18" rx="2" {...stroke} />
          <Line x1="16" y1="2" x2="16" y2="6" {...stroke} />
          <Line x1="8" y1="2" x2="8" y2="6" {...stroke} />
          <Line x1="3" y1="10" x2="21" y2="10" {...stroke} />
          <Path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01" {...stroke} strokeWidth={2.4} />
        </>
      );
    case 'calendar_add_on':
      return (
        <>
          <Path d="M21 12V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7" {...stroke} strokeWidth={1.9} />
          <Line x1="16" y1="2" x2="16" y2="6" {...stroke} strokeWidth={1.9} />
          <Line x1="8" y1="2" x2="8" y2="6" {...stroke} strokeWidth={1.9} />
          <Line x1="3" y1="10" x2="21" y2="10" {...stroke} strokeWidth={1.9} />
          <Line x1="18" y1="15" x2="18" y2="21" {...stroke} strokeWidth={1.9} />
          <Line x1="15" y1="18" x2="21" y2="18" {...stroke} strokeWidth={1.9} />
        </>
      );
    case 'menu_book':
      return (
        <>
          <Path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" {...stroke} />
          <Path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" {...stroke} />
        </>
      );
    case 'notifications':
      return (
        <>
          <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" {...stroke} />
          <Path d="M13.73 21a2 2 0 0 1-3.46 0" {...stroke} />
        </>
      );
    case 'notifications_active':
      return (
        <>
          <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" {...stroke} />
          <Path d="M13.73 21a2 2 0 0 1-3.46 0" {...stroke} />
          <Path d="M20.5 5.5A8 8 0 0 1 22 9" {...stroke} />
          <Path d="M3.5 5.5A8 8 0 0 0 2 9" {...stroke} />
        </>
      );
    case 'person_search':
      return (
        <>
          <Circle cx="10" cy="7" r="4" {...stroke} />
          <Path d="M3 20c0-3.3 3.1-6 7-6" {...stroke} />
          <Circle cx="16.5" cy="16.5" r="3" {...stroke} />
          <Line x1="19" y1="19" x2="21.5" y2="21.5" {...stroke} />
        </>
      );
    case 'hearing':
      return (
        <>
          <Path d="M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0" {...stroke} />
          <Path d="M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4" {...stroke} />
          <Path d="M19.5 14a7 7 0 0 0 1.5-4.5" {...stroke} />
        </>
      );
    case 'hearing_aid':
      // Behind-the-ear device: curved body, sound tube and speaker dot.
      return (
        <>
          <Path d="M9 3.5C6 4 4.5 7 4.5 10.5V16a3.5 3.5 0 0 0 7 0v-2" {...stroke} />
          <Path d="M9 3.5a5 5 0 0 1 8 3.5c0 2.2-1.6 3.4-2.6 4.6" {...stroke} />
          <Circle cx="8" cy="16" r="1" {...stroke} />
          <Path d="M19 15.5a5 5 0 0 0 1.8-3" {...stroke} />
        </>
      );
    case 'send':
      return (
        <>
          <Path d="M21 3L10.5 13.5" {...stroke} />
          <Path d="M21 3l-6.5 18-4-7.5L3 9.5z" {...stroke} />
        </>
      );
    case 'payments':
      return (
        <>
          <Rect x="2.5" y="6" width="19" height="12" rx="2" {...stroke} />
          <Circle cx="12" cy="12" r="2.5" {...stroke} />
          <Path d="M6 9.5v.01M18 14.5v.01" {...stroke} />
        </>
      );
    case 'hearing_disabled':
      return (
        <>
          <Path d="M6 8.5a6.5 6.5 0 0 1 11.7-3.9M19 8.5c0 4.5-4.5 5.5-5.7 8.5M12.5 19.5a3.5 3.5 0 0 1-6.5-1" {...stroke} />
          <Line x1="3" y1="3" x2="21" y2="21" {...stroke} />
        </>
      );
    case 'child_care':
    case 'crib':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Path d="M9 14c.8 1.2 1.8 1.8 3 1.8s2.2-.6 3-1.8" {...stroke} />
          <Circle cx="9" cy="10" r="1" fill={color} />
          <Circle cx="15" cy="10" r="1" fill={color} />
          <Path d="M12 3c-1.2 0-2 1-2 2s1.2 1.8 2.2 1.8" {...stroke} />
        </>
      );
    case 'graphic_eq':
      return (
        <>
          <Line x1="4" y1="10" x2="4" y2="14" {...stroke} />
          <Line x1="8" y1="6" x2="8" y2="18" {...stroke} />
          <Line x1="12" y1="3" x2="12" y2="21" {...stroke} />
          <Line x1="16" y1="7" x2="16" y2="17" {...stroke} />
          <Line x1="20" y1="10" x2="20" y2="14" {...stroke} />
        </>
      );
    case 'clean_hands':
      return (
        <>
          <Path d="M12 3.5c0 0-3 3.2-3 5a3 3 0 0 0 6 0c0-1.8-3-5-3-5z" {...stroke} />
          <Path d="M5 14h8a2 2 0 0 1 2 2v0a2 2 0 0 1-2 2H9l-4-1.5V14z" {...stroke} />
          <Path d="M14 16l4.5-1.5a1.5 1.5 0 0 1 1.3 2.7L14 20H5" {...stroke} />
        </>
      );
    case 'volume_up':
      return (
        <>
          <Path d="M11 5L6 9H2v6h4l5 4V5z" {...stroke} />
          <Path d="M15.5 8.5a5 5 0 0 1 0 7" {...stroke} />
          <Path d="M18.5 5.5a9 9 0 0 1 0 13" {...stroke} />
        </>
      );
    case 'record_voice_over':
      return (
        <>
          <Circle cx="9" cy="7" r="4" {...stroke} />
          <Path d="M2 21v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1" {...stroke} />
          <Path d="M17.5 8.5a4 4 0 0 1 0 5" {...stroke} />
          <Path d="M20.5 6a7.5 7.5 0 0 1 0 10" {...stroke} />
        </>
      );
    case 'chevron_right':
      return <Polyline points="9 18 15 12 9 6" {...stroke} />;
    case 'arrow_back':
      return (
        <>
          <Line x1="19" y1="12" x2="5" y2="12" {...stroke} />
          <Polyline points="12 19 5 12 12 5" {...stroke} />
        </>
      );
    case 'arrow_forward':
      return (
        <>
          <Line x1="5" y1="12" x2="19" y2="12" {...stroke} />
          <Polyline points="12 5 19 12 12 19" {...stroke} />
        </>
      );
    case 'close':
      return (
        <>
          <Line x1="18" y1="6" x2="6" y2="18" {...stroke} />
          <Line x1="6" y1="6" x2="18" y2="18" {...stroke} />
        </>
      );
    case 'search':
      return (
        <>
          <Circle cx="11" cy="11" r="7" {...stroke} />
          <Line x1="21" y1="21" x2="16.65" y2="16.65" {...stroke} />
        </>
      );
    case 'tune':
      return (
        <>
          <Line x1="4" y1="6" x2="20" y2="6" {...stroke} />
          <Circle cx="9" cy="6" r="2" fill={color} />
          <Line x1="4" y1="12" x2="20" y2="12" {...stroke} />
          <Circle cx="15" cy="12" r="2" fill={color} />
          <Line x1="4" y1="18" x2="20" y2="18" {...stroke} />
          <Circle cx="10" cy="18" r="2" fill={color} />
        </>
      );
    case 'location_on':
      return (
        <>
          <Path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 0 1 16 0z" {...stroke} />
          <Circle cx="12" cy="10" r="2.5" {...stroke} />
        </>
      );
    case 'verified':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Polyline points="8.5 12.5 11 15 15.5 9.5" {...stroke} />
        </>
      );
    case 'verified_user':
      return (
        <>
          <Path d="M12 2l8 4v6c0 5.2-3.4 9.7-8 11-4.6-1.3-8-5.8-8-11V6l8-4z" {...stroke} />
          <Polyline points="9 12 11 14 15 10" {...stroke} />
        </>
      );
    case 'local_hospital':
      return (
        <>
          <Rect x="3" y="3" width="18" height="18" rx="3" {...stroke} />
          <Line x1="12" y1="8" x2="12" y2="16" {...stroke} />
          <Line x1="8" y1="12" x2="16" y2="12" {...stroke} />
        </>
      );
    case 'schedule':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Polyline points="12 7 12 12 15.5 14" {...stroke} />
        </>
      );
    case 'call':
    case 'phone_in_talk':
      return (
        <Path
          d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"
          {...stroke}
        />
      );
    case 'chat':
      return (
        <>
          <Path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" {...stroke} />
        </>
      );
    case 'directions':
      return (
        <>
          <Path d="M12 2L22 12 12 22 2 12 12 2z" {...stroke} />
          <Path d="M9 14v-2a2 2 0 0 1 2-2h4" {...stroke} />
          <Polyline points="13 8 15 10 13 12" {...stroke} />
        </>
      );
    case 'map':
      return (
        <>
          <Path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6z" {...stroke} />
          <Line x1="9" y1="3" x2="9" y2="18" {...stroke} />
          <Line x1="15" y1="6" x2="15" y2="21" {...stroke} />
        </>
      );
    case 'check_circle':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Polyline points="8.5 12.5 11 15 15.5 9.5" {...stroke} />
        </>
      );
    case 'check':
      return <Polyline points="20 6 9 17 4 12" {...stroke} strokeWidth={2.5} />;
    case 'check_box':
      return (
        <>
          <Rect x="3" y="3" width="18" height="18" rx="4" fill={color} {...stroke} />
          <Polyline points="8 12 11 15 16 9" stroke={checkColor} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case 'check_box_outline_blank':
      return <Rect x="3" y="3" width="18" height="18" rx="4" {...stroke} />;
    case 'bookmark':
      return (
        <Path
          d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"
          fill={color}
          {...stroke}
        />
      );
    case 'bookmark_border':
      return <Path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" {...stroke} />;
    case 'download':
      return (
        <>
          <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" {...stroke} />
          <Polyline points="7 10 12 15 17 10" {...stroke} />
          <Line x1="12" y1="15" x2="12" y2="3" {...stroke} />
        </>
      );
    case 'download_done':
      return (
        <>
          <Polyline points="6 11 10 15 18 7" {...stroke} />
          <Line x1="5" y1="20" x2="19" y2="20" {...stroke} />
        </>
      );
    case 'text_fields':
      return (
        <>
          <Path d="M4 6h12M10 6v13M14 12h6M17 12v7" {...stroke} />
        </>
      );
    case 'share':
      return (
        <>
          <Circle cx="18" cy="5" r="2.5" {...stroke} />
          <Circle cx="6" cy="12" r="2.5" {...stroke} />
          <Circle cx="18" cy="19" r="2.5" {...stroke} />
          <Line x1="8.2" y1="10.9" x2="15.8" y2="6.1" {...stroke} />
          <Line x1="8.2" y1="13.1" x2="15.8" y2="17.9" {...stroke} />
        </>
      );
    case 'tips_and_updates':
      return (
        <>
          <Path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.6 1 2.5h6c0-.9.3-1.8 1-2.5A6 6 0 0 0 12 3z" {...stroke} />
        </>
      );
    case 'info':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Line x1="12" y1="16" x2="12" y2="12" {...stroke} />
          <Line x1="12" y1="8" x2="12.01" y2="8" {...stroke} strokeWidth={2.6} />
        </>
      );
    case 'warning':
      return (
        <>
          <Path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" {...stroke} />
          <Line x1="12" y1="9" x2="12" y2="13" {...stroke} />
          <Line x1="12" y1="17" x2="12.01" y2="17" {...stroke} strokeWidth={2.6} />
        </>
      );
    case 'error':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Line x1="12" y1="8" x2="12" y2="12" {...stroke} />
          <Line x1="12" y1="16" x2="12.01" y2="16" {...stroke} strokeWidth={2.6} />
        </>
      );
    case 'cloud_off':
      return (
        <>
          <Path d="M22.61 16.95A5 5 0 0 0 18 10h-1.26a8 8 0 0 0-7.05-6M5 5a8 8 0 0 0 4 15h9a5 5 0 0 0 1.7-.3" {...stroke} />
          <Line x1="2" y1="2" x2="22" y2="22" {...stroke} />
        </>
      );
    case 'wifi_off':
      return (
        <>
          <Path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22.58 9M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0" {...stroke} />
          <Line x1="12" y1="20" x2="12.01" y2="20" {...stroke} strokeWidth={2.6} />
          <Line x1="2" y1="2" x2="22" y2="22" {...stroke} />
        </>
      );
    case 'lock':
      return (
        <>
          <Rect x="4" y="11" width="16" height="10" rx="2" {...stroke} />
          <Path d="M8 11V7a4 4 0 0 1 8 0v4" {...stroke} />
        </>
      );
    case 'content_copy':
      return (
        <>
          <Rect x="9" y="9" width="12" height="12" rx="2" {...stroke} />
          <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" {...stroke} />
        </>
      );
    case 'language':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Line x1="3" y1="12" x2="21" y2="12" {...stroke} />
          <Path d="M12 3a13 13 0 0 1 3.5 9A13 13 0 0 1 12 21a13 13 0 0 1-3.5-9A13 13 0 0 1 12 3z" {...stroke} />
        </>
      );
    case 'help':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...stroke} />
          <Path d="M9.5 9.5a2.5 2.5 0 0 1 5 .5c0 1.8-2.5 2-2.5 3.5" {...stroke} />
          <Line x1="12" y1="17" x2="12.01" y2="17" {...stroke} strokeWidth={2.6} />
        </>
      );
    case 'logout':
      return (
        <>
          <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...stroke} />
          <Polyline points="16 17 21 12 16 7" {...stroke} />
          <Line x1="21" y1="12" x2="9" y2="12" {...stroke} />
        </>
      );
    case 'delete':
      return (
        <>
          <Polyline points="3 6 5 6 21 6" {...stroke} />
          <Path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" {...stroke} />
        </>
      );
    case 'person':
      return (
        <>
          <Circle cx="12" cy="8" r="4" {...stroke} />
          <Path d="M4 20c0-3.5 3.6-6 8-6s8 2.5 8 6" {...stroke} />
        </>
      );
    case 'person_add':
      return (
        <>
          <Circle cx="9" cy="8" r="4" {...stroke} />
          <Path d="M2 20c0-3.3 3.1-6 7-6s7 2.7 7 6" {...stroke} />
          <Line x1="19" y1="8" x2="19" y2="14" {...stroke} />
          <Line x1="16" y1="11" x2="22" y2="11" {...stroke} />
        </>
      );
    case 'photo_camera':
      return (
        <>
          <Path
            d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"
            {...stroke}
          />
          <Circle cx="12" cy="13" r="4" {...stroke} />
        </>
      );
    case 'work':
      return (
        <>
          <Rect x="2" y="7" width="20" height="14" rx="2" {...stroke} />
          <Path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" {...stroke} />
        </>
      );
    case 'school':
      return (
        <>
          <Path d="M22 10L12 5 2 10l10 5 10-5z" {...stroke} />
          <Path d="M6 12v5c3 2.5 9 2.5 12 0v-5" {...stroke} />
        </>
      );
    case 'assignment':
    case 'medical_information':
      return (
        <>
          <Rect x="4" y="4" width="16" height="17" rx="2" {...stroke} />
          <Path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" {...stroke} />
          <Line x1="8" y1="11" x2="16" y2="11" {...stroke} />
          <Line x1="8" y1="15" x2="13" y2="15" {...stroke} />
        </>
      );
    case 'badge':
      return (
        <>
          <Rect x="3" y="5" width="18" height="14" rx="2" {...stroke} />
          <Circle cx="9" cy="11" r="2" {...stroke} />
          <Path d="M6.5 16c.5-1.5 1.5-2 2.5-2s2 .5 2.5 2" {...stroke} />
          <Line x1="14" y1="10" x2="18" y2="10" {...stroke} />
          <Line x1="14" y1="14" x2="17" y2="14" {...stroke} />
        </>
      );
    case 'support_agent':
    case 'headset':
      return (
        <>
          <Path d="M4 13v-1a8 8 0 0 1 16 0v1" {...stroke} />
          <Rect x="3" y="12" width="4" height="6" rx="1.5" {...stroke} />
          <Rect x="17" y="12" width="4" height="6" rx="1.5" {...stroke} />
          <Path d="M19 18v1a3 3 0 0 1-3 3h-3" {...stroke} />
        </>
      );
    case 'cyclone':
      return (
        <>
          <Path d="M12 3a9 9 0 1 1-6.4 2.6" {...stroke} />
          <Path d="M12 7a5 5 0 1 1-3.5 1.5" {...stroke} />
          <Circle cx="12" cy="12" r="1.5" fill={color} />
        </>
      );
    case 'factory':
      return (
        <>
          <Path d="M3 21V9l6 4V9l6 4V5h6v16H3z" {...stroke} />
          <Line x1="17" y1="10" x2="17" y2="14" {...stroke} />
        </>
      );
    case 'light_mode':
      return (
        <>
          <Circle cx="12" cy="12" r="4" {...stroke} />
          <Line x1="12" y1="2" x2="12" y2="4" {...stroke} />
          <Line x1="12" y1="20" x2="12" y2="22" {...stroke} />
          <Line x1="4.93" y1="4.93" x2="6.34" y2="6.34" {...stroke} />
          <Line x1="17.66" y1="17.66" x2="19.07" y2="19.07" {...stroke} />
          <Line x1="2" y1="12" x2="4" y2="12" {...stroke} />
          <Line x1="20" y1="12" x2="22" y2="12" {...stroke} />
          <Line x1="6.34" y1="17.66" x2="4.93" y2="19.07" {...stroke} />
          <Line x1="19.07" y1="4.93" x2="17.66" y2="6.34" {...stroke} />
        </>
      );
    case 'dark_mode':
      return (
        <Path
          d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
          {...stroke}
        />
      );
    case 'mic':
      return (
        <>
          <Rect x="9" y="2" width="6" height="11" rx="3" {...stroke} />
          <Path d="M19 10v2a7 7 0 0 1-14 0v-2" {...stroke} />
          <Line x1="12" y1="19" x2="12" y2="22" {...stroke} />
          <Line x1="8" y1="22" x2="16" y2="22" {...stroke} />
        </>
      );
    case 'mic_off':
      return (
        <>
          <Line x1="2" y1="2" x2="22" y2="22" {...stroke} />
          <Path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" {...stroke} />
          <Path d="M5 10v2a7 7 0 0 0 12 5" {...stroke} />
          <Path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" {...stroke} />
          <Path d="M9 9v3a3 3 0 0 0 5.12 2.12" {...stroke} />
          <Line x1="12" y1="19" x2="12" y2="22" {...stroke} />
        </>
      );
    case 'headphones':
      return (
        <>
          <Path d="M3 18v-6a9 9 0 0 1 18 0v6" {...stroke} />
          <Path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z" {...stroke} />
          <Path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" {...stroke} />
        </>
      );
    case 'bluetooth':
      return (
        <Path d="M6.5 6.5l11 11L12 22V2l5.5 4.5-11 11" {...stroke} />
      );
    case 'pause':
      return (
        <>
          <Rect x="6" y="4" width="4" height="16" rx="1" {...stroke} />
          <Rect x="14" y="4" width="4" height="16" rx="1" {...stroke} />
        </>
      );
    case 'play_arrow':
      return (
        <Path d="M6 4l14 8-14 8V4z" fill={color} {...stroke} />
      );
    case 'volume_down':
      return (
        <>
          <Path d="M11 5L6 9H2v6h4l5 4V5z" {...stroke} />
          <Path d="M15.5 8.5a5 5 0 0 1 0 7" {...stroke} />
        </>
      );
    case 'family_restroom':
    case 'group':
      return (
        <>
          <Circle cx="9" cy="7" r="3" {...stroke} />
          <Path d="M3 20v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1" {...stroke} />
          <Circle cx="17" cy="9" r="2.5" {...stroke} />
          <Path d="M21 20v-1a3.5 3.5 0 0 0-3-3.45" {...stroke} />
        </>
      );
    case 'description':
      return (
        <>
          <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" {...stroke} />
          <Polyline points="14 2 14 8 20 8" {...stroke} />
          <Line x1="8" y1="13" x2="16" y2="13" {...stroke} />
          <Line x1="8" y1="17" x2="13" y2="17" {...stroke} />
        </>
      );
    case 'picture_as_pdf':
      return (
        <>
          <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" {...stroke} />
          <Polyline points="14 2 14 8 20 8" {...stroke} />
          <Path d="M8 14h2.2a1.3 1.3 0 0 1 0 2.6H8V14z" {...stroke} />
          <Line x1="14" y1="14" x2="14" y2="18" {...stroke} />
          <Line x1="14" y1="14" x2="16.5" y2="14" {...stroke} />
          <Line x1="14" y1="16" x2="16" y2="16" {...stroke} />
        </>
      );
    case 'upload_file':
      return (
        <>
          <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" {...stroke} />
          <Polyline points="14 2 14 8 20 8" {...stroke} />
          <Line x1="12" y1="18" x2="12" y2="12" {...stroke} />
          <Polyline points="9 14.5 12 11.5 15 14.5" {...stroke} />
        </>
      );
    case 'event_available':
      return (
        <>
          <Rect x="3" y="4" width="18" height="18" rx="2" {...stroke} />
          <Line x1="16" y1="2" x2="16" y2="6" {...stroke} />
          <Line x1="8" y1="2" x2="8" y2="6" {...stroke} />
          <Line x1="3" y1="10" x2="21" y2="10" {...stroke} />
          <Polyline points="9 16 11 18 15.5 13.5" {...stroke} />
        </>
      );
    case 'open_in_full':
      return (
        <>
          <Polyline points="15 3 21 3 21 9" {...stroke} />
          <Polyline points="9 21 3 21 3 15" {...stroke} />
          <Line x1="21" y1="3" x2="14" y2="10" {...stroke} />
          <Line x1="3" y1="21" x2="10" y2="14" {...stroke} />
        </>
      );
    case 'auto_awesome':
      return (
        <>
          <Path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3z" {...stroke} />
          <Path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z" {...stroke} />
        </>
      );
    case 'edit':
      return (
        <>
          <Path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" {...stroke} />
          <Path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" {...stroke} />
        </>
      );
    case 'fact_check':
      return (
        <>
          <Rect x="3" y="4" width="18" height="16" rx="2" {...stroke} />
          <Line x1="7" y1="9" x2="11" y2="9" {...stroke} />
          <Line x1="7" y1="13" x2="11" y2="13" {...stroke} />
          <Polyline points="13.5 11.5 15 13 18 9.5" {...stroke} />
        </>
      );
    default:
      return <Circle cx="12" cy="12" r="8" {...stroke} />;
  }
}

export function AppIcon({
  name,
  size = 22,
  color,
}: {
  name: string;
  size?: number;
  color?: string;
}) {
  const { colors } = useTheme();
  const resolvedColor = color ?? colors.onSurface;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {renderIcon(name, resolvedColor, colors.onPrimary)}
    </Svg>
  );
}
