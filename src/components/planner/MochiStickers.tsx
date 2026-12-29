'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, Eraser, X } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import { MOCHI_STICKER_IDS } from '../../types/planner';
import {
  EXTRA_STICKER_KEY_SET,
  ExtraStickerKey,
  renderExtraStickerArtwork,
} from './ExtraStickerArtwork';

export const MOCHI_STICKER_LIST = MOCHI_STICKER_IDS;

export type MochiStickerKey = (typeof MOCHI_STICKER_LIST)[number];
export type MochiStickerGroup =
  | 'animals'
  | 'cafe'
  | 'money'
  | 'mood'
  | 'festival'
  | 'christmas'
  | 'mochi'
  | 'deco'
  | 'life';

export interface MochiStickerMeta {
  id: MochiStickerKey;
  label: string;
  labelEn: string;
  group: MochiStickerGroup;
}

export const MOCHI_STICKER_META: Record<MochiStickerKey, MochiStickerMeta> = {
  mochi_bear: { id: 'mochi_bear', label: 'หมีน้อยนุ่มนิ่ม', labelEn: 'Fluffy Bear', group: 'mochi' },
  mochi_happy: { id: 'mochi_happy', label: 'แก้มชมพูยิ้มหวาน', labelEn: 'Happy Blush', group: 'mochi' },
  mochi_sleepy: { id: 'mochi_sleepy', label: 'ง่วงนอนสุดๆ', labelEn: 'Sleepy Head', group: 'mochi' },
  mochi_coffee: { id: 'mochi_coffee', label: 'กาแฟเย็น', labelEn: 'Iced Coffee', group: 'mochi' },
  mochi_tea: { id: 'mochi_tea', label: 'ชานมไข่มุก', labelEn: 'Boba Milk Tea', group: 'mochi' },
  xmas_tree: { id: 'xmas_tree', label: 'ต้นคริสต์มาส', labelEn: 'Christmas Tree', group: 'christmas' },
  xmas_santa: { id: 'xmas_santa', label: 'หมีน้อยซานต้า', labelEn: 'Santa Bear', group: 'christmas' },
  xmas_snowman: { id: 'xmas_snowman', label: 'ตุ๊กตาหิมะ', labelEn: 'Snowman', group: 'christmas' },
  xmas_reindeer: { id: 'xmas_reindeer', label: 'กวางเรนเดียร์', labelEn: 'Reindeer', group: 'christmas' },
  xmas_stocking: { id: 'xmas_stocking', label: 'ถุงเท้าคริสต์มาส', labelEn: 'Stocking', group: 'christmas' },
  xmas_gingerbread: { id: 'xmas_gingerbread', label: 'ขนมปังขิง', labelEn: 'Gingerbread', group: 'christmas' },
  xmas_wreath: { id: 'xmas_wreath', label: 'พวงมาลัยคริสต์มาส', labelEn: 'Holiday Wreath', group: 'christmas' },
  xmas_snowflake: { id: 'xmas_snowflake', label: 'เกล็ดหิมะ', labelEn: 'Snowflake', group: 'christmas' },
  xmas_candy_cane: { id: 'xmas_candy_cane', label: 'แคนดี้เคน', labelEn: 'Candy Cane', group: 'christmas' },
  xmas_ornament: { id: 'xmas_ornament', label: 'ลูกบอลคริสต์มาส', labelEn: 'Ornament', group: 'christmas' },
  pink_heart: { id: 'pink_heart', label: 'หัวใจชมพู', labelEn: 'Pink Heart', group: 'deco' },
  gingham_heart: { id: 'gingham_heart', label: 'หัวใจลายสก็อต', labelEn: 'Gingham Heart', group: 'deco' },
  sparkle: { id: 'sparkle', label: 'วิ้งค์ประกาย', labelEn: 'Sparkle', group: 'deco' },
  ribbon_bow: { id: 'ribbon_bow', label: 'โบว์ริบบิ้น', labelEn: 'Ribbon Bow', group: 'deco' },
  cherry: { id: 'cherry', label: 'เชอร์รี', labelEn: 'Cherry', group: 'deco' },
  cake: { id: 'cake', label: 'เค้กสตรอว์เบอร์รี', labelEn: 'Strawberry Cake', group: 'deco' },
  tree: { id: 'tree', label: 'ต้นไม้น้อย', labelEn: 'Little Tree', group: 'deco' },
  flower: { id: 'flower', label: 'ดอกไม้', labelEn: 'Flower', group: 'deco' },
  cloud: { id: 'cloud', label: 'ก้อนเมฆ', labelEn: 'Fluffy Cloud', group: 'deco' },
  moon: { id: 'moon', label: 'พระจันทร์', labelEn: 'Crescent Moon', group: 'deco' },
  paw: { id: 'paw', label: 'อุ้งเท้า', labelEn: 'Cute Paw', group: 'deco' },
  sweater: { id: 'sweater', label: 'เสื้อไหมพรม', labelEn: 'Knit Sweater', group: 'life' },
  headphones: { id: 'headphones', label: 'หูฟังพาสเทล', labelEn: 'Headphones', group: 'life' },
  tote_bag: { id: 'tote_bag', label: 'กระเป๋าผ้า', labelEn: 'Tote Bag', group: 'life' },
  piggy_bank: { id: 'piggy_bank', label: 'กระปุกหมูออมสิน', labelEn: 'Piggy Bank', group: 'life' },
  coin_star: { id: 'coin_star', label: 'เหรียญดาว', labelEn: 'Star Coin', group: 'life' },
  book: { id: 'book', label: 'สมุดอ่านหนังสือ', labelEn: 'Notebook', group: 'life' },
  dumbbell: { id: 'dumbbell', label: 'ดัมเบล', labelEn: 'Dumbbell', group: 'life' },
  gift: { id: 'gift', label: 'กล่องของขวัญ', labelEn: 'Gift Box', group: 'life' },
  // Cute Pets Pack
  pet_cat: { id: 'pet_cat', label: 'แมวสามสี', labelEn: 'Calico Cat', group: 'animals' },
  pet_bunny: { id: 'pet_bunny', label: 'กระต่ายหูยาว', labelEn: 'Pastel Bunny', group: 'animals' },
  pet_shiba: { id: 'pet_shiba', label: 'น้องหมาชิบะ', labelEn: 'Shiba Inu', group: 'animals' },
  pet_duck: { id: 'pet_duck', label: 'เป็ดน้อย', labelEn: 'Little Duck', group: 'animals' },
  pet_panda: { id: 'pet_panda', label: 'น้องแพนด้า', labelEn: 'Baby Panda', group: 'animals' },
  pet_frog: { id: 'pet_frog', label: 'น้องกบเขียว', labelEn: 'Happy Frog', group: 'animals' },
  // Cafe & Sweets Pack
  cafe_matcha: { id: 'cafe_matcha', label: 'มัทฉะเย็น', labelEn: 'Iced Matcha', group: 'cafe' },
  cafe_croissant: { id: 'cafe_croissant', label: 'ครัวซองต์', labelEn: 'Croissant', group: 'cafe' },
  cafe_donut: { id: 'cafe_donut', label: 'โดนัทชมพู', labelEn: 'Pink Donut', group: 'cafe' },
  cafe_pudding: { id: 'cafe_pudding', label: 'พุดดิ้งคัสตาร์ด', labelEn: 'Custard Pudding', group: 'cafe' },
  cafe_icecream: { id: 'cafe_icecream', label: 'ไอศกรีมโคน', labelEn: 'Ice Cream Cone', group: 'cafe' },
  cafe_strawberry: { id: 'cafe_strawberry', label: 'สตรอว์เบอร์รี', labelEn: 'Strawberry', group: 'cafe' },
  cafe_ramen: { id: 'cafe_ramen', label: 'ราเมงร้อนๆ', labelEn: 'Warm Ramen', group: 'cafe' },
  // Money & Shopping Pack
  fin_payday: { id: 'fin_payday', label: 'วันเงินเดือนออก', labelEn: 'Payday Badge', group: 'money' },
  fin_shopping_bag: { id: 'fin_shopping_bag', label: 'ถุงช้อปปิ้ง', labelEn: 'Shopping Bag', group: 'money' },
  fin_parcel: { id: 'fin_parcel', label: 'กล่องพัสดุ', labelEn: 'Delivery Parcel', group: 'money' },
  fin_card: { id: 'fin_card', label: 'บัตรเครดิต', labelEn: 'Credit Card', group: 'money' },
  fin_paid_stamp: { id: 'fin_paid_stamp', label: 'ประทับตราจ่ายแล้ว', labelEn: 'Paid Stamp', group: 'money' },
  fin_money_bag: { id: 'fin_money_bag', label: 'ถุงเงินโบนัส', labelEn: 'Bonus Bag', group: 'money' },
  // Planner & Mood Pack
  plan_washi_pink: { id: 'plan_washi_pink', label: 'วาชิเทปชมพู', labelEn: 'Pink Washi', group: 'mood' },
  plan_washi_mint: { id: 'plan_washi_mint', label: 'วาชิเทปมิ้นต์', labelEn: 'Mint Washi', group: 'mood' },
  plan_important: { id: 'plan_important', label: 'ป้ายสำคัญ', labelEn: 'Important Tag', group: 'mood' },
  plan_good_day: { id: 'plan_good_day', label: 'ป้าย Good Day', labelEn: 'Good Day Tag', group: 'mood' },
  plan_rainbow: { id: 'plan_rainbow', label: 'สายรุ้งพาสเทล', labelEn: 'Pastel Rainbow', group: 'mood' },
  plan_sun: { id: 'plan_sun', label: 'พระอาทิตย์ยิ้ม', labelEn: 'Happy Sun', group: 'mood' },
  // Festivals Pack
  fest_cake_bday: { id: 'fest_cake_bday', label: 'เค้กวันเกิด', labelEn: 'Birthday Cake', group: 'festival' },
  fest_firework: { id: 'fest_firework', label: 'พลุปีใหม่', labelEn: 'New Year Firework', group: 'festival' },
  fest_valentine: { id: 'fest_valentine', label: 'จดหมายรัก', labelEn: 'Love Letter', group: 'festival' },
  fest_sakura: { id: 'fest_sakura', label: 'ดอกซากุระ', labelEn: 'Sakura Blossom', group: 'festival' },
  fest_pumpkin: { id: 'fest_pumpkin', label: 'ฟักทองฮาโลวีน', labelEn: 'Cute Pumpkin', group: 'festival' },
};

const INK = '#6b4f4b';
const INK_DARK = '#543c39';
const BLUSH = '#f9a8c9';

export interface MochiStickerProps {
  id: MochiStickerKey;
  size?: number;
  className?: string;
  title?: string;
  decorative?: boolean;
}

