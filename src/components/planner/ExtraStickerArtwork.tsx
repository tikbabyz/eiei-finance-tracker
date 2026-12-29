'use client';

import React from 'react';

export const EXTRA_STICKER_KEYS = [
  'pet_cat',
  'pet_bunny',
  'pet_shiba',
  'pet_duck',
  'pet_panda',
  'pet_frog',
  'cafe_matcha',
  'cafe_croissant',
  'cafe_donut',
  'cafe_pudding',
  'cafe_icecream',
  'cafe_strawberry',
  'cafe_ramen',
  'fin_payday',
  'fin_shopping_bag',
  'fin_parcel',
  'fin_card',
  'fin_paid_stamp',
  'fin_money_bag',
  'plan_washi_pink',
  'plan_washi_mint',
  'plan_important',
  'plan_good_day',
  'plan_rainbow',
  'plan_sun',
  'fest_cake_bday',
  'fest_firework',
  'fest_valentine',
  'fest_sakura',
  'fest_pumpkin',
] as const;

export type ExtraStickerKey = (typeof EXTRA_STICKER_KEYS)[number];

export const EXTRA_STICKER_KEY_SET: ReadonlySet<string> = new Set<string>(EXTRA_STICKER_KEYS);

const INK = '#6b4f4b';
const INK_DARK = '#543c39';
const BLUSH = '#f9a8c9';

