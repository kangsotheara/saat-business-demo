import type { LocalizedText } from './models.ts';

export interface Lesson {
  id: string;
  targets: string[];
  group: string;
  title: LocalizedText;
  seconds: number;
  src: string;
  art?: number;
  poster?: string;
  captions?: { at: number; text: LocalizedText }[];
  silent?: boolean;
}
export type Chapter = { id: string; title: LocalizedText; lessons: Lesson[] };

function localized(v: unknown): v is LocalizedText {
  return Array.isArray(v) && !!v.length && v.every((s) => typeof s === 'string' && s.trim().length > 0);
}
function media(v: unknown) {
  return typeof v === 'string' && (/^\.\/lessons\/[\w.-]+$/.test(v) || /^https:\/\/[^/\s]+\/\S+$/i.test(v));
}
export function chapters(raw: unknown, target: string): Chapter[] {
  if (
    !raw ||
    typeof raw !== 'object' ||
    !('groups' in raw) ||
    !('lessons' in raw) ||
    !Array.isArray(raw.lessons) ||
    !raw.groups ||
    typeof raw.groups !== 'object'
  )
    throw Error('Invalid catalog');
  const groups = raw.groups as Record<string, LocalizedText>;
  const map = new Map<string, Chapter>();
  const ids = new Set<string>();
  for (const v of raw.lessons as Lesson[]) {
    if (
      !v ||
      typeof v.id !== 'string' ||
      !v.id ||
      ids.has(v.id) ||
      !Array.isArray(v.targets) ||
      !(v.targets.includes(target) || (target !== 'business' && v.targets.includes('*'))) ||
      !localized(v.title) ||
      !localized(groups[v.group]) ||
      !media(v.src) ||
      (v.poster
        ? !media(v.poster)
        : !(typeof v.art === 'number' && Number.isInteger(v.art) && v.art >= 0 && v.art < 16)) ||
      !Number.isFinite(v.seconds) ||
      v.seconds <= 0
    )
      continue;
    if (
      v.captions &&
      (!Array.isArray(v.captions) ||
        !v.captions.every((c) => c && Number.isFinite(c.at) && c.at >= 0 && localized(c.text)))
    )
      continue;
    const chapter = map.get(v.group) ?? { id: v.group, title: groups[v.group], lessons: [] };
    ids.add(v.id);
    chapter.lessons.push(v);
    map.set(v.group, chapter);
  }
  return Array.from(map.values());
}
export function elapsed(s: number) {
  const n = Math.floor(Math.max(0, s));
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
}
export const lessonText = {
  lessons: ['Video lessons', 'មេរៀនវីដេអូ', 'Video hướng dẫn', 'ບົດຮຽນວິດີໂອ'],
  business: [
    'Self-service business videos',
    'វីដេអូអាជីវកម្មសេវាកម្មខ្លួនឯង',
    'Video kinh doanh tự phục vụ',
    'ວິດີໂອທຸລະກິດບໍລິການຕົນເອງ',
  ],
  watch: ['Watch now', 'មើលឥឡូវនេះ', 'Xem ngay', 'ເບິ່ງຕອນນີ້'],
  play: ['Play', 'ចាក់', 'Phát', 'ຫຼິ້ນ'],
  pause: ['Pause', 'ផ្អាក', 'Tạm dừng', 'ຢຸດຊົ່ວຄາວ'],
  close: ['Close', 'បិទ', 'Đóng', 'ປິດ'],
  next: ['Next lesson', 'មេរៀនបន្ទាប់', 'Bài tiếp theo', 'ບົດຕໍ່ໄປ'],
  previous: ['Previous lesson', 'មេរៀនមុន', 'Bài trước', 'ບົດກ່ອນ'],
  seek: ['Playback position', 'ទីតាំងចាក់', 'Vị trí phát', 'ຕຳແໜ່ງວິດີໂອ'],
  swipe: ['Swipe up for more', 'អូសឡើងដើម្បីមើលបន្ត', 'Vuốt lên để xem tiếp', 'ປັດຂຶ້ນເພື່ອເບິ່ງຕໍ່'],
  sound: ['Sound', 'សំឡេង', 'Âm thanh', 'ສຽງ'],
  error: ['Video unavailable', 'មិនអាចបើកវីដេអូបាន', 'Không thể phát video', 'ບໍ່ສາມາດເປີດວິດີໂອໄດ້'],
  loading: ['Loading lessons…', 'កំពុងទាញយកមេរៀន…', 'Đang tải bài học…', 'ກຳລັງໂຫຼດບົດຮຽນ…'],
} as const;