function renderStickerArtwork(id: MochiStickerKey, uid: string): React.ReactNode {
  if (EXTRA_STICKER_KEY_SET.has(id)) {
    return renderExtraStickerArtwork(id as ExtraStickerKey, uid);
  }

  switch (id) {
    case 'mochi_bear':
      return (
        <g>
          {/* Round chubby ears */}
          <circle cx="19" cy="18" r="8.5" fill="#fffdf9" stroke={INK} strokeWidth="2.4" />
          <circle cx="19" cy="18" r="4.2" fill="#f9c6d9" />
          <circle cx="45" cy="18" r="8.5" fill="#fffdf9" stroke={INK} strokeWidth="2.4" />
          <circle cx="45" cy="18" r="4.2" fill="#f9c6d9" />
          {/* Squishy mochi bear body/head */}
          <path
            d="M11 36 C11 21 20 15 32 15 C44 15 53 21 53 36 C53 49 44.5 55 32 55 C19.5 55 11 49 11 36 Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Soft cream underside shadow */}
          <path
            d="M16 45 C20 51.5 44 51.5 48 45 C45 52 19 52 16 45 Z"
            fill="#f5e9df"
          />
          {/* Glossy forehead highlight */}
          <ellipse cx="24" cy="23" rx="4.5" ry="2.2" transform="rotate(-18 24 23)" fill="#ffffff" opacity="0.9" />
          {/* Rosy cheeks */}
          <ellipse cx="19.5" cy="37.5" rx="4.6" ry="3" fill={BLUSH} opacity="0.72" />
          <ellipse cx="44.5" cy="37.5" rx="4.6" ry="3" fill={BLUSH} opacity="0.72" />
          {/* Cute button eyes */}
          <circle cx="24" cy="33" r="2.7" fill={INK_DARK} />
          <circle cx="23.1" cy="32" r="0.95" fill="#ffffff" />
          <circle cx="40" cy="33" r="2.7" fill={INK_DARK} />
          <circle cx="39.1" cy="32" r="0.95" fill="#ffffff" />
          {/* Muzzle oval + nose + :3 smile */}
          <ellipse cx="32" cy="38.5" rx="6.2" ry="4.6" fill="#fef5ec" />
          <ellipse cx="32" cy="36.2" rx="2.3" ry="1.6" fill={INK_DARK} />
          <path
            d="M28.6 39.2 Q30.3 41.3 32 39.4 Q33.7 41.3 35.4 39.2"
            fill="none"
            stroke={INK_DARK}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Tiny cute paws tucked on tummy */}
          <ellipse cx="21" cy="49.5" rx="4.2" ry="2.8" fill="#fffdf9" stroke={INK} strokeWidth="2" />
          <ellipse cx="43" cy="49.5" rx="4.2" ry="2.8" fill="#fffdf9" stroke={INK} strokeWidth="2" />
        </g>
      );

    case 'mochi_happy':
      return (
        <g>
          {/* Floating golden sparkles */}
          <path d="M12 15 L13.5 11.5 L15 15 L18.5 16.5 L15 18 L13.5 21.5 L12 18 L8.5 16.5 Z" fill="#fcd34d" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
          <path d="M50 13 L51.1 10.5 L52.2 13 L54.7 14.1 L52.2 15.2 L51.1 17.7 L50 15.2 L47.5 14.1 Z" fill="#f9b8d4" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          {/* Little raised happy paws */}
          <ellipse cx="14" cy="34" rx="5" ry="4" transform="rotate(-28 14 34)" fill="#fff5f8" stroke={INK} strokeWidth="2.3" />
          <ellipse cx="50" cy="34" rx="5" ry="4" transform="rotate(28 50 34)" fill="#fff5f8" stroke={INK} strokeWidth="2.3" />
          {/* Bouncy strawberry-cream mochi body */}
          <path
            d="M12 40 C12 24 20 18 32 18 C44 18 52 24 52 40 C52 50.5 44 55 32 55 C20 55 12 50.5 12 40 Z"
            fill="#fff5f8"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M17 47 C22 52.5 42 52.5 47 47 C43 53 21 53 17 47 Z" fill="#fbdbe7" />
          {/* Glossy shine */}
          <ellipse cx="24" cy="25" rx="4.2" ry="2" transform="rotate(-16 24 25)" fill="#ffffff" />
          {/* Happy curved eyes */}
          <path d="M20.5 34.5 Q24 30 27.5 34.5" fill="none" stroke={INK_DARK} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M36.5 34.5 Q40 30 43.5 34.5" fill="none" stroke={INK_DARK} strokeWidth="2.3" strokeLinecap="round" />
          {/* Big rosy cheeks */}
          <ellipse cx="19" cy="39.5" rx="4.5" ry="2.8" fill={BLUSH} opacity="0.82" />
          <ellipse cx="45" cy="39.5" rx="4.5" ry="2.8" fill={BLUSH} opacity="0.82" />
          {/* Joyful open pink smile */}
          <path d="M27.5 38.5 Q32 45.5 36.5 38.5 Z" fill="#f284a8" stroke={INK_DARK} strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M29.8 41.2 Q32 42.6 34.2 41.2" fill="none" stroke="#ffd5e5" strokeWidth="1.3" strokeLinecap="round" />
        </g>
      );

    case 'mochi_sleepy':
      return (
        <g>
          {/* Floating Zzz */}
          <path d="M46 13 H52 L46.5 19 H52.5" fill="none" stroke="#6c8cc4" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M53.5 21.5 H57.5 L53.8 25.5 H57.8" fill="none" stroke="#8ea9da" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          {/* Sleepy squished lavender-cream mochi */}
          <path
            d="M10 43 C10 29 19 23 32 23 C45 23 54 29 54 43 C54 51.5 45 55.5 32 55.5 C19 55.5 10 51.5 10 43 Z"
            fill="#f7f3ff"
            stroke={INK}
            strokeWidth="2.4"
          />
          <path d="M16 49 C22 53.5 42 53.5 48 49 C43 54 21 54 16 49 Z" fill="#e5dbfa" />
          {/* Cozy pastel sky nightcap */}
          <path
            d="M17 27 C21 15 31 11 40 16 C35 19 37 24 41 25 C34 22.5 24 23.5 17 27 Z"
            fill="#bfd8f8"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="42" cy="16.5" r="3.6" fill="#fffdf9" stroke={INK} strokeWidth="2" />
          {/* Closed sleepy eyes */}
          <path d="M20.5 38 Q24 41.5 27.5 38" fill="none" stroke={INK_DARK} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M36.5 38 Q40 41.5 43.5 38" fill="none" stroke={INK_DARK} strokeWidth="2.2" strokeLinecap="round" />
          {/* Rosy cheeks */}
          <ellipse cx="18.5" cy="43" rx="4.4" ry="2.6" fill={BLUSH} opacity="0.72" />
          <ellipse cx="45.5" cy="43" rx="4.4" ry="2.6" fill={BLUSH} opacity="0.72" />
          {/* Cute peaceful tiny o-mouth + snot bubble */}
          <ellipse cx="32" cy="44" rx="2.3" ry="2.6" fill="#f7a8c9" stroke={INK_DARK} strokeWidth="1.6" />
          <circle cx="37.5" cy="43" r="3.2" fill="#e6f3ff" stroke="#7fa3d6" strokeWidth="1.5" opacity="0.9" />
          <circle cx="36.6" cy="41.9" r="1" fill="#ffffff" />
        </g>
      );

    case 'mochi_coffee':
      return (
        <g>
          {/* Pastel pink straw */}
          <path d="M36 9 L39 7 L34.5 24 L31.2 24 Z" fill="#f9a8c9" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Dome lid */}
          <path
            d="M17 24 C17 15.5 23.5 12 32 12 C40.5 12 47 15.5 47 24 Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path d="M22 18.5 C24 15.5 28 14.5 31 14.8" fill="none" stroke="#dce8f8" strokeWidth="2" strokeLinecap="round" />
          {/* Cup body (iced latte caramel + milk) */}
          <path
            d="M17.5 24.5 L21.5 55 C21.8 56.8 23.2 58 25 58 H39 C40.8 58 42.2 56.8 42.5 55 L46.5 24.5 Z"
            fill="#d9ad8b"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Creamy milk top swirl */}
          <path d="M18.6 25.5 H45.4 L44.4 33 C39 35 25 31.5 19.6 33.5 Z" fill="#faefe2" />
          {/* Ice cubes */}
          <rect x="23" y="27" width="6" height="5.5" rx="1.5" transform="rotate(-10 26 29.7)" fill="#ffffff" opacity="0.72" />
          <rect x="34" y="27.5" width="6" height="5.5" rx="1.5" transform="rotate(12 37 30.2)" fill="#ffffff" opacity="0.72" />
          {/* Cute blush-pink cup sleeve */}
          <path
            d="M19.3 34.5 H44.7 L43.3 49.5 H20.7 Z"
            fill="#fbd0e2"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Tiny mochi bear face emblem on sleeve */}
          <circle cx="32" cy="42" r="5.3" fill="#fffdf9" stroke={INK} strokeWidth="1.5" />
          <circle cx="28.2" cy="37.6" r="1.8" fill="#fffdf9" stroke={INK} strokeWidth="1.4" />
          <circle cx="35.8" cy="37.6" r="1.8" fill="#fffdf9" stroke={INK} strokeWidth="1.4" />
          <circle cx="30.2" cy="41.8" r="0.9" fill={INK_DARK} />
          <circle cx="33.8" cy="41.8" r="0.9" fill={INK_DARK} />
          <circle cx="28.8" cy="43.3" r="1.1" fill={BLUSH} />
          <circle cx="35.2" cy="43.3" r="1.1" fill={BLUSH} />
          <path d="M31 43.3 Q32 44.4 33 43.3" fill="none" stroke={INK_DARK} strokeWidth="1.1" strokeLinecap="round" />
          {/* Rim */}
          <rect x="15" y="22.2" width="34" height="4.2" rx="2.1" fill="#fffdf9" stroke={INK} strokeWidth="2.2" />
        </g>
      );

    case 'mochi_tea':
      return (
        <g>
          {/* Wide lavender boba straw */}
          <path d="M35.5 7 L41 8.2 L36.5 24 L31.2 24 Z" fill="#dfd3f8" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <line x1="34.5" y1="12" x2="39.2" y2="13.2" stroke="#b9a1ec" strokeWidth="1.8" />
          <line x1="33.2" y1="17" x2="37.9" y2="18.2" stroke="#b9a1ec" strokeWidth="1.8" />
          {/* Cup body (creamy milk tea) */}
          <path
            d="M17 24 L21 54 C21.4 56.5 23.2 58 25.5 58 H38.5 C40.8 58 42.6 56.5 43 54 L47 24 Z"
            fill="#f4dcbe"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Whipped cream top cap */}
          <path
            d="M15.5 24.5 C15.5 20.5 20 19 23.5 20 C25.5 16.5 31 15.5 34.5 18.5 C38 16.5 44 18 45 21 C47.5 21 48.5 22.5 48.5 24.5 Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Glossy tapioca boba pearls at bottom */}
          <circle cx="25.5" cy="52.5" r="2.8" fill={INK_DARK} />
          <circle cx="32" cy="53.5" r="2.9" fill={INK_DARK} />
          <circle cx="38.5" cy="52.5" r="2.8" fill={INK_DARK} />
          <circle cx="28.8" cy="48.2" r="2.5" fill={INK_DARK} />
          <circle cx="35.5" cy="48.4" r="2.5" fill={INK_DARK} />
          <circle cx="24.8" cy="51.6" r="0.8" fill="#ffffff" opacity="0.65" />
          <circle cx="31.2" cy="52.5" r="0.8" fill="#ffffff" opacity="0.65" />
          <circle cx="37.7" cy="51.6" r="0.8" fill="#ffffff" opacity="0.65" />
          {/* Sweet kawaii face */}
          <circle cx="26.5" cy="36" r="2" fill={INK_DARK} />
          <circle cx="37.5" cy="36" r="2" fill={INK_DARK} />
          <ellipse cx="23.2" cy="39" rx="3" ry="1.8" fill={BLUSH} opacity="0.78" />
          <ellipse cx="40.8" cy="39" rx="3" ry="1.8" fill={BLUSH} opacity="0.78" />
          <path d="M29.5 38.2 Q32 41 34.5 38.2" fill="none" stroke={INK_DARK} strokeWidth="1.9" strokeLinecap="round" />
        </g>
      );

    case 'pink_heart': {
      const gradId = `${uid}-pink-heart-grad`;
      return (
        <g>
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffc8df" />
              <stop offset="55%" stopColor="#f89ec4" />
              <stop offset="100%" stopColor="#ec7aa9" />
            </linearGradient>
          </defs>
          <path
            d="M32 54 C28 50.8 10 38.5 10 24.5 C10 15.8 16.8 10.5 23.8 10.5 C28.2 10.5 30.8 13.2 32 16 C33.2 13.2 35.8 10.5 40.2 10.5 C47.2 10.5 54 15.8 54 24.5 C54 38.5 36 50.8 32 54 Z"
            fill={`url(#${gradId})`}
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Glossy shine */}
          <path
            d="M17.5 23.5 C17.5 18.5 20.8 15.5 25 15.5"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3.4"
            strokeLinecap="round"
            opacity="0.88"
          />
          <circle cx="18.2" cy="29" r="1.9" fill="#ffffff" opacity="0.85" />
          {/* Tiny sparkle */}
          <path d="M47 13 L48 10.5 L49 13 L51.5 14 L49 15 L48 17.5 L47 15 L44.5 14 Z" fill="#fef3c7" stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
        </g>
      );
    }

    case 'gingham_heart': {
      const clipId = `${uid}-gingham-clip`;
      const patId = `${uid}-gingham-pat`;
      const heartPath =
        'M32 54 C27.5 50.6 10 38.2 10 24.5 C10 16 16.6 10.5 23.8 10.5 C28 10.5 30.7 13 32 16 C33.3 13 36 10.5 40.2 10.5 C47.4 10.5 54 16 54 24.5 C54 38.2 36.5 50.6 32 54 Z';
      return (
        <g>
          <defs>
            <clipPath id={clipId}>
              <path d={heartPath} />
            </clipPath>
            <pattern id={patId} width="12" height="12" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#f4f8ff" />
              <rect x="0" y="0" width="6" height="12" fill="#b7d0f2" opacity="0.6" />
              <rect x="0" y="0" width="12" height="6" fill="#9cbde9" opacity="0.55" />
              <rect x="0" y="0" width="6" height="6" fill="#739ad2" opacity="0.55" />
            </pattern>
          </defs>
          <path d={heartPath} fill={`url(#${patId})`} clipPath={`url(#${clipId})`} />
          {/* Inner soft rim for button feel */}
          <path d={heartPath} fill="none" stroke="#ffffff" strokeWidth="3.5" opacity="0.55" clipPath={`url(#${clipId})`} />
          <path d={heartPath} fill="none" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          {/* 4 button holes + cozy cross stitch */}
          <circle cx="28.5" cy="27.5" r="2.2" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          <circle cx="35.5" cy="27.5" r="2.2" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          <circle cx="28.5" cy="34.5" r="2.2" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          <circle cx="35.5" cy="34.5" r="2.2" fill="#fffdf9" stroke={INK} strokeWidth="1.6" />
          <line x1="28.5" y1="27.5" x2="35.5" y2="34.5" stroke="#fffdf9" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="35.5" y1="27.5" x2="28.5" y2="34.5" stroke="#fffdf9" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    }

    case 'sparkle':
      return (
        <g>
          {/* Main butter-yellow 4-point star */}
          <path
            d="M29 10 C30.5 22 33 24.5 45 26 C33 27.5 30.5 30 29 42 C27.5 30 25 27.5 13 26 C25 24.5 27.5 22 29 10 Z"
            fill="#fde68a"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="29" cy="26" r="3" fill="#fffbeb" />
          {/* Medium blush-pink star */}
          <path
            d="M46 34 C46.9 41.2 48.3 42.6 55.5 43.5 C48.3 44.4 46.9 45.8 46 53 C45.1 45.8 43.7 44.4 36.5 43.5 C43.7 42.6 45.1 41.2 46 34 Z"
            fill="#fbc4dc"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Small pastel lavender star */}
          <path
            d="M17 41 C17.6 45.5 18.5 46.4 23 47 C18.5 47.6 17.6 48.5 17 53 C16.4 48.5 15.5 47.6 11 47 C15.5 46.4 16.4 45.5 17 41 Z"
            fill="#dfd3f8"
            stroke={INK}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          {/* Tiny twinkle dots */}
          <circle cx="48" cy="17" r="2.2" fill="#f9b8d4" stroke={INK} strokeWidth="1.3" />
          <circle cx="14" cy="14" r="1.8" fill="#dbeeff" stroke={INK} strokeWidth="1.2" />
        </g>
      );

    case 'ribbon_bow':
      return (
        <g>
          {/* Swallowtail ribbon tails */}
          <path
            d="M28 33 L15 52 L22.5 50.5 L26 56 L32 36 Z"
            fill="#ef7e9d"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M36 33 L49 52 L41.5 50.5 L38 56 L32 36 Z"
            fill="#ef7e9d"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Left puffy loop */}
          <path
            d="M30 29 C23 16 9 15 9 27 C9 37 21 39 30 33 Z"
            fill="#f79bb6"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Right puffy loop */}
          <path
            d="M34 29 C41 16 55 15 55 27 C55 37 43 39 34 33 Z"
            fill="#f79bb6"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Soft pleat lines */}
          <path d="M16 25.5 C20 26.5 23.5 28 26.5 29.5" fill="none" stroke="#d85b80" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M48 25.5 C44 26.5 40.5 28 37.5 29.5" fill="none" stroke="#d85b80" strokeWidth="1.8" strokeLinecap="round" />
          {/* Gloss highlights on loops */}
          <path d="M14.5 21.5 C17 19.5 20.5 19.8 22.5 21.5" fill="none" stroke="#ffd8e6" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M49.5 21.5 C47 19.5 43.5 19.8 41.5 21.5" fill="none" stroke="#ffd8e6" strokeWidth="2.2" strokeLinecap="round" />
          {/* Center knot */}
          <rect x="27" y="25.5" width="10" height="10.5" rx="4.5" fill="#f07598" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="31" cy="29" rx="2.2" ry="1.2" fill="#ffd5e4" opacity="0.85" />
        </g>
      );

    case 'cherry':
      return (
        <g>
          {/* Curved green stems */}
          <path d="M23 36 C24 23 31 16 37 12" fill="none" stroke="#6d9c72" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M43 39 C43 26 40 17 37 12" fill="none" stroke="#6d9c72" strokeWidth="2.6" strokeLinecap="round" />
          {/* Cute pastel green leaf */}
          <path
            d="M36.5 13 C43 9.5 52 12.5 52.5 19.5 C45.5 22.5 38.5 19.5 36.5 13 Z"
            fill="#a3dca8"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M39 14.5 L47 17.5" fill="none" stroke="#6d9c72" strokeWidth="1.5" strokeLinecap="round" />
          {/* Left glossy cherry */}
          <circle cx="21.5" cy="43.5" r="11" fill="#ec6c84" stroke={INK} strokeWidth="2.3" />
          <path d="M15.5 40.5 C16 37.5 18.5 35.5 21 35.5" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" opacity="0.88" />
          <circle cx="16.5" cy="45" r="1.4" fill="#ffffff" opacity="0.82" />
          {/* Right glossy cherry */}
          <circle cx="42.5" cy="46" r="11" fill="#f07a91" stroke={INK} strokeWidth="2.3" />
          <path d="M36.5 43 C37 40 39.5 38 42 38" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" opacity="0.88" />
          <circle cx="37.5" cy="47.5" r="1.4" fill="#ffffff" opacity="0.82" />
        </g>
      );

    case 'cake':
      return (
        <g>
          {/* Sponge base cake slice */}
          <path
            d="M12 31 L48 25 C51.5 24.5 53 27 53 30 V50 C53 52 51.5 53.5 49 53.5 H15 C12.8 53.5 11.5 52 11.5 50 V33.5 C11.5 32 12 31 12 31 Z"
            fill="#fef2c4"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Strawberry cream center band */}
          <rect x="12.6" y="40.5" width="39.2" height="5.5" fill="#f9bfd8" />
          <line x1="12.5" y1="40.5" x2="52" y2="40.5" stroke={INK} strokeWidth="1.6" />
          <line x1="12.5" y1="46" x2="52" y2="46" stroke={INK} strokeWidth="1.6" />
          {/* Thick whipped cream top drip */}
          <path
            d="M11 32 C11 28 16 25 22 24.5 L47 22.5 C51 22.2 53.5 24.5 53.5 28.5 C53.5 32 50 33.5 47.5 32 C45.5 35 41 35 39 32.5 C36.5 35.5 31.5 35.5 29 33 C26.5 36 21.5 36 19.5 33.5 C16.5 36 11 35.5 11 32 Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Plump red strawberry on top */}
          <path
            d="M32 10 C37.5 10 40.5 14 39.2 19.5 C38 24 34.8 25.5 32 25.5 C29.2 25.5 26 24 24.8 19.5 C23.5 14 26.5 10 32 10 Z"
            fill="#ef6b84"
            stroke={INK}
            strokeWidth="2.1"
          />
          {/* Strawberry calyx leaves */}
          <path d="M27.5 11.5 Q32 14.5 36.5 11.5 L34 9 L32 11 L30 9 Z" fill="#8fd39a" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
          {/* Strawberry seeds + shine */}
          <circle cx="29.5" cy="17.5" r="0.9" fill="#fef3c7" />
          <circle cx="34.5" cy="17" r="0.9" fill="#fef3c7" />
          <circle cx="32" cy="21" r="0.9" fill="#fef3c7" />
          <path d="M27.8 15.5 C27.8 13.8 29 12.8 30.2 12.8" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
        </g>
      );

    case 'tree':
      return (
        <g>
          {/* Soft grass mound */}
          <ellipse cx="32" cy="54.5" rx="18" ry="4" fill="#d1f2dc" stroke={INK} strokeWidth="1.8" />
          {/* Warm cocoa trunk */}
          <path
            d="M27.5 38 H36.5 L38 54 H26 Z"
            fill="#b68970"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Fluffy scalloped canopy */}
          <path
            d="M17 39 C11.5 38 9.5 31.5 13.5 27 C12 20.5 18 15 24 16.5 C26.5 10.5 37.5 10.5 40 16.5 C46 15 52 20.5 50.5 27 C54.5 31.5 52.5 38 47 39 C44 42.5 37 42.5 32 41 C27 42.5 20 42.5 17 39 Z"
            fill="#a7e2b6"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Soft lighter mint puff highlight */}
          <path d="M20 24 C22 18.5 29 16.5 34 18.5" fill="none" stroke="#dcf9e4" strokeWidth="3" strokeLinecap="round" />
          {/* Tiny pink blossoms */}
          <circle cx="23" cy="29" r="2.6" fill="#fbc4dc" stroke={INK} strokeWidth="1.2" />
          <circle cx="40" cy="25" r="2.6" fill="#fbc4dc" stroke={INK} strokeWidth="1.2" />
          <circle cx="34" cy="34" r="2.2" fill="#fef3c7" stroke={INK} strokeWidth="1.2" />
        </g>
      );

    case 'flower':
      return (
        <g>
          {/* 6 pastel pink petals */}
          <circle cx="32" cy="16" r="9.5" fill="#fbc6de" stroke={INK} strokeWidth="2.2" />
          <circle cx="45.8" cy="24" r="9.5" fill="#fbc6de" stroke={INK} strokeWidth="2.2" />
          <circle cx="45.8" cy="40" r="9.5" fill="#fbc6de" stroke={INK} strokeWidth="2.2" />
          <circle cx="32" cy="48" r="9.5" fill="#fbc6de" stroke={INK} strokeWidth="2.2" />
          <circle cx="18.2" cy="40" r="9.5" fill="#fbc6de" stroke={INK} strokeWidth="2.2" />
          <circle cx="18.2" cy="24" r="9.5" fill="#fbc6de" stroke={INK} strokeWidth="2.2" />
          {/* Soft inner petal fill so joins stay clean */}
          <circle cx="32" cy="32" r="14.5" fill="#fbc6de" />
          {/* Sunny butter-yellow center */}
          <circle cx="32" cy="32" r="11.5" fill="#fde48a" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="28" cy="26" rx="3" ry="1.5" transform="rotate(-20 28 26)" fill="#fffbeb" opacity="0.9" />
          {/* Sweet kawaii face */}
          <circle cx="28" cy="31.5" r="1.8" fill={INK_DARK} />
          <circle cx="36" cy="31.5" r="1.8" fill={INK_DARK} />
          <ellipse cx="25.2" cy="34.2" rx="2.3" ry="1.4" fill={BLUSH} opacity="0.8" />
          <ellipse cx="38.8" cy="34.2" rx="2.3" ry="1.4" fill={BLUSH} opacity="0.8" />
          <path d="M29.8 34.2 Q32 36.5 34.2 34.2" fill="none" stroke={INK_DARK} strokeWidth="1.7" strokeLinecap="round" />
        </g>
      );

    case 'sweater':
      return (
        <g>
          {/* Cozy cocoa-brown knit sweater silhouette */}
          <path
            d="M22 14 C25 18.5 39 18.5 42 14 L53 20 L57 42 L48 44 L45.5 29 L45.5 52 H18.5 V29 L16 44 L7 42 L11 20 Z"
            fill="#caa089"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Cream knit collar, cuffs & hem */}
          <path d="M21.5 14 C25 20.5 39 20.5 42.5 14 C39 11.5 25 11.5 21.5 14 Z" fill="#f7eadb" stroke={INK} strokeWidth="2" />
          <rect x="18.5" y="47.5" width="27" height="4.8" rx="1.5" fill="#f7eadb" stroke={INK} strokeWidth="2" />
          <path d="M7.5 38.5 L16.2 40.3 L15.5 44.2 L6.8 42.2 Z" fill="#f7eadb" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M56.5 38.5 L47.8 40.3 L48.5 44.2 L57.2 42.2 Z" fill="#f7eadb" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          {/* Cute knit heart + cable stitch details */}
          <path
            d="M32 37.5 C30 35.8 25.5 32.8 25.5 29.2 C25.5 27 27.3 25.6 29.2 25.6 C30.5 25.6 31.4 26.4 32 27.4 C32.6 26.4 33.5 25.6 34.8 25.6 C36.7 25.6 38.5 27 38.5 29.2 C38.5 32.8 34 35.8 32 37.5 Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Subtle vertical knit ribbing */}
          <line x1="23" y1="26" x2="23" y2="43" stroke="#b38871" strokeWidth="1.5" strokeDasharray="2.5 2.5" strokeLinecap="round" />
          <line x1="41" y1="26" x2="41" y2="43" stroke="#b38871" strokeWidth="1.5" strokeDasharray="2.5 2.5" strokeLinecap="round" />
        </g>
      );

    case 'headphones':
      return (
        <g>
          {/* Floating cute music note */}
          <path d="M47 12 V20 M47 12 L53 10.5 V18" fill="none" stroke="#6c8cc4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="45" cy="20.5" r="2.2" fill="#6c8cc4" />
          <circle cx="51" cy="18.5" r="2.2" fill="#6c8cc4" />
          {/* Cushioned lavender headband */}
          <path
            d="M14 37 V31 C14 19.5 22 12 32 12 C42 12 50 19.5 50 31 V37"
            fill="none"
            stroke="#d7c4f7"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            d="M14 37 V31 C14 19.5 22 12 32 12 C42 12 50 19.5 50 31 V37"
            fill="none"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinecap="round"
          />
          {/* Left earcup + pink cushion */}
          <rect x="9" y="33" width="9.5" height="19" rx="4.7" fill="#fffdf9" stroke={INK} strokeWidth="2.3" />
          <rect x="16.5" y="34.5" width="5.5" height="16" rx="2.7" fill="#fbc2d9" stroke={INK} strokeWidth="2.1" />
          <line x1="12.5" y1="38" x2="12.5" y2="45" stroke="#dfd3f8" strokeWidth="2.2" strokeLinecap="round" />
          {/* Right earcup + pink cushion */}
          <rect x="45.5" y="33" width="9.5" height="19" rx="4.7" fill="#fffdf9" stroke={INK} strokeWidth="2.3" />
          <rect x="42" y="34.5" width="5.5" height="16" rx="2.7" fill="#fbc2d9" stroke={INK} strokeWidth="2.1" />
          <line x1="51.5" y1="38" x2="51.5" y2="45" stroke="#dfd3f8" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );

    case 'tote_bag':
      return (
        <g>
          {/* Back cotton strap */}
          <path d="M25 25 V14 C25 10.5 39 10.5 39 14 V25" fill="none" stroke="#e8d4bc" strokeWidth="3.2" strokeLinecap="round" />
          {/* Front cotton strap */}
          <path d="M22 25 V15 C22 9.5 42 9.5 42 15 V25" fill="none" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
          {/* Cream canvas bag body */}
          <path
            d="M14 24 H50 L48 53 C47.8 55 46.2 56.5 44 56.5 H20 C17.8 56.5 16.2 55 16 53 Z"
            fill="#fdf5e6"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Subtle top stitch line */}
          <line x1="16.5" y1="29" x2="47.5" y2="29" stroke="#d8be9e" strokeWidth="1.6" strokeDasharray="3 2.5" strokeLinecap="round" />
          {/* Sweet red heart emblem */}
          <path
            d="M32 47.5 C29.5 45.4 23.5 41.2 23.5 36.8 C23.5 34 25.8 32 28.4 32 C30.1 32 31.3 33.1 32 34.4 C32.7 33.1 33.9 32 35.6 32 C38.2 32 40.5 34 40.5 36.8 C40.5 41.2 34.5 45.4 32 47.5 Z"
            fill="#ee6d86"
            stroke={INK}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M26.5 36.2 C26.7 34.8 27.6 34.1 28.8 34.1" fill="none" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
        </g>
      );

    case 'piggy_bank':
      return (
        <g>
          {/* Dropping shiny gold coin */}
          <circle cx="33" cy="13.5" r="5.5" fill="#fde07a" stroke={INK} strokeWidth="2" />
          <circle cx="33" cy="13.5" r="2.6" fill="#f7c442" />
          {/* Curly tail */}
          <path d="M51 35 C56 33 56.5 28.5 53 28.5 C50.5 28.5 51 32 54.5 31.5" fill="none" stroke={INK} strokeWidth="2.1" strokeLinecap="round" />
          {/* Stubby legs */}
          <rect x="20" y="47" width="6.5" height="8" rx="3" fill="#f8bfd5" stroke={INK} strokeWidth="2.2" />
          <rect x="38" y="47" width="6.5" height="8" rx="3" fill="#f8bfd5" stroke={INK} strokeWidth="2.2" />
          {/* Piggy ears */}
          <path d="M21 25 L18 17.5 L26 21 Z" fill="#fbd0e2" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M35 22 L39 17 L41 23 Z" fill="#fbd0e2" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          {/* Chubby round piggy body */}
          <ellipse cx="33.5" cy="36.5" rx="18.5" ry="14.5" fill="#fbd0e2" stroke={INK} strokeWidth="2.3" />
          {/* Coin slot on back */}
          <line x1="29" y1="25" x2="37.5" y2="25" stroke={INK_DARK} strokeWidth="2.5" strokeLinecap="round" />
          {/* Snout */}
          <ellipse cx="14.5" cy="37" rx="5.5" ry="6.2" fill="#f7b2ce" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="13.2" cy="36.5" rx="1.1" ry="1.7" fill={INK_DARK} />
          <ellipse cx="16.2" cy="36.5" rx="1.1" ry="1.7" fill={INK_DARK} />
          {/* Happy eye + rosy cheek */}
          <path d="M22 33 Q24.5 30.2 27 33" fill="none" stroke={INK_DARK} strokeWidth="2.1" strokeLinecap="round" />
          <ellipse cx="26.5" cy="38" rx="3.4" ry="2.1" fill="#f48fb6" opacity="0.6" />
          {/* Glossy highlight */}
          <path d="M39 28.5 C42.5 29.5 45 31.8 46 34" fill="none" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" opacity="0.8" />
        </g>
      );

    case 'coin_star':
      return (
        <g>
          {/* Outer golden coin */}
          <circle cx="32" cy="32" r="21" fill="#fde282" stroke={INK} strokeWidth="2.4" />
          {/* Inner bevel ring */}
          <circle cx="32" cy="32" r="16" fill="#fad259" stroke="#e4a92c" strokeWidth="1.8" />
          {/* Glossy top arc */}
          <path d="M18.5 24 C21 17.5 27.5 14.5 34.5 15.2" fill="none" stroke="#fffbeb" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
          {/* Plump embossed 5-point star */}
          <path
            d="M32 20.5 L35.2 27.2 L42.5 28.2 L37.2 33.3 L38.5 40.6 L32 37.1 L25.5 40.6 L26.8 33.3 L21.5 28.2 L28.8 27.2 Z"
            fill="#fff7cf"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Twinkles */}
          <path d="M52 13 L53 10.5 L54 13 L56.5 14 L54 15 L53 17.5 L52 15 L49.5 14 Z" fill="#fef3c7" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="12" cy="49" r="2.2" fill="#fbc4dc" stroke={INK} strokeWidth="1.2" />
        </g>
      );

    case 'book':
      return (
        <g>
          {/* Blush bookmark ribbon peeking out bottom */}
          <path d="M37 49 V58 L40.5 55 L44 58 V49 Z" fill="#f497b8" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          {/* Cream page edge block */}
          <rect x="17" y="13" width="33" height="40" rx="4.5" fill="#fffdf9" stroke={INK} strokeWidth="2.2" />
          {/* Dusty cornflower-blue hardcover */}
          <path
            d="M14 14.5 C14 11.8 16.2 10 19 10 H45 C47.2 10 49 11.8 49 14 V46 C49 48.2 47.2 50 45 50 H19 C16.2 50 14 48.2 14 45.5 Z"
            fill="#b8d1f5"
            stroke={INK}
            strokeWidth="2.3"
          />
          {/* Book spine band */}
          <path d="M14 14.5 C14 11.8 16.2 10 19 10 H22 V50 H19 C16.2 50 14 48.2 14 45.5 Z" fill="#89aee2" stroke={INK} strokeWidth="2.2" />
          {/* Cream title plate + cute heart */}
          <rect x="26.5" y="18.5" width="17" height="13.5" rx="3.2" fill="#fffdf9" stroke={INK} strokeWidth="1.8" />
          <path
            d="M35 28.5 C33.8 27.5 31 25.6 31 23.5 C31 22.2 32 21.3 33.2 21.3 C34 21.3 34.6 21.8 35 22.5 C35.4 21.8 36 21.3 36.8 21.3 C38 21.3 39 22.2 39 23.5 C39 25.6 36.2 27.5 35 28.5 Z"
            fill="#f798bc"
          />
          {/* Page lines along bottom edge */}
          <line x1="22" y1="52.5" x2="46" y2="52.5" stroke="#e4d6ce" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      );

    case 'dumbbell':
      return (
        <g>
          {/* Energetic sparkles */}
          <path d="M32 11 L33 8.5 L34 11 L36.5 12 L34 13 L33 15.5 L32 13 L29.5 12 Z" fill="#fde68a" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
          <circle cx="51" cy="18" r="2" fill="#fbc4dc" stroke={INK} strokeWidth="1.2" />
          {/* Tilted cute pastel dumbbell */}
          <g transform="rotate(-24 32 34)">
            {/* Center handle bar */}
            <rect x="19" y="30.5" width="26" height="7" rx="3.5" fill="#fffdf9" stroke={INK} strokeWidth="2.2" />
            {/* Left weight plates */}
            <rect x="14" y="22.5" width="7.5" height="23" rx="3.7" fill="#dfd3f8" stroke={INK} strokeWidth="2.2" />
            <rect x="7.5" y="25.5" width="6.5" height="17" rx="3.2" fill="#fbc2d9" stroke={INK} strokeWidth="2.2" />
            {/* Right weight plates */}
            <rect x="42.5" y="22.5" width="7.5" height="23" rx="3.7" fill="#dfd3f8" stroke={INK} strokeWidth="2.2" />
            <rect x="50" y="25.5" width="6.5" height="17" rx="3.2" fill="#fbc2d9" stroke={INK} strokeWidth="2.2" />
            {/* Gloss shines */}
            <line x1="17.2" y1="26.5" x2="17.2" y2="33" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
            <line x1="45.8" y1="26.5" x2="45.8" y2="33" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
          </g>
        </g>
      );

    case 'cloud':
      return (
        <g>
          {/* Fluffy marshmallow cloud */}
          <path
            d="M17 48 C11 48 8 43 9.5 37.5 C10.5 33.8 14 31.5 17.5 31.8 C18.5 23.5 26 18 34 19.5 C39.5 20.5 43.5 24.5 44.5 29.5 C49.5 29 55 33 55 39 C55 44.5 50.5 48 45 48 Z"
            fill="#eef6ff"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Soft baby-blue underside shading */}
          <path d="M16 44 C24 46.5 40 46.5 48 44 C46 47.2 18 47.2 16 44 Z" fill="#cde2fb" />
          {/* Glossy puff top */}
          <path d="M23 25 C26 22 31 21.5 34.5 23" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" />
          {/* Sweet little kawaii face */}
          <circle cx="26.5" cy="36.5" r="2" fill={INK_DARK} />
          <circle cx="38" cy="36.5" r="2" fill={INK_DARK} />
          <ellipse cx="22.8" cy="39.5" rx="3.1" ry="1.8" fill={BLUSH} opacity="0.72" />
          <ellipse cx="41.7" cy="39.5" rx="3.1" ry="1.8" fill={BLUSH} opacity="0.72" />
          <path d="M30 39 Q32.2 41.5 34.5 39" fill="none" stroke={INK_DARK} strokeWidth="1.9" strokeLinecap="round" />
        </g>
      );

    case 'moon':
      return (
        <g>
          {/* Dangling tiny lavender star */}
          <line x1="45" y1="22" x2="45" y2="30" stroke={INK} strokeWidth="1.5" strokeDasharray="2 2" />
          <path
            d="M45 29 L46.6 33 L51 33.5 L47.6 36.2 L48.6 40.5 L45 38.2 L41.4 40.5 L42.4 36.2 L39 33.5 L43.4 33 Z"
            fill="#dfd3f8"
            stroke={INK}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {/* Dreamy butter-yellow crescent moon */}
          <path
            d="M41.5 13.5 C29 10.5 15.5 18.5 13 31.5 C10.5 44.5 19.5 55.5 33 55.5 C42 55.5 49.5 50.5 52.5 43.5 C44 46.5 33.5 42.5 30 34 C26.5 25.5 31.5 16.5 41.5 13.5 Z"
            fill="#fde68a"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Soft warm glow highlight */}
          <path d="M18.5 32 C19 25 23 20 28 17.5" fill="none" stroke="#fffbeb" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
          {/* Cozy sleepy-smiling face on crescent */}
          <path d="M19.5 37.5 Q22 35.2 24.5 37.5" fill="none" stroke={INK_DARK} strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="22.5" cy="41.5" rx="3" ry="1.8" fill={BLUSH} opacity="0.78" />
          <path d="M25.5 42 Q27.5 43.8 29.5 42" fill="none" stroke={INK_DARK} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );

    case 'gift':
      return (
        <g>
          {/* Top ribbon bow */}
          <path d="M32 21 C26 11 17 12.5 19.5 19 C21 22 27.5 22 32 21 Z" fill="#89ace0" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M32 21 C38 11 47 12.5 44.5 19 C43 22 36.5 22 32 21 Z" fill="#89ace0" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          {/* Butter-cream gift box base */}
          <rect x="14" y="28" width="36" height="26" rx="4" fill="#fef0c7" stroke={INK} strokeWidth="2.3" />
          {/* Blush-pink box lid */}
          <rect x="11" y="20.5" width="42" height="9.5" rx="3.5" fill="#fbc6db" stroke={INK} strokeWidth="2.3" />
          {/* Vertical cornflower blue ribbon */}
          <rect x="28" y="20.5" width="8" height="33.5" fill="#89ace0" stroke={INK} strokeWidth="2.1" />
          {/* Center bow knot */}
          <circle cx="32" cy="20.5" r="3.2" fill="#6c8cc4" stroke={INK} strokeWidth="1.9" />
          {/* Cute tiny polka dots on box */}
          <circle cx="20.5" cy="37" r="1.8" fill="#f9b8d4" />
          <circle cx="22" cy="46.5" r="1.8" fill="#f9b8d4" />
          <circle cx="43.5" cy="37" r="1.8" fill="#f9b8d4" />
          <circle cx="42" cy="46.5" r="1.8" fill="#f9b8d4" />
        </g>
      );

    case 'paw':
      return (
        <g>
          {/* Fluffy mochi paw silhouette */}
          <path
            d="M16 40 C11 36 10 26.5 15.5 22.5 C19 20 22.5 21 24 22.5 C25.5 16.5 30 14 32 14 C34 14 38.5 16.5 40 22.5 C41.5 21 45 20 48.5 22.5 C54 26.5 53 36 48 40 C48.5 48.5 42 54 32 54 C22 54 15.5 48.5 16 40 Z"
            fill="#fff9f4"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* 4 rosy pink jellybean toe beans */}
          <ellipse cx="18.5" cy="29.5" rx="3.8" ry="4.8" transform="rotate(-18 18.5 29.5)" fill="#f8a7c8" stroke={INK} strokeWidth="1.7" />
          <ellipse cx="27.2" cy="22.8" rx="3.8" ry="5" transform="rotate(-6 27.2 22.8)" fill="#f8a7c8" stroke={INK} strokeWidth="1.7" />
          <ellipse cx="36.8" cy="22.8" rx="3.8" ry="5" transform="rotate(6 36.8 22.8)" fill="#f8a7c8" stroke={INK} strokeWidth="1.7" />
          <ellipse cx="45.5" cy="29.5" rx="3.8" ry="4.8" transform="rotate(18 45.5 29.5)" fill="#f8a7c8" stroke={INK} strokeWidth="1.7" />
          {/* Heart-shaped main paw pad */}
          <path
            d="M32 48.5 C26.5 48.5 22 45 22 40.5 C22 36.8 25.5 34 29 35.2 C30.5 35.7 31.4 36.6 32 37.5 C32.6 36.6 33.5 35.7 35 35.2 C38.5 34 42 36.8 42 40.5 C42 45 37.5 48.5 32 48.5 Z"
            fill="#f79dc2"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Cute glossy dots */}
          <circle cx="27" cy="39.5" r="1.4" fill="#ffffff" opacity="0.82" />
          <circle cx="26.5" cy="21" r="1" fill="#ffffff" opacity="0.82" />
        </g>
      );

    case 'xmas_tree':
      return (
        <g>
          {/* Soft snowy ground oval */}
          <ellipse cx="32" cy="56.5" rx="17" ry="3.6" fill="#e6f4ff" stroke={INK} strokeWidth="1.7" />
          {/* Warm cocoa trunk */}
          <rect x="27.5" y="47.5" width="9" height="8.5" rx="2" fill="#b68970" stroke={INK} strokeWidth="2.2" />
          {/* Bottom pine tier */}
          <path
            d="M12 49 C14 42 20 35 32 33 C44 35 50 42 52 49 C47 51.5 39.5 51.5 32 50 C24.5 51.5 17 51.5 12 49 Z"
            fill="#6ebb8d"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Middle pine tier */}
          <path
            d="M16 39 C18 32 23 26 32 24 C41 26 46 32 48 39 C43 41.2 37.5 41.2 32 39.8 C26.5 41.2 21 41.2 16 39 Z"
            fill="#80cc9e"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Top pine tier */}
          <path
            d="M20.5 29 C22.5 22.5 26.5 17 32 15 C37.5 17 41.5 22.5 43.5 29 C39.5 30.8 35.5 30.8 32 29.6 C28.5 30.8 24.5 30.8 20.5 29 Z"
            fill="#94d8ae"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Soft cream-gold garland curves */}
          <path d="M21 36 Q32 41 43 35" fill="none" stroke="#fef3c7" strokeWidth="2.1" strokeLinecap="round" strokeDasharray="3.2 2.8" />
          <path d="M17 46 Q32 51 47 45" fill="none" stroke="#fef3c7" strokeWidth="2.1" strokeLinecap="round" strokeDasharray="3.2 2.8" />
          {/* Cute colorful pastel baubles */}
          <circle cx="27" cy="26" r="2.7" fill="#ef6b84" stroke={INK} strokeWidth="1.4" />
          <circle cx="37.5" cy="27" r="2.4" fill="#fde68a" stroke={INK} strokeWidth="1.4" />
          <circle cx="23.5" cy="37" r="2.7" fill="#fbc2d9" stroke={INK} strokeWidth="1.4" />
          <circle cx="33.5" cy="36" r="2.8" fill="#ef6b84" stroke={INK} strokeWidth="1.4" />
          <circle cx="42" cy="37.5" r="2.5" fill="#9fd3fb" stroke={INK} strokeWidth="1.4" />
          <circle cx="21" cy="46.5" r="2.8" fill="#fde68a" stroke={INK} strokeWidth="1.4" />
          <circle cx="32" cy="45.5" r="2.7" fill="#9fd3fb" stroke={INK} strokeWidth="1.4" />
          <circle cx="43.5" cy="46.5" r="2.8" fill="#ef6b84" stroke={INK} strokeWidth="1.4" />
          {/* Top golden 5-point star */}
          <path
            d="M32 6 L34.2 10.6 L39.2 11.3 L35.6 14.8 L36.5 19.7 L32 17.3 L27.5 19.7 L28.4 14.8 L24.8 11.3 L29.8 10.6 Z"
            fill="#fde07a"
            stroke={INK}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <circle cx="31.2" cy="12" r="1.1" fill="#fffbeb" />
        </g>
      );

    case 'xmas_santa':
      return (
        <g>
          {/* Round chubby bear ears peeking out */}
          <circle cx="17.5" cy="25" r="7" fill="#fffdf9" stroke={INK} strokeWidth="2.3" />
          <circle cx="17.5" cy="25" r="3.4" fill="#f9c6d9" />
          <circle cx="46.5" cy="25" r="7" fill="#fffdf9" stroke={INK} strokeWidth="2.3" />
          <circle cx="46.5" cy="25" r="3.4" fill="#f9c6d9" />
          {/* Cozy festive scarf under chin */}
          <path
            d="M19 50 Q32 56 45 50 L43 56.5 Q32 60 21 56.5 Z"
            fill="#ec687e"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <line x1="27" y1="52.5" x2="26.5" y2="57" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
          <line x1="37" y1="52.5" x2="37.5" y2="57" stroke="#fde68a" strokeWidth="2" strokeLinecap="round" />
          {/* Squishy cream bear face */}
          <path
            d="M12.5 39 C12.5 26 20.5 20.5 32 20.5 C43.5 20.5 51.5 26 51.5 39 C51.5 49.5 43.5 54.5 32 54.5 C20.5 54.5 12.5 49.5 12.5 39 Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Tilted festive red Santa hat */}
          <path
            d="M16 24 C19 11 33 7.5 44.5 13 C48 14.8 50.5 18 52 21.5 C47.5 20.5 44 21 43 24 Z"
            fill="#ec687e"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Hat glossy highlight */}
          <path d="M23 16.5 C27 13 33 12 37.5 13" fill="none" stroke="#ffb8c6" strokeWidth="2.2" strokeLinecap="round" />
          {/* Fluffy white Santa hat brim */}
          <path
            d="M14.5 24 C14.5 20.8 18.5 19.5 22 20.8 C25 19 30 19 32.5 20.6 C36 19 41 19.2 44 21 C47 20 49.5 21.2 49.5 24 C49.5 26.8 46.5 28 43 27.2 C39 28.5 35 28.2 32 27.2 C29 28.2 25 28.5 21 27.2 C17.5 28 14.5 26.8 14.5 24 Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Fluffy pom-pom */}
          <circle cx="53" cy="21" r="4.8" fill="#fffdf9" stroke={INK} strokeWidth="2.2" />
          {/* Rosy cheeks */}
          <ellipse cx="20.5" cy="40.5" rx="4.4" ry="2.7" fill={BLUSH} opacity="0.78" />
          <ellipse cx="43.5" cy="40.5" rx="4.4" ry="2.7" fill={BLUSH} opacity="0.78" />
          {/* Cute button eyes */}
          <circle cx="24.5" cy="36.2" r="2.5" fill={INK_DARK} />
          <circle cx="23.7" cy="35.3" r="0.9" fill="#ffffff" />
          <circle cx="39.5" cy="36.2" r="2.5" fill={INK_DARK} />
          <circle cx="38.7" cy="35.3" r="0.9" fill="#ffffff" />
          {/* Muzzle + nose + :3 smile */}
          <ellipse cx="32" cy="41.5" rx="5.8" ry="4.2" fill="#fef5ec" />
          <ellipse cx="32" cy="39.4" rx="2.1" ry="1.5" fill={INK_DARK} />
          <path
            d="M28.8 42.2 Q30.4 44.2 32 42.4 Q33.6 44.2 35.2 42.2"
            fill="none"
            stroke={INK_DARK}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );

    case 'xmas_snowman':
      return (
        <g>
          {/* Little wooden twig arms */}
          <path d="M18 40 L9 34 M12.5 36.5 L10 31" fill="none" stroke="#9d6b53" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M46 40 L55 34 M51.5 36.5 L54 31" fill="none" stroke="#9d6b53" strokeWidth="2.3" strokeLinecap="round" />
          {/* Plump lower snowball body */}
          <ellipse cx="32" cy="45.5" rx="16.5" ry="12.5" fill="#fffdf9" stroke={INK} strokeWidth="2.3" />
          <path d="M20 50 C25 55 39 55 44 50 C40 55.8 24 55.8 20 50 Z" fill="#dff0fc" />
          {/* Round snowman head */}
          <circle cx="32" cy="25.5" r="12.5" fill="#fffdf9" stroke={INK} strokeWidth="2.3" />
          {/* Cozy festive beanie */}
          <path
            d="M21 19 C22 10.5 27 8 32 8 C37 8 42 10.5 43 19 Z"
            fill="#ec687e"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <rect x="19.5" y="16.5" width="25" height="4.8" rx="2.4" fill="#8ad0a2" stroke={INK} strokeWidth="2" />
          <circle cx="32" cy="7.5" r="3.4" fill="#fffdf9" stroke={INK} strokeWidth="2" />
          {/* Cute button eyes + rosy cheeks */}
          <circle cx="27" cy="25.5" r="2" fill={INK_DARK} />
          <circle cx="26.4" cy="24.8" r="0.7" fill="#ffffff" />
          <circle cx="37" cy="25.5" r="2" fill={INK_DARK} />
          <circle cx="36.4" cy="24.8" r="0.7" fill="#ffffff" />
          <ellipse cx="23.5" cy="28.8" rx="3" ry="1.8" fill={BLUSH} opacity="0.78" />
          <ellipse cx="40.5" cy="28.8" rx="3" ry="1.8" fill={BLUSH} opacity="0.78" />
          {/* Carrot nose + smile */}
          <path d="M31.5 27.2 L38 29 L31.5 30.6 Z" fill="#f59e6b" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M28.5 31.8 Q32 34.2 35.5 31.8" fill="none" stroke={INK_DARK} strokeWidth="1.7" strokeLinecap="round" />
          {/* Festive red scarf + fluttering tail */}
          <path
            d="M36 37 L42 46.5 L47 44 L41.5 35.5 Z"
            fill="#ec687e"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="20.5" y="34" width="23" height="5.5" rx="2.7" fill="#ec687e" stroke={INK} strokeWidth="2.1" />
          <line x1="27" y1="34.5" x2="27" y2="39" stroke="#fde68a" strokeWidth="2" />
          <line x1="35" y1="34.5" x2="35" y2="39" stroke="#fde68a" strokeWidth="2" />
          {/* Cute buttons on belly */}
          <circle cx="32" cy="45" r="2" fill="#8ad0a2" stroke={INK} strokeWidth="1.4" />
          <circle cx="32" cy="51.2" r="2" fill="#ec687e" stroke={INK} strokeWidth="1.4" />
        </g>
      );

    case 'xmas_reindeer':
      return (
        <g>
          {/* Cute branched antlers */}
          <path
            d="M22 22 C19 15 16 11 14 9 M18 15 L12.5 14 M20 17 L23 11.5"
            fill="none"
            stroke="#9d6b53"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M42 22 C45 15 48 11 50 9 M46 15 L51.5 14 M44 17 L41 11.5"
            fill="none"
            stroke="#9d6b53"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Reindeer ears */}
          <ellipse cx="14.5" cy="27" rx="6.5" ry="4" transform="rotate(-24 14.5 27)" fill="#d6a580" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="14.5" cy="27" rx="3.4" ry="1.8" transform="rotate(-24 14.5 27)" fill="#f8c8d8" />
          <ellipse cx="49.5" cy="27" rx="6.5" ry="4" transform="rotate(24 49.5 27)" fill="#d6a580" stroke={INK} strokeWidth="2.2" />
          <ellipse cx="49.5" cy="27" rx="3.4" ry="1.8" transform="rotate(24 49.5 27)" fill="#f8c8d8" />
          {/* Chubby reindeer head */}
          <path
            d="M14 38 C14 25.5 21.5 19.5 32 19.5 C42.5 19.5 50 25.5 50 38 C50 49.5 42.5 55.5 32 55.5 C21.5 55.5 14 49.5 14 38 Z"
            fill="#d6a580"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Cream soft snout patch */}
          <ellipse cx="32" cy="43.5" rx="11.5" ry="8" fill="#fdf1e3" />
          {/* Little holly leaf & berry near right antler */}
          <path d="M39 20 C42 16.5 46.5 17 47 21 C44 23 40.5 22 39 20 Z" fill="#7fc89b" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="38.5" cy="21" r="2.3" fill="#ec687e" stroke={INK} strokeWidth="1.3" />
          {/* Glossy eyes & rosy cheeks */}
          <circle cx="24" cy="34" r="2.6" fill={INK_DARK} />
          <circle cx="23.2" cy="33.1" r="0.95" fill="#ffffff" />
          <circle cx="40" cy="34" r="2.6" fill={INK_DARK} />
          <circle cx="39.2" cy="33.1" r="0.95" fill="#ffffff" />
          <ellipse cx="19.5" cy="39.5" rx="4" ry="2.4" fill={BLUSH} opacity="0.72" />
          <ellipse cx="44.5" cy="39.5" rx="4" ry="2.4" fill={BLUSH} opacity="0.72" />
          {/* Shiny red Rudolph nose! */}
          <ellipse cx="32" cy="40" rx="4.5" ry="3.6" fill="#ec5d73" stroke={INK} strokeWidth="2" />
          <ellipse cx="30.4" cy="38.6" rx="1.4" ry="0.9" fill="#ffffff" opacity="0.9" />
          {/* Sweet smile */}
          <path d="M28.5 46 Q32 49 35.5 46" fill="none" stroke={INK_DARK} strokeWidth="1.9" strokeLinecap="round" />
        </g>
      );

    case 'xmas_stocking':
      return (
        <g>
          {/* Golden hanging loop */}
          <path d="M22 14 C18 9 23 6 26.5 10" fill="none" stroke="#e4a92c" strokeWidth="2.5" strokeLinecap="round" />
          {/* Mini candy cane peeking out */}
          <path d="M40 16 V11 C40 7.5 45.5 7.5 45.5 11" fill="none" stroke="#ec687e" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M40 16 V11 C40 7.5 45.5 7.5 45.5 11" fill="none" stroke="#fffdf9" strokeWidth="3.6" strokeDasharray="2.5 2.5" strokeLinecap="round" />
          <path d="M40 16 V11 C40 7.5 45.5 7.5 45.5 11" fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round" opacity="0.45" />
          {/* Main cozy crimson stocking silhouette */}
          <path
            d="M23 19 H44 V36.5 C44 45 38 54 27.5 55.5 C19.5 56.5 13 52 13 45.5 C13 39.5 18 36 23 35.5 Z"
            fill="#ec687e"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Mint toe & heel patches */}
          <path d="M13.5 45.5 C13.5 40.5 17 37.5 21 36.8 C22.5 41.5 21 48 17.5 52.5 C14.8 50.8 13.5 48.4 13.5 45.5 Z" fill="#8ad0a2" stroke={INK} strokeWidth="1.8" />
          <path d="M43.2 37.5 C38 38 35.5 42 36.5 46.5 C40.5 44.5 42.8 41.2 43.2 37.5 Z" fill="#8ad0a2" stroke={INK} strokeWidth="1.8" />
          {/* Cute cream polka dots */}
          <circle cx="31" cy="29.5" r="2" fill="#fffdf9" opacity="0.88" />
          <circle cx="38" cy="33" r="1.7" fill="#fde68a" opacity="0.9" />
          <circle cx="29" cy="43.5" r="2" fill="#fffdf9" opacity="0.88" />
          {/* Fluffy scalloped cream fleece cuff */}
          <path
            d="M20 14.5 C20 12 22.5 11 25 11.8 C27.5 10.5 31 10.8 33.5 11.8 C36 10.5 39.5 10.8 42 11.8 C44.5 11 47 12 47 14.5 V20.5 C47 22.5 44.5 23.5 42 22.5 C39.5 23.8 36 23.5 33.5 22.5 C31 23.8 27.5 23.5 25 22.5 C22.5 23.5 20 22.5 20 20.5 Z"
            fill="#fffdf9"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Tiny holly accent on cuff */}
          <circle cx="26.5" cy="17" r="2.2" fill="#ec687e" stroke={INK} strokeWidth="1.2" />
          <circle cx="30" cy="18" r="1.9" fill="#8ad0a2" stroke={INK} strokeWidth="1.2" />
        </g>
      );

    case 'xmas_gingerbread':
      return (
        <g>
          {/* Chubby gingerbread body silhouette */}
          <path
            d="M32 10 C39.5 10 44.5 15 44.5 22 C44.5 25.5 43 28.2 40.8 30 L50.5 31.5 C53.8 32 55.5 35 54.5 38 C53.5 41 50.5 42 47.5 41.2 L41.5 39.8 L44.5 51.5 C45.2 54.5 43.2 57.2 40 57.5 C36.8 57.8 34.5 55.8 33.8 53 L32 47.2 L30.2 53 C29.5 55.8 27.2 57.8 24 57.5 C20.8 57.2 18.8 54.5 19.5 51.5 L22.5 39.8 L16.5 41.2 C13.5 42 10.5 41 9.5 38 C8.5 35 10.2 32 13.5 31.5 L23.2 30 C21 28.2 19.5 25.5 19.5 22 C19.5 15 24.5 10 32 10 Z"
            fill="#d49b6a"
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* White frosting squiggles on wrists & ankles */}
          <path d="M14.5 32.8 Q16.5 36.2 14.5 39.8" fill="none" stroke="#fffdf9" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M49.5 32.8 Q47.5 36.2 49.5 39.8" fill="none" stroke="#fffdf9" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M21 51.5 Q24.5 49.5 28 51.5" fill="none" stroke="#fffdf9" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M36 51.5 Q39.5 49.5 43 51.5" fill="none" stroke="#fffdf9" strokeWidth="2.5" strokeLinecap="round" />
          {/* Cute icing swirl on forehead */}
          <path d="M26 14.5 Q29 12.2 32 14.5 Q35 12.2 38 14.5" fill="none" stroke="#fffdf9" strokeWidth="2.2" strokeLinecap="round" />
          {/* Button eyes & rosy cheeks */}
          <circle cx="27" cy="21" r="2.2" fill={INK_DARK} />
          <circle cx="26.3" cy="20.2" r="0.8" fill="#ffffff" />
          <circle cx="37" cy="21" r="2.2" fill={INK_DARK} />
          <circle cx="36.3" cy="20.2" r="0.8" fill="#ffffff" />
          <ellipse cx="23.5" cy="24.5" rx="2.8" ry="1.7" fill={BLUSH} opacity="0.8" />
          <ellipse cx="40.5" cy="24.5" rx="2.8" ry="1.7" fill={BLUSH} opacity="0.8" />
          {/* Happy icing smile */}
          <path d="M28.5 25 Q32 28.5 35.5 25" fill="none" stroke="#fffdf9" strokeWidth="2.2" strokeLinecap="round" />
          {/* Cute red bow tie */}
          <path d="M32 32 L26.5 29.2 V34.8 Z M32 32 L37.5 29.2 V34.8 Z" fill="#ec687e" stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="1.8" fill="#fde68a" stroke={INK} strokeWidth="1.2" />
          {/* Colorful gumdrop buttons */}
          <circle cx="32" cy="38.5" r="2.5" fill="#8ad0a2" stroke={INK} strokeWidth="1.5" />
          <circle cx="32" cy="44.2" r="2.5" fill="#ec687e" stroke={INK} strokeWidth="1.5" />
        </g>
      );

    case 'xmas_wreath':
      return (
        <g>
          {/* Lush scalloped pine wreath outer ring */}
          <circle cx="32" cy="34" r="20.5" fill="#7fc89b" stroke={INK} strokeWidth="2.4" />
          <circle cx="32" cy="34" r="16.5" fill="none" stroke="#65b384" strokeWidth="3.5" strokeDasharray="6 5" strokeLinecap="round" />
          {/* Inner wreath hole */}
          <circle cx="32" cy="34" r="9.5" fill="#fffdf9" stroke={INK} strokeWidth="2.2" />
          {/* Dangling golden bell inside wreath */}
          <path
            d="M28.5 33 C28.5 29.5 35.5 29.5 35.5 33 L37 38 H27 Z"
            fill="#fde07a"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="39.2" r="1.6" fill="#e4a92c" stroke={INK} strokeWidth="1.2" />
          {/* Festive berry clusters & golden stars around wreath */}
          <circle cx="17.5" cy="30" r="2.5" fill="#ec687e" stroke={INK} strokeWidth="1.3" />
          <circle cx="20.5" cy="33" r="2.1" fill="#ec687e" stroke={INK} strokeWidth="1.3" />
          <circle cx="46.5" cy="30" r="2.5" fill="#ec687e" stroke={INK} strokeWidth="1.3" />
          <circle cx="43.5" cy="33" r="2.1" fill="#ec687e" stroke={INK} strokeWidth="1.3" />
          <circle cx="24" cy="48" r="2.4" fill="#fde68a" stroke={INK} strokeWidth="1.3" />
          <circle cx="40" cy="48" r="2.4" fill="#fde68a" stroke={INK} strokeWidth="1.3" />
          <circle cx="32" cy="50.5" r="2.6" fill="#ec687e" stroke={INK} strokeWidth="1.3" />
          {/* Big puffy festive red bow on top */}
          <path d="M29 17 L21 26 L26 25.5 L28 29 L32 19 Z" fill="#e4566e" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M35 17 L43 26 L38 25.5 L36 29 L32 19 Z" fill="#e4566e" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M30 14.5 C24 7 15 9 16.5 16.5 C17.8 21.5 25.5 20.5 30 17 Z" fill="#f0758c" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <path d="M34 14.5 C40 7 49 9 47.5 16.5 C46.2 21.5 38.5 20.5 34 17 Z" fill="#f0758c" stroke={INK} strokeWidth="2.1" strokeLinejoin="round" />
          <rect x="28.5" y="12.5" width="7" height="7" rx="3" fill="#ec5d73" stroke={INK} strokeWidth="2" />
        </g>
      );

    case 'xmas_snowflake':
      return (
        <g>
          {/* Soft frosty pastel glow halo */}
          <circle cx="32" cy="32" r="23" fill="#eef8ff" opacity="0.72" />
          {/* 6 symmetrical ice-blue crystal branches */}
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <g key={angle} transform={`rotate(${angle} 32 32)`}>
              <line x1="32" y1="32" x2="32" y2="10" stroke="#7fb9eb" strokeWidth="4.4" strokeLinecap="round" />
              <line x1="32" y1="32" x2="32" y2="10" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
              <path d="M26.5 16.5 L32 21 L37.5 16.5" fill="none" stroke="#7fb9eb" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M26.5 16.5 L32 21 L37.5 16.5" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="32" cy="10" r="2.7" fill="#e0f2fe" stroke={INK} strokeWidth="1.6" />
            </g>
          ))}
          {/* Cozy kawaii center snow-crystal face */}
          <circle cx="32" cy="32" r="10.5" fill="#e6f5ff" stroke={INK} strokeWidth="2.2" />
          <circle cx="28.5" cy="31.2" r="1.7" fill={INK_DARK} />
          <circle cx="35.5" cy="31.2" r="1.7" fill={INK_DARK} />
          <ellipse cx="26" cy="33.8" rx="2.2" ry="1.3" fill={BLUSH} opacity="0.82" />
          <ellipse cx="38" cy="33.8" rx="2.2" ry="1.3" fill={BLUSH} opacity="0.82" />
          <path d="M30 33.8 Q32 36 34 33.8" fill="none" stroke={INK_DARK} strokeWidth="1.6" strokeLinecap="round" />
          {/* Tiny floating sparkles */}
          <circle cx="13" cy="17" r="2" fill="#fde68a" stroke={INK} strokeWidth="1.1" />
          <circle cx="52" cy="48" r="2" fill="#fbc2d9" stroke={INK} strokeWidth="1.1" />
        </g>
      );

    case 'xmas_candy_cane': {
      const clipId = `${uid}-candy-cane-clip`;
      const canePath =
        'M20 26 C20 13 30 9 38.5 11.5 C46 13.8 48.5 21 46 28.5 L34.5 53.5 C33.2 56.2 29.8 57.2 27.2 55.8 C24.6 54.4 23.6 51.2 25 48.5 L35.5 25.5 C37 22 35.5 19.2 32.5 19 C29.5 18.8 28.2 21.5 28 24.5 C27.8 27.5 25.2 29.5 22.5 29.2 C20.8 29 20 27.6 20 26 Z';
      return (
        <g>
          <defs>
            <clipPath id={clipId}>
              <path d={canePath} />
            </clipPath>
          </defs>
          {/* Base cream-white candy cane */}
          <path d={canePath} fill="#fffdf9" />
          {/* Diagonal festive crimson & mint stripes clipped cleanly */}
          <g clipPath={`url(#${clipId})`}>
            <path d="M14 22 L32 10" stroke="#ec687e" strokeWidth="5.5" />
            <path d="M24 27 L48 11" stroke="#ec687e" strokeWidth="5.5" />
            <path d="M31 33 L54 18" stroke="#94dbb0" strokeWidth="4.2" />
            <path d="M26 43 L50 28" stroke="#ec687e" strokeWidth="5.5" />
            <path d="M22 53 L46 38" stroke="#ec687e" strokeWidth="5.5" />
            <path d="M20 62 L44 47" stroke="#94dbb0" strokeWidth="4.2" />
          </g>
          {/* Crisp outline & glossy white reflection */}
          <path d={canePath} fill="none" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M40.5 26.5 L31.5 46" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.72" />
          {/* Cute mint leaf + red bow tied around candy cane */}
          <path d="M38 35 C44 33 49 36.5 48 41.5 C43 42.5 39 39.5 38 35 Z" fill="#8ad0a2" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M35 35 C29 30 23 32.5 24.5 37.5 C26 41 31.5 40 35 37 Z" fill="#f27a91" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M37 35 C42 30 47.5 31.5 46.5 36.5 C45.5 40 40.5 39.5 37 37 Z" fill="#f27a91" stroke={INK} strokeWidth="1.9" strokeLinejoin="round" />
          <circle cx="36" cy="36" r="2.6" fill="#fde07a" stroke={INK} strokeWidth="1.6" />
        </g>
      );
    }

    case 'xmas_ornament': {
      const gradId = `${uid}-ornament-grad`;
      return (
        <g>
          <defs>
            <linearGradient id={gradId} x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stopColor="#ff9bb1" />
              <stop offset="50%" stopColor="#ec687e" />
              <stop offset="100%" stopColor="#d14b67" />
            </linearGradient>
          </defs>
          {/* Golden hanging ring */}
          <circle cx="32" cy="10.5" r="4.2" fill="none" stroke="#e4a92c" strokeWidth="2.4" />
          {/* Golden ornament cap */}
          <rect x="25.5" y="13.5" width="13" height="6.5" rx="2.5" fill="#fde07a" stroke={INK} strokeWidth="2.1" />
          {/* Main round bauble */}
          <circle cx="32" cy="37.5" r="19" fill={`url(#${gradId})`} stroke={INK} strokeWidth="2.4" />
          {/* Decorative cream-gold festive wavy ribbon band */}
          <path
            d="M14 35.5 Q18.5 32 23 35.5 T32 35.5 T41 35.5 T50 35.5 L50 42.5 Q45.5 39 41 42.5 T32 42.5 T23 42.5 T14 42.5 Z"
            fill="#fff8e1"
            opacity="0.92"
          />
          <path d="M14 35.5 Q18.5 32 23 35.5 T32 35.5 T41 35.5 T50 35.5" fill="none" stroke="#e4a92c" strokeWidth="1.6" />
          <path d="M14 42.5 Q18.5 39 23 42.5 T32 42.5 T41 42.5 T50 42.5" fill="none" stroke="#e4a92c" strokeWidth="1.6" />
          {/* Cute dots inside band */}
          <circle cx="22.5" cy="39" r="1.8" fill="#8ad0a2" />
          <circle cx="32" cy="39" r="2.1" fill="#ec687e" />
          <circle cx="41.5" cy="39" r="1.8" fill="#8ad0a2" />
          {/* Glossy specular curve */}
          <path d="M20 29 C21.5 24 25 21.8 29 21.5" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" opacity="0.82" />
          {/* Cute floating sparkle */}
          <path d="M52 18 L53 15.5 L54 18 L56.5 19 L54 20 L53 22.5 L52 20 L49.5 19 Z" fill="#fde68a" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        </g>
      );
    }
  }
}

