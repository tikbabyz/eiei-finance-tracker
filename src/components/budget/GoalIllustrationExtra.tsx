'use client';

import React from 'react';

export const EXTRA_GOAL_ILLUSTRATION_KEYS = [
  'Handbag',
  'Camera',
  'Watch',
  'Gamepad',
  'Beauty',
  'Ring',
  'GoldBar',
  'Motorcycle',
  'Sofa',
  'Diamond',
  'CoinJar',
  'Suitcase',
  'Beach',
  'Ticket',
  'Pet',
  'Bike',
  'Coffee',
  'Headphones',
] as const;

export type ExtraGoalIllustrationKey = (typeof EXTRA_GOAL_ILLUSTRATION_KEYS)[number];

const STROKE = '#6e5868';

export function renderExtraGoalIllustrationSvg(
  icon: ExtraGoalIllustrationKey,
  accent: string
): React.ReactNode {
  switch (icon) {
    case 'Handbag':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Curved handle */}
          <path
            d="M23 24V18C23 13.6 26.6 10 31 10H33C37.4 10 41 13.6 41 18V24"
            stroke={STROKE}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Bag body */}
          <path
            d="M14 26C14 23.8 15.8 22 18 22H46C48.2 22 50 23.8 50 26L52 46C52.3 49.5 49.5 52.5 46 52.5H18C14.5 52.5 11.7 49.5 12 46L14 26Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Flap */}
          <path
            d="M14 27L32 36L50 27"
            fill="#fdebf2"
            fillOpacity="0.45"
            stroke={STROKE}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Gold clasp */}
          <rect x="28.5" y="33" width="7" height="7" rx="2" fill="#fde68a" stroke={STROKE} strokeWidth="1.9" />
          <circle cx="32" cy="36.5" r="1.2" fill={STROKE} />
          {/* Cute ribbon charm */}
          <circle cx="44" cy="24" r="3" fill="#fff3c4" stroke={STROKE} strokeWidth="1.5" />
        </svg>
      );

    case 'Camera':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Shutter button & viewfinder hump */}
          <rect x="16" y="16" width="7" height="5" rx="2" fill="#fde68a" stroke={STROKE} strokeWidth="1.9" />
          <path
            d="M24 20L27 14H37L40 20H24Z"
            fill="#d9d5eb"
            stroke={STROKE}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Body */}
          <rect x="10" y="20" width="44" height="30" rx="7" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          {/* Center band */}
          <rect x="10" y="27" width="44" height="16" fill="#fff7ee" fillOpacity="0.32" />
          {/* Lens outer & inner */}
          <circle cx="32" cy="35" r="10.5" fill="#fff7ee" stroke={STROKE} strokeWidth="2.2" />
          <circle cx="32" cy="35" r="6.5" fill="#d9eefc" stroke={STROKE} strokeWidth="1.9" />
          <circle cx="29.5" cy="32.5" r="2" fill="#ffffff" />
          {/* Flash */}
          <circle cx="46" cy="26" r="2.3" fill="#fff3c4" stroke={STROKE} strokeWidth="1.5" />
        </svg>
      );

    case 'Watch':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Top & bottom straps */}
          <rect x="24" y="8" width="16" height="13" rx="4" fill={accent} stroke={STROKE} strokeWidth="2.1" />
          <rect x="24" y="43" width="16" height="13" rx="4" fill={accent} stroke={STROKE} strokeWidth="2.1" />
          {/* Crown */}
          <rect x="45.5" y="29" width="4.5" height="6" rx="2" fill="#fde68a" stroke={STROKE} strokeWidth="1.8" />
          {/* Dial frame */}
          <circle cx="32" cy="32" r="14.5" fill="#fde68a" stroke={STROKE} strokeWidth="2.2" />
          <circle cx="32" cy="32" r="11" fill="#fffdf9" stroke={STROKE} strokeWidth="1.8" />
          {/* Hands */}
          <path d="M32 25.5V32L37 35" stroke={STROKE} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="1.8" fill={accent} />
          {/* Tick dots */}
          <circle cx="32" cy="23.2" r="1" fill={STROKE} />
          <circle cx="32" cy="40.8" r="1" fill={STROKE} />
          <circle cx="23.2" cy="32" r="1" fill={STROKE} />
          <circle cx="40.8" cy="32" r="1" fill={STROKE} />
        </svg>
      );

    case 'Gamepad':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Controller body */}
          <path
            d="M17 22H47C52 22 55 26 54 31L51.5 44.5C50.7 48.3 46.8 50.2 43.5 48.2L38 44H26L20.5 48.2C17.2 50.2 13.3 48.3 12.5 44.5L10 31C9 26 12 22 17 22Z"
            fill="#d9d5eb"
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* D-pad */}
          <path d="M21 29V37M17 33H25" stroke={STROKE} strokeWidth="3.2" strokeLinecap="round" />
          {/* Action buttons */}
          <circle cx="43" cy="29.5" r="2.3" fill={accent} stroke={STROKE} strokeWidth="1.5" />
          <circle cx="47.5" cy="34" r="2.3" fill="#fde68a" stroke={STROKE} strokeWidth="1.5" />
          <circle cx="38.5" cy="34" r="2.3" fill="#d9eefc" stroke={STROKE} strokeWidth="1.5" />
          <circle cx="43" cy="38.5" r="2.3" fill="#d1f2dc" stroke={STROKE} strokeWidth="1.5" />
          {/* Center pill */}
          <rect x="29" y="31.5" width="6" height="3" rx="1.5" fill={STROKE} opacity="0.55" />
        </svg>
      );

    case 'Beauty':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Perfume / Serum bottle */}
          <rect x="14" y="25" width="22" height="27" rx="6" fill="#fdebf2" stroke={STROKE} strokeWidth="2.2" />
          <rect x="20" y="18" width="10" height="7" rx="2" fill="#fde68a" stroke={STROKE} strokeWidth="1.9" />
          <rect x="22" y="13" width="6" height="5" rx="1.5" fill="#fffdf9" stroke={STROKE} strokeWidth="1.8" />
          <rect x="18.5" y="33" width="13" height="11" rx="2.5" fill="#fffdf9" stroke={STROKE} strokeWidth="1.6" />
          <circle cx="25" cy="38.5" r="2.4" fill={accent} />
          {/* Lipstick */}
          <rect x="40" y="32" width="11" height="20" rx="3" fill="#fde68a" stroke={STROKE} strokeWidth="2.1" />
          <path
            d="M42 32V21.5C42 19.5 44 17 49 16V32H42Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Sparkle */}
          <path d="M51 12L52.3 15L55.3 16.3L52.3 17.6L51 20.6L49.7 17.6L46.7 16.3L49.7 15L51 12Z" fill="#fde68a" stroke={STROKE} strokeWidth="1.2" />
        </svg>
      );

    case 'Ring':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Ring band */}
          <circle cx="32" cy="38" r="15" stroke="#fde68a" strokeWidth="6" />
          <circle cx="32" cy="38" r="18" stroke={STROKE} strokeWidth="2.1" />
          <circle cx="32" cy="38" r="12" stroke={STROKE} strokeWidth="2.1" />
          {/* Diamond gem */}
          <path
            d="M23 18L27.5 11H36.5L41 18L32 27L23 18Z"
            fill="#d9eefc"
            stroke={STROKE}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M23 18H41M27.5 11L30 18L32 27L34 18L36.5 11" stroke={STROKE} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Sparkles */}
          <path d="M13 15L14.5 18L17.5 19.5L14.5 21L13 24L11.5 21L8.5 19.5L11.5 18L13 15Z" fill={accent} stroke={STROKE} strokeWidth="1.2" />
          <circle cx="51" cy="17" r="2.2" fill="#fde68a" stroke={STROKE} strokeWidth="1.4" />
        </svg>
      );

    case 'GoldBar':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Bottom left bar */}
          <path
            d="M8 49L13 35H29L34 49H8Z"
            fill="#fcd34d"
            stroke={STROKE}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M13.5 41H28.5" stroke="#fff9db" strokeWidth="2" strokeLinecap="round" />
          {/* Bottom right bar */}
          <path
            d="M30 49L35 35H51L56 49H30Z"
            fill="#fbbf24"
            stroke={STROKE}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M35.5 41H50.5" stroke="#fff9db" strokeWidth="2" strokeLinecap="round" />
          {/* Top bar */}
          <path
            d="M19 35L24 21H40L45 35H19Z"
            fill="#fde68a"
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M25 27H39" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
          {/* Sparkle */}
          <path d="M49 12L50.8 15.8L54.6 17.6L50.8 19.4L49 23.2L47.2 19.4L43.4 17.6L47.2 15.8L49 12Z" fill={accent} stroke={STROKE} strokeWidth="1.3" />
          <circle cx="15" cy="19" r="2.2" fill="#fff3c4" stroke={STROKE} strokeWidth="1.4" />
        </svg>
      );

    case 'Motorcycle':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Wheels */}
          <circle cx="18" cy="45" r="8" fill="#d9d5eb" stroke={STROKE} strokeWidth="2.2" />
          <circle cx="18" cy="45" r="3" fill="#fffdf9" stroke={STROKE} strokeWidth="1.6" />
          <circle cx="47" cy="45" r="8" fill="#d9d5eb" stroke={STROKE} strokeWidth="2.2" />
          <circle cx="47" cy="45" r="3" fill="#fffdf9" stroke={STROKE} strokeWidth="1.6" />
          {/* Scooter body */}
          <path
            d="M12 40C12 33 17 30 24 30H33L39 20H45L42 32H49C52.5 32 55 35 55 39V42H12V40Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Seat */}
          <rect x="17" y="25" width="15" height="5.5" rx="2.75" fill="#8b7a8c" stroke={STROKE} strokeWidth="2" />
          {/* Headlight & mirror */}
          <circle cx="48.5" cy="23.5" r="3.5" fill="#fff3c4" stroke={STROKE} strokeWidth="1.9" />
          <path d="M40 20L37 14H42" stroke={STROKE} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Ground line */}
          <line x1="8" y1="54" x2="56" y2="54" stroke={STROKE} strokeWidth="1.8" strokeLinecap="round" opacity="0.55" />
        </svg>
      );

    case 'Sofa':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Backrest */}
          <rect x="13" y="18" width="38" height="20" rx="7" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          {/* Cushions */}
          <rect x="18" y="23" width="12" height="10" rx="3.5" fill="#fff7ee" stroke={STROKE} strokeWidth="1.7" />
          <rect x="34" y="23" width="12" height="10" rx="3.5" fill="#fde68a" stroke={STROKE} strokeWidth="1.7" />
          {/* Seat base */}
          <rect x="10" y="34" width="44" height="14" rx="5" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          {/* Armrests */}
          <rect x="8" y="28" width="8" height="18" rx="4" fill="#fdebf2" stroke={STROKE} strokeWidth="2.1" />
          <rect x="48" y="28" width="8" height="18" rx="4" fill="#fdebf2" stroke={STROKE} strokeWidth="2.1" />
          {/* Wooden legs */}
          <line x1="15" y1="48" x2="14" y2="54" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <line x1="49" y1="48" x2="50" y2="54" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'Diamond':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Gem outer */}
          <path
            d="M11 26L19 14H45L53 26L32 52L11 26Z"
            fill="#d9eefc"
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Accent top facet */}
          <path d="M19 14H45L41 26H23L19 14Z" fill={accent} fillOpacity="0.45" />
          {/* Facet lines */}
          <path
            d="M11 26H53M19 14L23 26L32 52L41 26L45 14M23 26L32 14L41 26"
            stroke={STROKE}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Highlight */}
          <path d="M26 20L30 20" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'CoinJar':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Jar lid */}
          <rect x="20" y="13" width="24" height="6.5" rx="3" fill={accent} stroke={STROKE} strokeWidth="2.1" />
          {/* Glass jar */}
          <rect x="15" y="19.5" width="34" height="34" rx="10" fill="#eef7ff" stroke={STROKE} strokeWidth="2.2" />
          {/* Coins inside */}
          <circle cx="25" cy="43" r="5.5" fill="#fde68a" stroke={STROKE} strokeWidth="1.8" />
          <circle cx="38" cy="44" r="5.5" fill="#fcd34d" stroke={STROKE} strokeWidth="1.8" />
          <circle cx="32" cy="35" r="5.5" fill="#fde68a" stroke={STROKE} strokeWidth="1.8" />
          {/* Sprout growing on top */}
          <path d="M32 30V24" stroke="#2d9f74" strokeWidth="2" strokeLinecap="round" />
          <path d="M32 25C28 24 27 21 29 20C31 19 32 22 32 25Z" fill="#a7e6c5" stroke={STROKE} strokeWidth="1.5" />
          <path d="M32 25C36 24 37 21 35 20C33 19 32 22 32 25Z" fill="#a7e6c5" stroke={STROKE} strokeWidth="1.5" />
          {/* Glass shine */}
          <path d="M20 26V35" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
        </svg>
      );

    case 'Suitcase':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Pull handle */}
          <path d="M26 21V13C26 11.3 27.3 10 29 10H35C36.7 10 38 11.3 38 13V21" stroke={STROKE} strokeWidth="2.2" />
          {/* Wheels */}
          <circle cx="22" cy="53" r="3.2" fill="#8b7a8c" stroke={STROKE} strokeWidth="1.8" />
          <circle cx="42" cy="53" r="3.2" fill="#8b7a8c" stroke={STROKE} strokeWidth="1.8" />
          {/* Case body */}
          <rect x="16" y="20" width="32" height="31" rx="6.5" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          {/* Vertical ribs */}
          <line x1="25" y1="26" x2="25" y2="45" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
          <line x1="39" y1="26" x2="39" y2="45" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
          {/* Cute travel sticker patch */}
          <rect x="27" y="30" width="12" height="9" rx="2.5" transform="rotate(-8 33 34.5)" fill="#fff3c4" stroke={STROKE} strokeWidth="1.6" />
          <circle cx="33" cy="34.5" r="2" fill="#f9a8c9" />
        </svg>
      );

    case 'Beach':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Sun */}
          <circle cx="47" cy="17" r="6" fill="#fde68a" stroke={STROKE} strokeWidth="1.9" />
          {/* Umbrella pole */}
          <path d="M29 25L25 46" stroke={STROKE} strokeWidth="2.4" strokeLinecap="round" />
          {/* Umbrella canopy */}
          <path
            d="M11 28C12.5 16.5 22 11 31 13C40 15 46 22.5 45 33L11 28Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M22 29.5C23 20 27 14 31 13C34 16 35 23 34 31.3" fill="#fff7ee" stroke={STROKE} strokeWidth="1.8" />
          {/* Sea waves & sandy beach */}
          <path d="M10 47C18 43 28 43 38 46C45 48 51 47 55 45V53H10V47Z" fill="#fde68a" stroke={STROKE} strokeWidth="2" strokeLinejoin="round" />
          <path d="M10 43Q16 40 22 43T34 43T46 43T55 42" stroke="#7cb7e8" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'Ticket':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Back ticket */}
          <rect
            x="13"
            y="15"
            width="38"
            height="22"
            rx="5"
            transform="rotate(-12 32 26)"
            fill="#fde68a"
            stroke={STROKE}
            strokeWidth="2.1"
          />
          {/* Front ticket */}
          <path
            d="M11 26C11 23.8 12.8 22 15 22H49C51.2 22 53 23.8 53 26V29.5C50.8 29.5 49 31.3 49 33.5C49 35.7 50.8 37.5 53 37.5V41C53 43.2 51.2 45 49 45H15C12.8 45 11 43.2 11 41V37.5C13.2 37.5 15 35.7 15 33.5C15 31.3 13.2 29.5 11 29.5V26Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Perforation */}
          <line x1="39" y1="24" x2="39" y2="43" stroke="#fff7ee" strokeWidth="2" strokeDasharray="3 3" />
          {/* Star emblem */}
          <path
            d="M26 27.5L27.8 31.2L31.8 31.8L28.9 34.6L29.6 38.6L26 36.7L22.4 38.6L23.1 34.6L20.2 31.8L24.2 31.2L26 27.5Z"
            fill="#fff3c4"
            stroke={STROKE}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'Pet':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Toe beans */}
          <ellipse cx="17" cy="28" rx="5.5" ry="7" transform="rotate(-18 17 28)" fill={accent} stroke={STROKE} strokeWidth="2.1" />
          <ellipse cx="27" cy="19" rx="5.5" ry="7.2" transform="rotate(-6 27 19)" fill={accent} stroke={STROKE} strokeWidth="2.1" />
          <ellipse cx="38" cy="19" rx="5.5" ry="7.2" transform="rotate(6 38 19)" fill={accent} stroke={STROKE} strokeWidth="2.1" />
          <ellipse cx="47.5" cy="28" rx="5.5" ry="7" transform="rotate(18 47.5 28)" fill={accent} stroke={STROKE} strokeWidth="2.1" />
          {/* Main cushion pad */}
          <path
            d="M21 43C18.5 36.5 24 30.5 32 30.5C40 30.5 45.5 36.5 43 43C41.2 47.5 36.8 50.5 32 49.5C27.2 50.5 22.8 47.5 21 43Z"
            fill="#fdebf2"
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Heart center */}
          <path
            d="M32 44.5C32 44.5 26 40.8 26 37.5C26 35.6 27.5 34.5 29.2 34.5C30.4 34.5 31.4 35.2 32 36.2C32.6 35.2 33.6 34.5 34.8 34.5C36.5 34.5 38 35.6 38 37.5C38 40.8 32 44.5 32 44.5Z"
            fill={accent}
          />
        </svg>
      );

    case 'Bike':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Wheels */}
          <circle cx="17" cy="43" r="9.5" fill="#fff7ee" stroke={STROKE} strokeWidth="2.2" />
          <circle cx="17" cy="43" r="3" fill={accent} stroke={STROKE} strokeWidth="1.6" />
          <circle cx="47" cy="43" r="9.5" fill="#fff7ee" stroke={STROKE} strokeWidth="2.2" />
          <circle cx="47" cy="43" r="3" fill={accent} stroke={STROKE} strokeWidth="1.6" />
          {/* Frame */}
          <path
            d="M17 43L27 27H41L31 43H17ZM47 43L39 21H45"
            stroke={accent}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17 43L27 27H41L31 43H17ZM47 43L39 21H45"
            stroke={STROKE}
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Seat & cute front basket */}
          <line x1="22" y1="24" x2="30" y2="24" stroke={STROKE} strokeWidth="3" strokeLinecap="round" />
          <rect x="44" y="23" width="10" height="8" rx="2.5" fill="#fde68a" stroke={STROKE} strokeWidth="1.8" />
        </svg>
      );

    case 'Coffee':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Steam */}
          <path d="M24 17C24 14 27 14 27 11" stroke={STROKE} strokeWidth="2" strokeLinecap="round" />
          <path d="M33 16C33 13 36 13 36 10" stroke={STROKE} strokeWidth="2" strokeLinecap="round" />
          {/* Handle */}
          <path d="M44 27H48C51.3 27 54 29.7 54 33C54 36.3 51.3 39 48 39H44" stroke={STROKE} strokeWidth="2.4" />
          {/* Cup body */}
          <path
            d="M15 23H45V36C45 44.3 38.3 51 30 51C21.7 51 15 44.3 15 36V23Z"
            fill={accent}
            stroke={STROKE}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Saucer */}
          <rect x="11" y="49" width="38" height="5" rx="2.5" fill="#fff7ee" stroke={STROKE} strokeWidth="2" />
          {/* Latte heart */}
          <path
            d="M30 41C30 41 24.5 37.5 24.5 34.3C24.5 32.5 25.9 31.4 27.5 31.4C28.6 31.4 29.5 32 30 33C30.5 32 31.4 31.4 32.5 31.4C34.1 31.4 35.5 32.5 35.5 34.3C35.5 37.5 30 41 30 41Z"
            fill="#fff7ee"
            stroke={STROKE}
            strokeWidth="1.4"
          />
        </svg>
      );

    case 'Headphones':
      return (
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          {/* Headband */}
          <path
            d="M14 36V31C14 20.5 22 12.5 32 12.5C42 12.5 50 20.5 50 31V36"
            stroke={STROKE}
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <path
            d="M14 36V31C14 20.5 22 12.5 32 12.5C42 12.5 50 20.5 50 31V36"
            stroke={accent}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Ear cups */}
          <rect x="10" y="33" width="11" height="19" rx="5.5" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          <rect x="43" y="33" width="11" height="19" rx="5.5" fill={accent} stroke={STROKE} strokeWidth="2.2" />
          {/* Soft cushions */}
          <rect x="18" y="35" width="4.5" height="15" rx="2.2" fill="#fff7ee" stroke={STROKE} strokeWidth="1.7" />
          <rect x="41.5" y="35" width="4.5" height="15" rx="2.2" fill="#fff7ee" stroke={STROKE} strokeWidth="1.7" />
          {/* Cute music note */}
          <circle cx="30" cy="40" r="2.6" fill="#fde68a" stroke={STROKE} strokeWidth="1.6" />
          <path d="M32.6 40V31L38 29.5V37" stroke={STROKE} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="35.6" cy="37.8" r="2.4" fill="#fde68a" stroke={STROKE} strokeWidth="1.6" />
        </svg>
      );
  }
}