export function renderExtraStickerArtwork(id: ExtraStickerKey, uid: string): React.ReactNode {
  switch (id) {
    // =========================================================================
    // Cute Pets Pack (6)
    // =========================================================================
    case 'pet_cat':
      return (
        <g>
          {/* Pointy cat ears */}
          <path d="M16 28L14 12L28 20Z" fill="#fffdf9" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M17.5 23L16.5 15.5L23.5 19.5Z" fill="#f9c6d9" />
          <path d="M48 28L50 12L36 20Z" fill="#f4b183" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M46.5 23L47.5 15.5L40.5 19.5Z" fill="#f9c6d9" />
          {/* Chubby calico head */}
          <path
            d="M11 37C11 23 19.5 17 32 17C44.5 17 53 23 53 37C53 49 44.5 54.5 32 54.5C19.5 54.5 11 49 11 37Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2.4"
          />
          {/* Calico patches */}
          <path d="M36 17.5C44.5 19 51 24 52 33C46 33 41 29 36 17.5Z" fill="#f4b183" />
          <path d="M12.5 30C15 24 20 20 24 19C23 25 18 30 12.5 30Z" fill="#a88b7d" opacity="0.65" />
          {/* Cute eyes & cheeks */}
          <circle cx="23.5" cy="35" r="2.6" fill={INK_DARK} />
          <circle cx="22.6" cy="34" r="0.9" fill="#ffffff" />
          <circle cx="40.5" cy="35" r="2.6" fill={INK_DARK} />
          <circle cx="39.6" cy="34" r="0.9" fill="#ffffff" />
          <ellipse cx="18.5" cy="39.5" rx="4.2" ry="2.6" fill={BLUSH} opacity="0.72" />
          <ellipse cx="45.5" cy="39.5" rx="4.2" ry="2.6" fill={BLUSH} opacity="0.72" />
          {/* Nose & :3 mouth */}
          <path d="M30.4 37.5H33.6L32 39.4Z" fill="#f284a8" />
          <path d="M28.8 40.5Q30.4 42.6 32 40.5Q33.6 42.6 35.2 40.5" fill="none" stroke={INK_DARK} strokeWidth="1.8" strokeLinecap="round" />
          {/* Whiskers */}
          <path d="M9 36H15M9.5 40.5H15.5M49 36H55M48.5 40.5H54.5" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );

    case 'pet_bunny':
      return (
        <g>
          {/* Tall bunny ears */}
          <ellipse cx="23" cy="18" rx="5.5" ry="13" transform="rotate(-10 23 18)" fill="#fff7fa" stroke={INK} strokeWidth="2.3" />
          <ellipse cx="23" cy="18.5" rx="2.6" ry="8.5" transform="rotate(-10 23 18.5)" fill="#fbc5dc" />
          <ellipse cx="41" cy="18" rx="5.5" ry="13" transform="rotate(10 41 18)" fill="#fff7fa" stroke={INK} strokeWidth="2.3" />
          <ellipse cx="41" cy="18.5" rx="2.6" ry="8.5" transform="rotate(10 41 18.5)" fill="#fbc5dc" />
          {/* Squishy bunny face */}
          <ellipse cx="32" cy="40" rx="19.5" ry="15.5" fill="#fff7fa" stroke={INK} strokeWidth="2.4" />
          <ellipse cx="32" cy="48.5" rx="13" ry="4.5" fill="#fce4ee" />
          {/* Eyes */}
          <circle cx="24" cy="38.5" r="2.6" fill={INK_DARK} />
          <circle cx="23.2" cy="37.5" r="0.9" fill="#ffffff" />
          <circle cx="40" cy="38.5" r="2.6" fill={INK_DARK} />
          <circle cx="39.2" cy="37.5" r="0.9" fill="#ffffff" />
          {/* Cheeks & pink nose */}
          <ellipse cx="18.5" cy="42.5" rx="4.2" ry="2.6" fill={BLUSH} opacity="0.78" />
          <ellipse cx="45.5" cy="42.5" rx="4.2" ry="2.6" fill={BLUSH} opacity="0.78" />
          <ellipse cx="32" cy="41.5" rx="2.2" ry="1.5" fill="#f284a8" />
          <path d="M29.4 44Q32 46.4 34.6 44" fill="none" stroke={INK_DARK} strokeWidth="1.8" strokeLinecap="round" />
          {/* Mini pastel bow on ear */}
          <circle cx="37" cy="27" r="2.6" fill="#f9a8c9" stroke={INK} strokeWidth="1.5" />
          <circle cx="42" cy="28" r="2.6" fill="#f9a8c9" stroke={INK} strokeWidth="1.5" />
          <circle cx="39.5" cy="27.5" r="1.6" fill="#fde68a" stroke={INK} strokeWidth="1.2" />
        </g>
      );

    case 'pet_shiba':
      return (
        <g>
          {/* Shiba triangular ears */}
          <path d="M14 28L15 12L28 19Z" fill="#e8ab6f" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M17.5 23L18 16L24 19.5Z" fill="#fde8d4" />
          <path d="M50 28L49 12L36 19Z" fill="#e8ab6f" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M46.5 23L46 16L40 19.5Z" fill="#fde8d4" />
          {/* Round Shiba face */}
          <path
            d="M10 38C10 24 19 17.5 32 17.5C45 17.5 54 24 54 38C54 49 44.5 54.5 32 54.5C19.5 54.5 10 49 10 38Z"
            fill="#e8ab6f"
            stroke={INK}
            strokeWidth="2.4"
          />
          {/* Cream Shiba cheek mask */}
          <path
            d="M12.5 41C14 35 20 34 25 36.5C28 33.5 36 33.5 39 36.5C44 34 50 35 51.5 41C50.5 49 43 53.5 32 53.5C21 53.5 13.5 49 12.5 41Z"
            fill="#fff8ef"
          />
          {/* Cute Shiba eyebrow dots */}
          <ellipse cx="24" cy="28.5" rx="2.6" ry="1.8" fill="#fff8ef" />
          <ellipse cx="40" cy="28.5" rx="2.6" ry="1.8" fill="#fff8ef" />
          {/* Happy eyes & cheeks */}
          <circle cx="23.5" cy="34.5" r="2.5" fill={INK_DARK} />
          <circle cx="22.8" cy="33.6" r="0.85" fill="#ffffff" />
          <circle cx="40.5" cy="34.5" r="2.5" fill={INK_DARK} />
          <circle cx="39.8" cy="33.6" r="0.85" fill="#ffffff" />
          <ellipse cx="18" cy="40" rx="4" ry="2.4" fill={BLUSH} opacity="0.65" />
          <ellipse cx="46" cy="40" rx="4" ry="2.4" fill={BLUSH} opacity="0.65" />
          {/* Nose & happy smile */}
          <ellipse cx="32" cy="38.2" rx="2.8" ry="2" fill={INK_DARK} />
          <path d="M28.5 41.5Q30.3 43.8 32 41.7Q33.7 43.8 35.5 41.5" fill="none" stroke={INK_DARK} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M30.5 43.2Q32 46.5 33.5 43.2Z" fill="#f284a8" stroke={INK_DARK} strokeWidth="1.2" />
        </g>
      );

    case 'pet_duck':
      return (
        <g>
          {/* Little head tuft */}
          <path d="M31 15C29 10 34 9 35 13C38 11 39 14 36 16" fill="#fde68a" stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Fluffy duck body */}
          <path
            d="M15 41C15 34 19 30 22 29C19 23 23 15 32 15C41 15 45 23 42 29C47 31 50 36 49 43C48 50.5 41 54.5 32 54.5C22 54.5 15 50 15 41Z"
            fill="#fef08a"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Little wing */}
          <path d="M37 36C43 35 46 40 43 45C39 46 36 43 37 36Z" fill="#fde047" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Eyes & cheeks */}
          <circle cx="25.5" cy="25.5" r="2.3" fill={INK_DARK} />
          <circle cx="24.9" cy="24.8" r="0.8" fill="#ffffff" />
          <circle cx="38.5" cy="25.5" r="2.3" fill={INK_DARK} />
          <circle cx="37.9" cy="24.8" r="0.8" fill="#ffffff" />
          <ellipse cx="21.5" cy="29" rx="3.2" ry="2" fill={BLUSH} opacity="0.72" />
          <ellipse cx="42.5" cy="29" rx="3.2" ry="2" fill={BLUSH} opacity="0.72" />
          {/* Orange bill */}
          <ellipse cx="32" cy="29.5" rx="5" ry="3.2" fill="#fb923c" stroke={INK} strokeWidth="1.9" />
          {/* Tiny orange feet */}
          <ellipse cx="25" cy="54.5" rx="4" ry="2.2" fill="#fb923c" stroke={INK} strokeWidth="1.8" />
          <ellipse cx="39" cy="54.5" rx="4" ry="2.2" fill="#fb923c" stroke={INK} strokeWidth="1.8" />
        </g>
      );

    case 'pet_panda':
      return (
        <g>
          {/* Round dark ears */}
          <circle cx="18" cy="18" r="8" fill={INK_DARK} stroke={INK_DARK} strokeWidth="2" />
          <circle cx="46" cy="18" r="8" fill={INK_DARK} stroke={INK_DARK} strokeWidth="2" />
          {/* Chubby white panda head */}
          <path
            d="M11 37C11 22 19.5 16 32 16C44.5 16 53 22 53 37C53 49 44.5 54.5 32 54.5C19.5 54.5 11 49 11 37Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2.4"
          />
          {/* Eye patches */}
          <ellipse cx="22.5" cy="34.5" rx="6.5" ry="5.2" transform="rotate(-15 22.5 34.5)" fill={INK_DARK} />
          <ellipse cx="41.5" cy="34.5" rx="6.5" ry="5.2" transform="rotate(15 41.5 34.5)" fill={INK_DARK} />
          {/* Sparkling eyes */}
          <circle cx="23.5" cy="34" r="2" fill="#ffffff" />
          <circle cx="24" cy="34.2" r="0.9" fill={INK_DARK} />
          <circle cx="40.5" cy="34" r="2" fill="#ffffff" />
          <circle cx="40" cy="34.2" r="0.9" fill={INK_DARK} />
          {/* Cheeks, nose, smile */}
          <ellipse cx="17.5" cy="41.5" rx="4" ry="2.4" fill={BLUSH} opacity="0.72" />
          <ellipse cx="46.5" cy="41.5" rx="4" ry="2.4" fill={BLUSH} opacity="0.72" />
          <ellipse cx="32" cy="38.5" rx="2.6" ry="1.8" fill={INK_DARK} />
          <path d="M29 41.5Q30.5 43.4 32 41.7Q33.5 43.4 35 41.5" fill="none" stroke={INK_DARK} strokeWidth="1.8" strokeLinecap="round" />
          {/* Bamboo leaf accent */}
          <path d="M48 45C53 42 56 44 54 48C51 50 48 49 48 45Z" fill="#9cd8a9" stroke={INK} strokeWidth="1.6" />
        </g>
      );

    case 'pet_frog':
      return (
        <g>
          {/* Bulging cute frog eyes */}
          <circle cx="21" cy="21" r="8.5" fill="#b7e4b9" stroke={INK} strokeWidth="2.3" />
          <circle cx="43" cy="21" r="8.5" fill="#b7e4b9" stroke={INK} strokeWidth="2.3" />
          <circle cx="21" cy="21" r="4.8" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          <circle cx="43" cy="21" r="4.8" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          <circle cx="21.5" cy="21" r="2.3" fill={INK_DARK} />
          <circle cx="42.5" cy="21" r="2.3" fill={INK_DARK} />
          <circle cx="20.7" cy="20" r="0.8" fill="#ffffff" />
          <circle cx="41.7" cy="20" r="0.8" fill="#ffffff" />
          {/* Round green body */}
          <ellipse cx="32" cy="39" rx="21.5" ry="15" fill="#b7e4b9" stroke={INK} strokeWidth="2.4" />
          {/* Cream tummy */}
          <ellipse cx="32" cy="45" rx="13" ry="7.5" fill="#f3fae9" />
          {/* Cheeks & wide happy smile */}
          <ellipse cx="18" cy="37.5" rx="4.2" ry="2.6" fill={BLUSH} opacity="0.75" />
          <ellipse cx="46" cy="37.5" rx="4.2" ry="2.6" fill={BLUSH} opacity="0.75" />
          <path d="M25 36.5Q32 42 39 36.5" fill="none" stroke={INK_DARK} strokeWidth="2.1" strokeLinecap="round" />
        </g>
      );

    // =========================================================================
    // Cafe & Sweets Pack (7)
    // =========================================================================
    case 'cafe_matcha':
      return (
        <g>
          {/* Bamboo green straw */}
          <path d="M35 8L39 7L34.5 23H31Z" fill="#7fc89b" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Whipped cream dome */}
          <path d="M18 24C18 16 24 13 32 13C40 13 46 16 46 24Z" fill="#fffdf9" stroke={INK} strokeWidth="2.3" />
          {/* Cup body */}
          <path
            d="M17.5 24.5L21.5 54C21.8 56 23.2 57 25 57H39C40.8 57 42.2 56 42.5 54L46.5 24.5Z"
            fill="#a7ddb0"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Milk bottom layer */}
          <path d="M20.2 43H43.8L42.5 54C42.2 56 40.8 57 39 57H25C23.2 57 21.8 56 21.5 54L20.2 43Z" fill="#fffdf5" />
          {/* Cute face */}
          <circle cx="27" cy="34.5" r="1.9" fill={INK_DARK} />
          <circle cx="37" cy="34.5" r="1.9" fill={INK_DARK} />
          <ellipse cx="23.5" cy="37.5" rx="2.4" ry="1.5" fill={BLUSH} opacity="0.75" />
          <ellipse cx="40.5" cy="37.5" rx="2.4" ry="1.5" fill={BLUSH} opacity="0.75" />
          <path d="M30 36.8Q32 38.8 34 36.8" fill="none" stroke={INK_DARK} strokeWidth="1.7" strokeLinecap="round" />
          {/* Matcha swirl */}
          <path d="M22 26Q27 29 32 26T42 26" fill="none" stroke="#68b07b" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'cafe_croissant':
      return (
        <g>
          {/* Main crescent pastry */}
          <path
            d="M11 41C11 26 21 17 32 17C43 17 53 26 53 41C53 46.5 47 48.5 43 44.5C40 41.5 36.5 39 32 39C27.5 39 24 41.5 21 44.5C17 48.5 11 46.5 11 41Z"
            fill="#f4be7e"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Flaky segments */}
          <path d="M24 19C22 27 23 34 26 39" fill="none" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
          <path d="M40 19C42 27 41 34 38 39" fill="none" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
          <path d="M16 29C17 34 19 38 22 41" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M48 29C47 34 45 38 42 41" fill="none" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
          {/* Glossy butter highlight */}
          <path d="M28 22.5Q32 21 36 22.5" fill="none" stroke="#fff5e0" strokeWidth="2.3" strokeLinecap="round" />
          {/* Cute tiny kawaii face */}
          <circle cx="29" cy="30" r="1.5" fill={INK_DARK} />
          <circle cx="35" cy="30" r="1.5" fill={INK_DARK} />
          <path d="M30.5 32.5Q32 34 33.5 32.5" fill="none" stroke={INK_DARK} strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'cafe_donut':
      return (
        <g>
          {/* Dough ring */}
          <circle cx="32" cy="33" r="21" fill="#f5c998" stroke={INK} strokeWidth="2.4" />
          {/* Pink strawberry glaze */}
          <path
            d="M12.5 31C13.5 20 22 12.5 32 12.5C42 12.5 50.5 20 51.5 31C50 35 46 33 44 36C42 39 38 35 35 37.5C32 40 28 36 25 38C22 40 19 35 16 36C13.5 36.5 12 34 12.5 31Z"
            fill="#f9a8c9"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Donut hole */}
          <circle cx="32" cy="33" r="7.2" fill="#fffdf9" stroke={INK} strokeWidth="2.2" />
          {/* Pastel sprinkles */}
          <rect x="20" y="18" width="5" height="2.2" rx="1.1" transform="rotate(-25 22.5 19.1)" fill="#fde68a" />
          <rect x="33" y="16" width="5" height="2.2" rx="1.1" transform="rotate(18 35.5 17.1)" fill="#bae6fd" />
          <rect x="43" y="23" width="5" height="2.2" rx="1.1" transform="rotate(42 45.5 24.1)" fill="#bbf7d0" />
          <rect x="16" y="27" width="5" height="2.2" rx="1.1" transform="rotate(28 18.5 28.1)" fill="#ffffff" />
          <rect x="42" y="31" width="4.5" height="2.2" rx="1.1" transform="rotate(-15 44.2 32.1)" fill="#fde68a" />
        </g>
      );

    case 'cafe_pudding':
      return (
        <g>
          {/* Little plate */}
          <ellipse cx="32" cy="51" rx="23" ry="6" fill="#fffdf9" stroke={INK} strokeWidth="2.2" />
          {/* Custard body */}
          <path
            d="M15 48L20 24C21 20 26 18 32 18C38 18 43 20 44 24L49 48C44 51.5 20 51.5 15 48Z"
            fill="#fef08a"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Caramel glaze top */}
          <path
            d="M19.5 26C20.5 20.5 25.5 18 32 18C38.5 18 43.5 20.5 44.5 26C42 29 39 26.5 36.5 29.5C34 32 31 27 28 29.5C25 31.5 22 28.5 19.5 26Z"
            fill="#c67d4e"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Whipped cream & cherry on top */}
          <circle cx="32" cy="14" r="4.5" fill="#f27d9c" stroke={INK} strokeWidth="1.9" />
          <circle cx="30.8" cy="12.8" r="1.2" fill="#ffffff" />
          {/* Cute face */}
          <circle cx="27" cy="39" r="1.8" fill={INK_DARK} />
          <circle cx="37" cy="39" r="1.8" fill={INK_DARK} />
          <ellipse cx="23.5" cy="41.5" rx="2.5" ry="1.4" fill={BLUSH} opacity="0.72" />
          <ellipse cx="40.5" cy="41.5" rx="2.5" ry="1.4" fill={BLUSH} opacity="0.72" />
          <path d="M30 41.2Q32 43 34 41.2" fill="none" stroke={INK_DARK} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );

    case 'cafe_icecream':
      return (
        <g>
          {/* Waffle cone */}
          <path
            d="M21 33H43L33.5 56C32.8 57.5 31.2 57.5 30.5 56L21 33Z"
            fill="#f4c78d"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path d="M25 38L37 44M27 45L35 49M39 38L27 44" stroke={INK} strokeWidth="1.4" opacity="0.5" strokeLinecap="round" />
          {/* Bottom mint scoop */}
          <circle cx="25" cy="29" r="10.5" fill="#bcebd2" stroke={INK} strokeWidth="2.2" />
          {/* Right strawberry scoop */}
          <circle cx="39" cy="29" r="10.5" fill="#fbc2d7" stroke={INK} strokeWidth="2.2" />
          {/* Top vanilla scoop */}
          <circle cx="32" cy="20" r="10.5" fill="#fff8e7" stroke={INK} strokeWidth="2.2" />
          {/* Cute face on top scoop */}
          <circle cx="28.5" cy="19.5" r="1.6" fill={INK_DARK} />
          <circle cx="35.5" cy="19.5" r="1.6" fill={INK_DARK} />
          <path d="M30.5 22Q32 23.5 33.5 22" fill="none" stroke={INK_DARK} strokeWidth="1.5" strokeLinecap="round" />
          {/* Cherry */}
          <circle cx="32" cy="9" r="3.4" fill="#f26b8a" stroke={INK} strokeWidth="1.7" />
        </g>
      );

    case 'cafe_strawberry':
      return (
        <g>
          {/* Berry body */}
          <path
            d="M32 55C22 55 13 42 14 29C14.7 20 22 16 32 16C42 16 49.3 20 50 29C51 42 42 55 32 55Z"
            fill="#fb8da9"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Leaf crown */}
          <path
            d="M21 19C23 14 28 14 32 17C36 14 41 14 43 19C39 21 35 20 32 23C29 20 25 21 21 19Z"
            fill="#9cd8a9"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M32 16V10" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          {/* Golden seeds */}
          <circle cx="21" cy="28" r="1.3" fill="#fff3c4" />
          <circle cx="43" cy="28" r="1.3" fill="#fff3c4" />
          <circle cx="23" cy="45" r="1.3" fill="#fff3c4" />
          <circle cx="41" cy="45" r="1.3" fill="#fff3c4" />
          <circle cx="32" cy="49" r="1.3" fill="#fff3c4" />
          {/* Cute face */}
          <circle cx="26.5" cy="34.5" r="2.1" fill={INK_DARK} />
          <circle cx="37.5" cy="34.5" r="2.1" fill={INK_DARK} />
          <ellipse cx="22.5" cy="38" rx="3" ry="1.8" fill="#ffd6e5" opacity="0.8" />
          <ellipse cx="41.5" cy="38" rx="3" ry="1.8" fill="#ffd6e5" opacity="0.8" />
          <path d="M29.5 37.5Q32 40 34.5 37.5" fill="none" stroke={INK_DARK} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'cafe_ramen':
      return (
        <g>
          {/* Steam & chopsticks */}
          <path d="M22 16C22 13 25 13 25 10" stroke={INK} strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
          <path d="M31 14C31 11 34 11 34 8" stroke={INK} strokeWidth="1.8" strokeLinecap="round" opacity="0.65" />
          <line x1="36" y1="24" x2="54" y2="12" stroke="#d49a6a" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="38" y1="27" x2="55" y2="18" stroke="#d49a6a" strokeWidth="2.6" strokeLinecap="round" />
          {/* Broth & toppings */}
          <ellipse cx="32" cy="29" rx="20" ry="7" fill="#fde68a" stroke={INK} strokeWidth="2.1" />
          {/* Half boiled egg */}
          <ellipse cx="23" cy="27.5" rx="5.5" ry="4" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          <circle cx="23" cy="27.5" r="2.3" fill="#fb923c" />
          {/* Narutomaki fishcake */}
          <circle cx="39" cy="28" r="4.5" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          <path d="M39 28m-2 0a2 2 0 1 0 4 0a1.2 1.2 0 1 0 -2.4 0" fill="none" stroke="#f284a8" strokeWidth="1.5" strokeLinecap="round" />
          {/* Bowl */}
          <path
            d="M11 29H53C52 43 44 50 32 50C20 50 12 43 11 29Z"
            fill="#f7a8b8"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <rect x="23" y="49" width="18" height="4.5" rx="2" fill="#f7a8b8" stroke={INK} strokeWidth="2" />
          <path d="M16 36H48" stroke="#fffdf9" strokeWidth="2.2" strokeDasharray="4 4" strokeLinecap="round" />
        </g>
      );

    // =========================================================================
    // Money & Shopping Pack (6)
    // =========================================================================
    case 'fin_payday':
      return (
        <g>
          {/* Starburst celebration badge */}
          <path
            d="M32 7L37.5 14.5L46.5 12L47 21L55.5 25L51 33L55.5 41L47 45L46.5 54L37.5 51.5L32 58L26.5 51.5L17.5 54L17 45L8.5 41L13 33L8.5 25L17 21L17.5 12L26.5 14.5Z"
            fill="#a7e6c5"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="32.5" r="16.5" fill="#fffdf9" stroke={INK} strokeWidth="1.8" strokeDasharray="3 2.5" />
          {/* PAYDAY text */}
          <text
            x="32"
            y="29.5"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="800"
            fill="#2d8a64"
            fontFamily="system-ui, sans-serif"
          >
            PAY
          </text>
          <text
            x="32"
            y="40.5"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="800"
            fill="#2d8a64"
            fontFamily="system-ui, sans-serif"
          >
            DAY!
          </text>
        </g>
      );

    case 'fin_shopping_bag':
      return (
        <g>
          {/* Bag handles */}
          <path d="M23 23V16C23 12 26.5 9.5 32 9.5C37.5 9.5 41 12 41 16V23" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
          {/* Pastel pink shopping bag */}
          <path
            d="M14 23H50L53 51C53.3 53.5 51.4 55.5 48.8 55.5H15.2C12.6 55.5 10.7 53.5 11 51L14 23Z"
            fill="#f9b8d4"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Ribbon & heart tag */}
          <path d="M14 29H50" stroke="#fffdf9" strokeWidth="2.2" opacity="0.7" />
          <path
            d="M32 46C32 46 23 40.5 23 35.8C23 33.2 25 31.5 27.5 31.5C29.3 31.5 30.8 32.5 32 34C33.2 32.5 34.7 31.5 36.5 31.5C39 31.5 41 33.2 41 35.8C41 40.5 32 46 32 46Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'fin_parcel':
      return (
        <g>
          {/* Cute delivery box */}
          <rect x="12" y="21" width="40" height="33" rx="6" fill="#ecc498" stroke={INK} strokeWidth="2.4" />
          {/* Top flaps */}
          <path d="M12 21L18 13H46L52 21H12Z" fill="#f7dab6" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
          {/* Center tape */}
          <rect x="28" y="13" width="8" height="19" fill="#f9a8c9" stroke={INK} strokeWidth="1.9" />
          {/* Shipping label */}
          <rect x="17" y="38" width="13" height="10" rx="2" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          <line x1="19.5" y1="41.5" x2="27.5" y2="41.5" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
          <line x1="19.5" y1="45" x2="25" y2="45" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
          {/* Cute heart stamp */}
          <circle cx="43" cy="43" r="4.5" fill="#fde68a" stroke={INK} strokeWidth="1.6" />
          <path d="M41.3 43L42.5 44.3L45 41.8" fill="none" stroke={INK_DARK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );

    case 'fin_card':
      return (
        <g>
          {/* Pastel credit card */}
          <rect
            x="8"
            y="17"
            width="48"
            height="31"
            rx="7"
            fill="#c7d8fb"
            stroke={INK}
            strokeWidth="2.4"
          />
          {/* Magnetic/accent stripe */}
          <rect x="8" y="24" width="48" height="6.5" fill="#9fb9f5" />
          {/* Gold EMV chip */}
          <rect x="14" y="34" width="10" height="8" rx="2" fill="#fde68a" stroke={INK} strokeWidth="1.7" />
          <line x1="14" y1="38" x2="24" y2="38" stroke={INK} strokeWidth="1.2" />
          {/* Contactless circles */}
          <circle cx="42" cy="38" r="4.5" fill="#f9a8c9" stroke={INK} strokeWidth="1.6" opacity="0.9" />
          <circle cx="47.5" cy="38" r="4.5" fill="#fde68a" stroke={INK} strokeWidth="1.6" opacity="0.85" />
          {/* Sparkle */}
          <path d="M51 11L52.3 14L55.3 15.3L52.3 16.6L51 19.6L49.7 16.6L46.7 15.3L49.7 14Z" fill="#fde68a" stroke={INK} strokeWidth="1.2" />
        </g>
      );

    case 'fin_paid_stamp':
      return (
        <g transform="rotate(-12 32 32)">
          {/* Rounded stamp frame */}
          <rect x="8" y="18" width="48" height="28" rx="8" fill="#d9f5e6" stroke="#2d8a64" strokeWidth="2.8" />
          <rect x="12" y="22" width="40" height="20" rx="5" fill="none" stroke="#2d8a64" strokeWidth="1.5" strokeDasharray="3 2" />
          <text
            x="32"
            y="36.5"
            textAnchor="middle"
            fontSize="13.5"
            fontWeight="800"
            letterSpacing="1.2"
            fill="#2d8a64"
            fontFamily="system-ui, sans-serif"
          >
            PAID
          </text>
        </g>
      );

    case 'fin_money_bag':
      return (
        <g>
          {/* Ruffled pouch top */}
          <path
            d="M23 19L20 11L27 14L32 9L37 14L44 11L41 19Z"
            fill="#fde68a"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Plump bag body */}
          <path
            d="M22 22C14 27 12 36 14 45C16 52 23 55.5 32 55.5C41 55.5 48 52 50 45C52 36 50 27 42 22Z"
            fill="#fef08a"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Pink tie ribbon */}
          <rect x="21" y="18.5" width="22" height="5" rx="2.5" fill="#f9a8c9" stroke={INK} strokeWidth="1.9" />
          {/* Baht / Bonus badge */}
          <circle cx="32" cy="39" r="10" fill="#fffdf9" stroke={INK} strokeWidth="1.9" />
          <text
            x="32"
            y="43.5"
            textAnchor="middle"
            fontSize="14"
            fontWeight="800"
            fill="#d48a28"
            fontFamily="system-ui, sans-serif"
          >
            ฿
          </text>
        </g>
      );

    // =========================================================================
    // Planner & Mood Pack (6)
    // =========================================================================
    case 'plan_washi_pink':
      return (
        <g transform="rotate(-8 32 32)">
          {/* Torn-edge pastel pink washi tape */}
          <path
            d="M7 22L10 26L7 30L10 34L7 38L10 42H54L57 38L54 34L57 30L54 26L57 22H7Z"
            fill="#fbc6dc"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Polka dots */}
          <circle cx="17" cy="28" r="2.3" fill="#fffdf9" />
          <circle cx="27" cy="35" r="2.3" fill="#fffdf9" />
          <circle cx="37" cy="28" r="2.3" fill="#fffdf9" />
          <circle cx="47" cy="35" r="2.3" fill="#fffdf9" />
          <circle cx="19" cy="37" r="1.8" fill="#fde68a" />
          <circle cx="45" cy="27" r="1.8" fill="#fde68a" />
        </g>
      );

    case 'plan_washi_mint':
      return (
        <g transform="rotate(7 32 32)">
          <defs>
            <pattern id={`${uid}-mintgrid`} width="8" height="8" patternUnits="userSpaceOnUse">
              <rect width="8" height="8" fill="#d2f3df" />
              <rect width="4" height="8" fill="#a7e6c5" opacity="0.55" />
              <rect width="8" height="4" fill="#a7e6c5" opacity="0.55" />
            </pattern>
          </defs>
          <path
            d="M7 22L10 26L7 30L10 34L7 38L10 42H54L57 38L54 34L57 30L54 26L57 22H7Z"
            fill={`url(#${uid}-mintgrid)`}
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'plan_important':
      return (
        <g>
          {/* Pastel memo ribbon tag */}
          <path
            d="M10 20C10 17.5 12 15.5 14.5 15.5H49.5C52 15.5 54 17.5 54 20V44C54 46.5 52 48.5 49.5 48.5H14.5C12 48.5 10 46.5 10 44V20Z"
            fill="#ffd6e0"
            stroke={INK}
            strokeWidth="2.3"
          />
          <rect x="14" y="19.5" width="36" height="25" rx="4" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          {/* Red pin dot */}
          <circle cx="32" cy="14" r="4.5" fill="#f27d9c" stroke={INK} strokeWidth="1.9" />
          <text
            x="32"
            y="31"
            textAnchor="middle"
            fontSize="8.2"
            fontWeight="800"
            fill="#d94f70"
            fontFamily="system-ui, sans-serif"
          >
            MUST
          </text>
          <text
            x="32"
            y="40.5"
            textAnchor="middle"
            fontSize="8.8"
            fontWeight="800"
            fill="#6b4f4b"
            fontFamily="system-ui, sans-serif"
          >
            DO! ★
          </text>
        </g>
      );

    case 'plan_good_day':
      return (
        <g>
          {/* Cloud-like speech pill */}
          <rect x="8" y="16" width="48" height="32" rx="16" fill="#fef3c7" stroke={INK} strokeWidth="2.3" />
          <text
            x="32"
            y="30"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="800"
            fill="#b86b24"
            fontFamily="system-ui, sans-serif"
          >
            GOOD
          </text>
          <text
            x="32"
            y="41.5"
            textAnchor="middle"
            fontSize="10"
            fontWeight="800"
            fill="#d9628a"
            fontFamily="system-ui, sans-serif"
          >
            DAY ✨
          </text>
        </g>
      );

    case 'plan_rainbow':
      return (
        <g>
          {/* Pastel rainbow arcs */}
          <path d="M12 44A20 20 0 0 1 52 44" fill="none" stroke="#f9a8c9" strokeWidth="6.5" strokeLinecap="round" />
          <path d="M17.5 44A14.5 14.5 0 0 1 46.5 44" fill="none" stroke="#fde68a" strokeWidth="6" strokeLinecap="round" />
          <path d="M23 44A9 9 0 0 1 41 44" fill="none" stroke="#bae6fd" strokeWidth="5.5" strokeLinecap="round" />
          <path d="M12 44A20 20 0 0 1 52 44" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          {/* Left fluffy cloud */}
          <path
            d="M11 49C7.5 49 6 46 7.5 43.5C8.5 41.5 11 41 12.5 41.5C14 39.5 17.5 39.5 19 42C21 42 22.5 44 22 46.5C21.5 48.2 20 49 18 49H11Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2"
          />
          {/* Right fluffy cloud */}
          <path
            d="M45 49C41.5 49 40 46 41.5 43.5C42.5 41.5 45 41 46.5 41.5C48 39.5 51.5 39.5 53 42C55 42 56.5 44 56 46.5C55.5 48.2 54 49 52 49H45Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2"
          />
        </g>
      );

    case 'plan_sun':
      return (
        <g>
          {/* Sun rays */}
          <path
            d="M32 7V13M32 51V57M7 32H13M51 32H57M14.3 14.3L18.5 18.5M45.5 45.5L49.7 49.7M49.7 14.3L45.5 18.5M18.5 45.5L14.3 49.7"
            stroke="#f59e0b"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Sun face */}
          <circle cx="32" cy="32" r="15.5" fill="#fde68a" stroke={INK} strokeWidth="2.4" />
          <circle cx="26.5" cy="30.5" r="2.1" fill={INK_DARK} />
          <circle cx="37.5" cy="30.5" r="2.1" fill={INK_DARK} />
          <ellipse cx="22.5" cy="34" rx="3" ry="1.8" fill={BLUSH} opacity="0.8" />
          <ellipse cx="41.5" cy="34" rx="3" ry="1.8" fill={BLUSH} opacity="0.8" />
          <path d="M29 34.5Q32 38 35 34.5" fill="none" stroke={INK_DARK} strokeWidth="2" strokeLinecap="round" />
        </g>
      );

    // =========================================================================
    // Festivals Pack (5)
    // =========================================================================
    case 'fest_cake_bday':
      return (
        <g>
          {/* Candle & flame */}
          <rect x="29.5" y="16" width="5" height="11" rx="1.5" fill="#bae6fd" stroke={INK} strokeWidth="1.8" />
          <path d="M32 8C34.5 11 35 13.5 32 15.5C29 13.5 29.5 11 32 8Z" fill="#fbbf24" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          {/* Cake base */}
          <rect x="13" y="28" width="38" height="24" rx="6" fill="#fff5e6" stroke={INK} strokeWidth="2.3" />
          {/* Pink frosting drips */}
          <path
            d="M13 31C13 28 15 26 18 26H46C49 26 51 28 51 31V35C48 37 46 34 43 36C40 38 38 34 35 36.5C32 39 29 34.5 26 36.5C23 38.5 20 34.5 17 36.5C15 37.5 13 36 13 35V31Z"
            fill="#f9a8c9"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Ribbon layer */}
          <line x1="13" y1="44" x2="51" y2="44" stroke="#f9c6d9" strokeWidth="3.5" />
          {/* Plate */}
          <line x1="9" y1="53.5" x2="55" y2="53.5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      );

    case 'fest_firework':
      return (
        <g>
          {/* Firework burst lines */}
          <path d="M32 32L32 11M32 32L32 53M32 32L11 32M32 32L53 32" stroke="#f284a8" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M32 32L17 17M32 32L47 47M32 32L47 17M32 32L17 47" stroke="#fbbf24" strokeWidth="2.8" strokeLinecap="round" />
          {/* Glowing tip dots */}
          <circle cx="32" cy="10" r="3" fill="#f9a8c9" stroke={INK} strokeWidth="1.5" />
          <circle cx="54" cy="32" r="3" fill="#bae6fd" stroke={INK} strokeWidth="1.5" />
          <circle cx="32" cy="54" r="3" fill="#a7e6c5" stroke={INK} strokeWidth="1.5" />
          <circle cx="10" cy="32" r="3" fill="#fde68a" stroke={INK} strokeWidth="1.5" />
          <circle cx="16" cy="16" r="2.6" fill="#d8b4fe" stroke={INK} strokeWidth="1.4" />
          <circle cx="48" cy="16" r="2.6" fill="#fde68a" stroke={INK} strokeWidth="1.4" />
          <circle cx="48" cy="48" r="2.6" fill="#f9a8c9" stroke={INK} strokeWidth="1.4" />
          <circle cx="16" cy="48" r="2.6" fill="#bae6fd" stroke={INK} strokeWidth="1.4" />
          {/* Center sparkle */}
          <circle cx="32" cy="32" r="6" fill="#fff3c4" stroke={INK} strokeWidth="2" />
        </g>
      );

    case 'fest_valentine':
      return (
        <g>
          {/* Pastel love envelope */}
          <rect x="9" y="18" width="46" height="31" rx="6" fill="#fff7fa" stroke={INK} strokeWidth="2.4" />
          <path d="M11 20L32 36L53 20" fill="#fce4ee" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M11 47L25 34M53 47L39 34" stroke={INK} strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
          {/* Wax heart seal */}
          <path
            d="M32 41C32 41 24 36.2 24 31.8C24 29.4 25.8 28 28 28C29.6 28 31 28.9 32 30.2C33 28.9 34.4 28 36 28C38.2 28 40 29.4 40 31.8C40 36.2 32 41 32 41Z"
            fill="#f27d9c"
            stroke={INK}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Floating mini heart */}
          <circle cx="49" cy="12" r="2.4" fill="#f9a8c9" stroke={INK} strokeWidth="1.3" />
        </g>
      );

    case 'fest_sakura':
      return (
        <g>
          {/* 5 notched sakura petals */}
          {[0, 72, 144, 216, 288].map((deg) => (
            <path
              key={deg}
              d="M32 32C25 24 24 14 29 11L32 15L35 11C40 14 39 24 32 32Z"
              transform={`rotate(${deg} 32 32)`}
              fill="#fbcfe8"
              stroke={INK}
              strokeWidth="2.1"
              strokeLinejoin="round"
            />
          ))}
          {/* Center stamen */}
          <circle cx="32" cy="32" r="5.5" fill="#fde68a" stroke={INK} strokeWidth="1.9" />
          <circle cx="32" cy="32" r="2.2" fill="#f284a8" />
        </g>
      );

    case 'fest_pumpkin':
      return (
        <g>
          {/* Stem */}
          <path d="M30 19C30 13 35 11 38 14" fill="none" stroke="#6b8e5e" strokeWidth="4" strokeLinecap="round" />
          <path d="M30 19C30 13 35 11 38 14" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
          {/* Side lobes */}
          <ellipse cx="21" cy="37" rx="11" ry="15" fill="#f8a76b" stroke={INK} strokeWidth="2.3" />
          <ellipse cx="43" cy="37" rx="11" ry="15" fill="#f8a76b" stroke={INK} strokeWidth="2.3" />
          {/* Center lobe */}
          <ellipse cx="32" cy="37" rx="12" ry="16" fill="#fcb87e" stroke={INK} strokeWidth="2.3" />
          {/* Cute kawaii jack-o-lantern face */}
          <circle cx="25.5" cy="35" r="2.4" fill={INK_DARK} />
          <circle cx="24.8" cy="34.2" r="0.8" fill="#ffffff" />
          <circle cx="38.5" cy="35" r="2.4" fill={INK_DARK} />
          <circle cx="37.8" cy="34.2" r="0.8" fill="#ffffff" />
          <ellipse cx="21" cy="39" rx="3" ry="1.8" fill={BLUSH} opacity="0.72" />
          <ellipse cx="43" cy="39" rx="3" ry="1.8" fill={BLUSH} opacity="0.72" />
          <path d="M27.5 41Q32 45.5 36.5 41" fill="none" stroke={INK_DARK} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
  }
}