export function MochiSticker({
  id,
  size = 32,
  className = '',
  title,
  decorative = false,
}: MochiStickerProps) {
  const { isEn } = useTranslation();
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const meta = MOCHI_STICKER_META[id];
  const label = title ?? (isEn ? meta.labelEn : meta.label);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`mochi-sticker-svg ${className}`.trim()}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : label}
    >
      {!decorative && <title>{label}</title>}
      {renderStickerArtwork(id, uid)}
    </svg>
  );
}

export const MOCHI_STICKER_DND_MIME = 'application/x-mochi-sticker';

export const MOCHI_STICKER_SET: ReadonlySet<string> = new Set<string>(MOCHI_STICKER_LIST);

export function isMochiStickerKey(value: string): value is MochiStickerKey {
  return MOCHI_STICKER_SET.has(value);
}

type FilterGroup = 'all' | MochiStickerGroup;

const STICKER_FILTER_TABS: ReadonlyArray<{
  key: FilterGroup;
  labelTh: string;
  labelEn: string;
}> = [
  { key: 'all', labelTh: 'ทั้งหมด', labelEn: 'All' },
  { key: 'animals', labelTh: 'น้องสัตว์', labelEn: 'Cute Pets' },
  { key: 'cafe', labelTh: 'คาเฟ่ & ขนม', labelEn: 'Cafe' },
  { key: 'money', labelTh: 'การเงิน', labelEn: 'Money' },
  { key: 'mood', labelTh: 'ตกแต่ง & อารมณ์', labelEn: 'Planner' },
  { key: 'festival', labelTh: 'เทศกาล', labelEn: 'Festivals' },
  { key: 'christmas', labelTh: 'คริสต์มาส', labelEn: 'Holiday' },
  { key: 'mochi', labelTh: 'มาสคอต', labelEn: 'Mascots' },
  { key: 'deco', labelTh: 'ของน่ารัก', labelEn: 'Cute Deco' },
  { key: 'life', labelTh: 'ชีวิตประจำวัน', labelEn: 'Daily Life' },
];

export interface MochiStickerPackSheetProps {
  selectedStickers: ReadonlyArray<MochiStickerKey>;
  onAddSticker?: (stickerId: MochiStickerKey) => void;
  onToggleSticker?: (stickerId: MochiStickerKey) => void;
  selectedDateLabel?: string;
  onClearDay?: () => void;
  onClose?: () => void;
  onPointerDragStart?: (
    stickerId: MochiStickerKey,
    clientX: number,
    clientY: number
  ) => void;
  maxCount?: number;
  maxPerDay?: number;
  isPageScope?: boolean;
  className?: string;
  enableDrag?: boolean;
}

const POINTER_DRAG_THRESHOLD_PX = 8;

export function MochiStickerPackSheet({
  selectedStickers,
  onAddSticker,
  onToggleSticker,
  selectedDateLabel,
  onClearDay,
  onClose,
  onPointerDragStart,
  maxCount,
  maxPerDay,
  isPageScope = false,
  className = '',
  enableDrag = true,
}: MochiStickerPackSheetProps) {
  const { isEn, bi } = useTranslation();
  const [activeGroup, setActiveGroup] = useState<FilterGroup>('all');

  const effectiveMax = maxCount ?? maxPerDay ?? 24;
  const isMultiInstanceMode = Boolean(onAddSticker);
  const usePointerDrag = Boolean(enableDrag && onPointerDragStart);

  const cleanupTrackRef = useRef<(() => void) | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const suppressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      cleanupTrackRef.current?.();
      cleanupTrackRef.current = null;
      if (suppressTimerRef.current) {
        clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = null;
      }
    };
  }, []);

  const countBySticker = useMemo(() => {
    const counts = new Map<MochiStickerKey, number>();
    for (const id of selectedStickers) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  }, [selectedStickers]);

  const filteredStickers = useMemo(() => {
    if (activeGroup === 'all') {
      return MOCHI_STICKER_LIST;
    }
    return MOCHI_STICKER_LIST.filter((id) => MOCHI_STICKER_META[id].group === activeGroup);
  }, [activeGroup]);

  const atLimit = selectedStickers.length >= effectiveMax;

  const handleTileClick = (stickerId: MochiStickerKey) => {
    if (onAddSticker) {
      onAddSticker(stickerId);
    } else if (onToggleSticker) {
      onToggleSticker(stickerId);
    }
  };

  const armSuppressClick = () => {
    suppressClickRef.current = true;
    if (suppressTimerRef.current) {
      clearTimeout(suppressTimerRef.current);
    }
    suppressTimerRef.current = setTimeout(() => {
      suppressClickRef.current = false;
      suppressTimerRef.current = null;
    }, 380);
  };

  const handleTilePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    stickerId: MochiStickerKey,
    isClickDisabled: boolean
  ) => {
    if (!usePointerDrag || !onPointerDragStart || isClickDisabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    cleanupTrackRef.current?.();

    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    let dragStarted = false;

    const cleanup = () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerCancel);
      if (cleanupTrackRef.current === cleanup) {
        cleanupTrackRef.current = null;
      }
    };

    const onWindowPointerMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId || dragStarted) return;
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (dist >= POINTER_DRAG_THRESHOLD_PX) {
        dragStarted = true;
        armSuppressClick();
        cleanup();
        onPointerDragStart(stickerId, ev.clientX, ev.clientY);
      }
    };

    const onWindowPointerUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
      if (!dragStarted) {
        armSuppressClick();
        handleTileClick(stickerId);
      }
    };

    const onWindowPointerCancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      cleanup();
    };

    cleanupTrackRef.current = cleanup;
    window.addEventListener('pointermove', onWindowPointerMove, { passive: true });
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerCancel);
  };

  const handleTileDragStart = (
    e: React.DragEvent<HTMLButtonElement>,
    stickerId: MochiStickerKey
  ) => {
    if (!enableDrag || usePointerDrag) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData(MOCHI_STICKER_DND_MIME, stickerId);
    e.dataTransfer.setData('text/plain', stickerId);
  };

  return (
    <section
      className={`mochi-sticker-sheet ${className}`.trim()}
      aria-label={bi('ชุดสติกเกอร์ตกแต่ง', 'Sticker Pack')}
    >
      <div className="mochi-sticker-sheet-header">
        <span className="mochi-sticker-hanger-hole" aria-hidden="true" />
        <div className="mochi-sticker-sheet-title-row">
          <div style={{ minWidth: 0 }}>
            <h3 className="mochi-sticker-sheet-title">
              {bi('ชุดสติกเกอร์ตกแต่ง', 'Sticker Pack')}
            </h3>
            <p className="mochi-sticker-sheet-sub">
              {selectedDateLabel
                ? isPageScope
                  ? bi(`หน้า ${selectedDateLabel}`, `Page: ${selectedDateLabel}`)
                  : bi(`วันที่ ${selectedDateLabel}`, `Date: ${selectedDateLabel}`)
                : bi(
                    'แตะเพื่อแปะ หรือลากไปวางบนสมุด ✨',
                    'Tap to place or drag onto your notebook ✨'
                  )}
            </p>
          </div>
          <div className="mochi-sticker-sheet-meta">
            <span className="mochi-sticker-count-badge" aria-live="polite">
              {selectedStickers.length}/{effectiveMax}
            </span>
            {selectedStickers.length > 0 && onClearDay && (
              <button
                type="button"
                className="mochi-sticker-clear-btn"
                onClick={onClearDay}
                title={
                  isPageScope
                    ? bi('ล้างสติกเกอร์ทั้งหมดบนหน้านี้', 'Clear all stickers on this page')
                    : bi('ล้างสติกเกอร์ของวันนี้', 'Clear stickers for this day')
                }
              >
                <Eraser size={13} aria-hidden="true" />
                <span>{bi('ล้าง', 'Clear')}</span>
              </button>
            )}
            {onClose && (
              <button
                type="button"
                className="mochi-sticker-close-btn"
                onClick={onClose}
                aria-label={bi('ปิดแผงสติกเกอร์', 'Close sticker panel')}
                title={bi('ปิดแผงสติกเกอร์', 'Close sticker panel')}
              >
                <X size={15} strokeWidth={2.5} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mochi-sticker-sheet-body">
        <div
          className="mochi-sticker-filters"
          role="tablist"
          aria-label={bi('หมวดหมู่สติกเกอร์', 'Sticker categories')}
        >
          {STICKER_FILTER_TABS.map((tab) => {
            const isActive = activeGroup === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`mochi-sticker-filter-pill ${isActive ? 'is-active' : ''}`.trim()}
                onClick={() => setActiveGroup(tab.key)}
              >
                {isEn ? tab.labelEn : tab.labelTh}
              </button>
            );
          })}
        </div>

        <div className="mochi-sticker-scroll-body">
          <div
            className="mochi-sticker-grid"
            role="group"
            aria-label={bi('รายการสติกเกอร์', 'Sticker list')}
          >
            {filteredStickers.map((stickerId) => {
              const meta = MOCHI_STICKER_META[stickerId];
              const stickerLabel = isEn ? meta.labelEn : meta.label;
              const count = countBySticker.get(stickerId) ?? 0;
              const isSelected = count > 0;
              const isClickDisabled = isMultiInstanceMode ? atLimit : atLimit && !isSelected;

              return (
                <button
                  key={stickerId}
                  type="button"
                  draggable={usePointerDrag ? false : enableDrag}
                  onDragStart={(e) => handleTileDragStart(e, stickerId)}
                  onPointerDown={(e) => handleTilePointerDown(e, stickerId, isClickDisabled)}
                  className={`mochi-sticker-tile ${isSelected ? 'is-selected' : ''} ${
                    isClickDisabled ? 'is-limit-reached' : ''
                  } ${enableDrag ? 'is-draggable' : ''} ${
                    usePointerDrag ? 'is-pointer-draggable' : ''
                  }`.trim()}
                  onClick={() => {
                    if (suppressClickRef.current) {
                      suppressClickRef.current = false;
                      return;
                    }
                    if (!isClickDisabled) {
                      handleTileClick(stickerId);
                    }
                  }}
                  aria-disabled={isClickDisabled}
                  aria-pressed={isSelected}
                  aria-label={bi(
                    `${stickerLabel}${
                      count > 0 ? ` (แปะแล้ว ${count} ชิ้น)` : ''
                    } — ลากไปวางตรงไหนก็ได้บนหน้าสมุด หรือแตะเพื่อแปะ`,
                    `${stickerLabel}${
                      count > 0 ? ` (${count} placed)` : ''
                    } — Drag anywhere on the page or tap to place`
                  )}
                  title={bi(
                    `${stickerLabel} · แตะเพื่อแปะ หรือลากไปวางตรงไหนก็ได้`,
                    `${stickerLabel} · Tap to place or drag anywhere`
                  )}
                >
                  {count > 0 && (
                    <span className="mochi-sticker-check" aria-hidden="true">
                      {count > 1 ? `×${count}` : <Check size={11} strokeWidth={3} />}
                    </span>
                  )}
                  <MochiSticker id={stickerId} size={36} decorative />
                  <span className="mochi-sticker-tile-label">{stickerLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mochi-sticker-hint">
          {atLimit
            ? isPageScope
              ? bi(
                  `ครบ ${effectiveMax} ชิ้นแล้ว — แตะสติกเกอร์บนสมุดเพื่อย้าย ย่อ-ขยาย หรือลบ`,
                  `Limit of ${effectiveMax} reached — tap a sticker on the page to move, resize, or remove`
                )
              : bi(
                  `ครบ ${effectiveMax} ชิ้นแล้ว — แตะสติกเกอร์เพื่อลบหรือจัดวางใหม่`,
                  `Limit of ${effectiveMax} reached — tap a sticker to remove or reposition`
                )
            : isPageScope
              ? bi(
                  `แตะเพื่อแปะ หรือลากวางอิสระบนสมุด (สูงสุด ${effectiveMax} ชิ้น/เดือน)`,
                  `Tap to place or drag freely onto the notebook (max ${effectiveMax}/month)`
                )
              : bi(
                  `แตะเพื่อแปะ หรือลากวางอิสระ (สูงสุด ${effectiveMax} ชิ้นต่อวัน)`,
                  `Tap to place or drag freely (max ${effectiveMax}/day)`
                )}
        </p>
      </div>
    </section>
  );
}
