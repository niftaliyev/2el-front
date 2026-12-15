import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number, currency: string = '₼'): string {
  return `${price.toLocaleString('en-US')} ${currency}`;
}

export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export function formatRelativeTime(date: Date | string, language: string = 'az'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();

  // Calculate calendar days difference
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const diffInDays = Math.round((startOfToday.getTime() - startOfDate.getTime()) / (1000 * 3600 * 24));

  const hours = d.getHours().toString().padStart(2, '0');
  const minutes = d.getMinutes().toString().padStart(2, '0');

  const isRu = language === 'ru';

  // Today
  if (diffInDays === 0) {
    return isRu ? `Сегодня, ${hours}:${minutes}` : `Bugün, ${hours}:${minutes}`;
  }

  // Yesterday
  if (diffInDays === 1) {
    return isRu ? `Вчера, ${hours}:${minutes}` : `Dünən, ${hours}:${minutes}`;
  }

  // Days ago
  if (diffInDays < 7) {
    if (isRu) {
      if (diffInDays === 1) return '1 день назад';
      if (diffInDays >= 2 && diffInDays <= 4) return `${diffInDays} дня назад`;
      return `${diffInDays} дней назад`;
    }
    return `${diffInDays} gün əvvəl`;
  }

  // Weeks ago
  if (diffInDays < 30) {
    const weeks = Math.floor(diffInDays / 7);
    if (isRu) {
      if (weeks === 1) return '1 неделю назад';
      if (weeks >= 2 && weeks <= 4) return `${weeks} недели назад`;
      return `${weeks} недель назад`;
    }
    return `${weeks} həftə əvvəl`;
  }

  // Months ago
  if (diffInDays < 365) {
    const months = Math.floor(diffInDays / 30);
    if (isRu) {
      if (months === 1) return '1 месяц назад';
      if (months >= 2 && months <= 4) return `${months} месяца назад`;
      return `${months} месяцев назад`;
    }
    return `${months} ay əvvəl`;
  }

  return d.toLocaleDateString(isRu ? 'ru-RU' : 'az-AZ');
}

/**
 * Translates common Azerbaijani service description patterns in cabinet/invoices
 */
export function translateCabinetService(text: string, language: string): string {
  if (language !== 'ru') return text;

  let translated = text;

  // Promotion types
  translated = translated.replace(/Irəli çək xidməti/g, 'Услуга поднятия');
  translated = translated.replace(/VIP xidməti/g, 'VIP услуга');
  translated = translated.replace(/Premium xidməti/g, 'Premium услуга');

  // Limits
  translated = translated.replace(/Limitdən artıq elan yerləşdirilməsi/g, 'Размещение объявления сверх лимита');

  // Discounts
  translated = translated.replace(/Biznes Endirimi/g, 'Бизнес-скидка');

  // Entities
  translated = translated.replace(/\(Elan:/g, '(Объявление:');

  // Package names
  translated = translated.replace(/Mini paketi/g, 'Мини пакет');
  translated = translated.replace(/Standart paketi/g, 'Стандартный пакет');
  translated = translated.replace(/Premium paketi/g, 'Премиум пакет');
  translated = translated.replace(/Full paketi/g, 'Полный пакет');
  translated = translated.replace(/paketi/g, 'пакет');

  // Common phrases
  translated = translated.replace(/Razılaşma yolu ilə/g, 'По договоренности');

  return translated;
}

export function getDaysLeft(date: Date | string): number {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffInMs = d.getTime() - now.getTime();
  const diffInDays = Math.ceil(diffInMs / (1000 * 3600 * 24));
  return diffInDays > 0 ? diffInDays : 0;
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
}

export function generateSlug(text: string | null | undefined): string {
  if (!text) return '';
  const azMap: Record<string, string> = {
    'ə': 'e', 'ı': 'i', 'ö': 'o', 'ü': 'u', 'ç': 'c', 'ş': 's', 'ğ': 'g',
    'Ə': 'e', 'I': 'i', 'Ö': 'o', 'Ü': 'u', 'Ç': 'c', 'Ş': 's', 'Ğ': 'g'
  };

  return text
    .split('')
    .map(char => azMap[char] || char)
    .join('')
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/--+/g, '-')
    .trim();
}

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Get full frontend site URL dynamically
 */
export function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  }
  if (process.env.NODE_ENV === 'production') {
    return 'https://2el.az';
  }
  return 'http://localhost:3000';
}

/**
 * Get backend base URL dynamically
 */
export function getBackendUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/?$/, '');
  }
  if (process.env.NODE_ENV === 'production') {
    return 'https://api.2el.az';
  }
  return 'http://localhost:5156';
}

/**
 * Get full image URL from relative path
 */
export function getImageUrl(imagePath: string | undefined | null): string {
  // Handle missing, empty, or whitespace-only paths
  if (!imagePath || !imagePath.trim()) return '';

  // If already a full URL (including blobs), return as is
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://') || imagePath.startsWith('blob:')) {
    return imagePath;
  }

  const baseUrl = getBackendUrl();

  // Build normalized path (ensuring it starts with / and doesn't overlap)
  const cleanPath = imagePath.trim();
  const normalizedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;

  return `${baseUrl}${normalizedPath}`;
}

/**
 * Parse a price string into a number, handling dots and commas based on AZ/TR locale
 */
export function parseCurrency(value: string): number {
  if (!value) return 0;

  // Remove all non-digit and non-punctuation characters (like spaces, currency symbols)
  let sanitized = value.replace(/[^\d.,-]/g, '');

  // If it has both , and .
  if (sanitized.includes(',') && sanitized.includes('.')) {
    // Assume the last one is the decimal separator
    const commaIndex = sanitized.lastIndexOf(',');
    const dotIndex = sanitized.lastIndexOf('.');
    if (commaIndex > dotIndex) {
      // 800.000,50 -> 800000.50
      sanitized = sanitized.replace(/\./g, '').replace(',', '.');
    } else {
      // 800,000.50 -> 800000.50
      sanitized = sanitized.replace(/,/g, '');
    }
  } else if (sanitized.includes(',')) {
    // If only comma exists, check if it's thousands or decimal
    const parts = sanitized.split(',');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      // 800,000 -> 800000
      sanitized = sanitized.replace(/,/g, '');
    } else {
      // 800,50 -> 800.50
      sanitized = sanitized.replace(',', '.');
    }
  } else if (sanitized.includes('.')) {
    // If only dot exists, check if it's thousands or decimal
    const parts = sanitized.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      // 800.000 -> 800000
      sanitized = sanitized.replace(/\./g, '');
    }
    // Else it's 800.50 which is already fine for parseFloat
  }

  return parseFloat(sanitized) || 0;
}

/**
 * Declines an Azerbaijani noun to the accusative case (təsirli hal)
 * Standard categories matching Azerbaijani grammar:
 * - "Elektronika" -> "elektronikanı"
 * - "Nəqliyyat" -> "nəqliyyatı"
 * - "Daşınmaz əmlak" -> "daşınmaz əmlakı"
 * - "Ev və bağ üçün" -> "ev və bağ üçün məhsulları"
 * - "Ehtiyat hissələri və aksesuarlar (avto)" -> "ehtiyat hissələri və aksesuarları"
 * - "Şəxsi əşyalar" -> "şəxsi əşyaları"
 * - "Hobbi və asudə" -> "hobbi və asudə mallarını"
 * - "Uşaq aləmi" -> "uşaq aləmi məhsullarını"
 * - "Heyvanlar" -> "heyvanları"
 * - "Xidmətlər və biznes" -> "xidmətlər və biznes təkliflərini"
 * - "İş elanları" -> "iş elanlarını"
 * - "Məktəblilər üçün" -> "məktəbli ləvazimatlarını"
 * - "Mağazalar" -> "mağazaları"
 */
export function toAccusativeCaseAz(categoryName: string): string {
  if (!categoryName) return '';
  const clean = categoryName.trim().toLowerCase();

  // Custom exact mappings for standard categories on 2el.az
  const exactMappings: Record<string, string> = {
    'elektronika': 'elektronikanı',
    'neqliyyat': 'nəqliyyatı',
    'nəqliyyat': 'nəqliyyatı',
    'daşınmaz əmlak': 'daşınmaz əmlakı',
    'dasinmaz emlak': 'daşınmaz əmlakı',
    'ev və bağ üçün': 'ev və bağ üçün məhsulları',
    'ev ve bag ucun': 'ev və bağ üçün məhsulları',
    'ehtiyat hissələri və aksesuarlar (avto)': 'ehtiyat hissələri və aksesuarları',
    'ehtiyat hisseleri ve aksesuarlar (avto)': 'ehtiyat hissələri və aksesuarları',
    'şəxsi əşyalar': 'şəxsi əşyaları',
    'sexsi esyalar': 'şəxsi əşyaları',
    'hobbi və asudə': 'hobbi və asudə mallarını',
    'hobbi ve asude': 'hobbi və asudə mallarını',
    'uşaq aləmi': 'uşaq aləmi məhsullarını',
    'usaq alemi': 'uşaq aləmi məhsullarını',
    'heyvanlar': 'heyvanları',
    'xidmətlər və biznes': 'xidmətlər və biznes təkliflərini',
    'xidmetler ve biznes': 'xidmətlər və biznes təkliflərini',
    'iş elanları': 'iş elanlarını',
    'is elanlari': 'iş elanlarını',
    'məktəblilər üçün': 'məktəbli ləvazimatlarını',
    'mektebliler ucun': 'məktəbli ləvazimatlarını',
    'mağazalar': 'mağazaları',
    'magazalar': 'mağazaları'
  };

  if (exactMappings[clean]) {
    return exactMappings[clean];
  }

  // Fallback programmatic declension rule for simple Azerbaijani words
  // Accusative case endings: -ı, -i, -u, -ü (after consonants), -nı, -ni, -nu, -nü (after vowels)
  const vowels = ['a', 'ı', 'o', 'u', 'e', 'ə', 'i', 'ö', 'ü'];
  const backVowels = ['a', 'ı', 'o', 'u'];
  const frontUnroundedVowels = ['e', 'ə', 'i'];
  const frontRoundedVowels = ['ö', 'ü'];

  const lastChar = clean[clean.length - 1];
  const isLastVowel = vowels.includes(lastChar);

  // Find the last vowel in the word
  let lastVowel = '';
  for (let i = clean.length - 1; i >= 0; i--) {
    if (vowels.includes(clean[i])) {
      lastVowel = clean[i];
      break;
    }
  }

  if (!lastVowel) lastVowel = 'a'; // default fallback

  let suffix = '';
  if (backVowels.includes(lastVowel)) {
    suffix = isLastVowel ? 'nı' : 'ı';
  } else if (frontUnroundedVowels.includes(lastVowel)) {
    suffix = isLastVowel ? 'ni' : 'i';
  } else if (frontRoundedVowels.includes(lastVowel) || lastVowel === 'o' || lastVowel === 'u') {
    // rounded vowels
    if (lastVowel === 'ö' || lastVowel === 'ü') {
      suffix = isLastVowel ? 'nü' : 'ü';
    } else {
      suffix = isLastVowel ? 'nu' : 'u';
    }
  } else {
    suffix = isLastVowel ? 'nı' : 'ı';
  }

  return categoryName + suffix;
}

/**
 * Safely formats a number with standard comma thousands separator.
 * This guarantees 100% identical outputs on both Server (Node) and Client (Browser) environments,
 * completely preventing React SSR hydration mismatches.
 */
export function formatNumberSafe(num: number): string {
  if (num === null || num === undefined) return '';
  const parts = num.toString().split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

const TAP_AZ_ORDER = [
  'neqliyyat',
  'elektronika',
  'ev-ve-bag-ucun',
  'ehtiyat-hisseleri-ve-aksesuarlar-avto',
  'dasinmaz-emlak',
  'xidmetler-ve-biznes',
  'sexsi-esyalar',
  'hobbi-ve-asude',
  'meiset-texnikasi',
  'telefonlar',
  'usaq-alemi',
  'heyvanlar',
  'is-elanlari',
  'mektebliler-ucun',
  'magazalar'
];

const QUICK_MATCHES: Record<string, string> = {
  // IDs
  '2': 'neqliyyat',
  '1': 'elektronika',
  '3': 'ev-ve-bag-ucun',
  'transport_parts': 'ehtiyat-hisseleri-ve-aksesuarlar-avto',
  '4': 'dasinmaz-emlak',
  '5': 'xidmetler-ve-biznes',
  '6': 'sexsi-esyalar',
  '8': 'hobbi-ve-asude',
  'meiset-init': 'meiset-texnikasi',
  'telefonlar-init': 'telefonlar',
  '10': 'usaq-alemi',
  '11': 'heyvanlar',
  '12': 'is-elanlari',
  'kids_school': 'mektebliler-ucun',
  'magazalar-init': 'magazalar',

  // Slugs & Unique Names
  'transport': 'neqliyyat',
  'neqliyyat': 'neqliyyat',
  'electronics': 'elektronika',
  'elektronika': 'elektronika',
  'home-garden': 'ev-ve-bag-ucun',
  'ev-ve-bag-ucun': 'ev-ve-bag-ucun',
  'auto-parts': 'ehtiyat-hisseleri-ve-aksesuarlar-avto',
  'ehtiyat-hisseleri-ve-aksesuarlar-avto': 'ehtiyat-hisseleri-ve-aksesuarlar-avto',
  'ehtiyyat-hisseleri-ve-aksesuarlar-avto-cat': 'ehtiyat-hisseleri-ve-aksesuarlar-avto',
  'real-estate': 'dasinmaz-emlak',
  'dasinmaz-emlak': 'dasinmaz-emlak',
  'services': 'xidmetler-ve-biznes',
  'xidmetler-ve-biznes': 'xidmetler-ve-biznes',
  'personal': 'sexsi-esyalar',
  'sexsi-esyalar': 'sexsi-esyalar',
  'hobbies': 'hobbi-ve-asude',
  'hobbi-ve-asude': 'hobbi-ve-asude',
  'ev-ve-bag-ucun/meiset-texnikasi': 'meiset-texnikasi',
  'meiset-texnikasi': 'meiset-texnikasi',
  'elektronika/telefonlar': 'telefonlar',
  'telefonlar': 'telefonlar',
  'kids': 'usaq-alemi',
  'usaq-alemi': 'usaq-alemi',
  'animals': 'heyvanlar',
  'heyvanlar': 'heyvanlar',
  'jobs': 'is-elanlari',
  'is-elanlari': 'is-elanlari',
  'school': 'mektebliler-ucun',
  'mektebliler-ucun': 'mektebliler-ucun',
  'shops': 'magazalar',
  '/shops': 'magazalar',
  'magazalar': 'magazalar',

  // Unique translations / localized names
  'nəqliyyat': 'neqliyyat',
  'транспорт': 'neqliyyat',
  'электроника': 'elektronika',
  'ev və bağ üçün': 'ev-ve-bag-ucun',
  'для дома и сада': 'ev-ve-bag-ucun',
  'ehtiyat hissələri və aksesuarlar (avto)': 'ehtiyat-hisseleri-ve-aksesuarlar-avto',
  'ehtiyyat hissələri və aksesuarlar (avto)': 'ehtiyat-hisseleri-ve-aksesuarlar-avto',
  'запчасти и аксессуары': 'ehtiyat-hisseleri-ve-aksesuarlar-avto',
  'daşınmaz əmlak': 'dasinmaz-emlak',
  'недвижимость': 'dasinmaz-emlak',
  'xidmətlər və biznes': 'xidmetler-ve-biznes',
  'услуги и деловое сотрудничество': 'xidmetler-ve-biznes',
  'şəxsi əşyalar': 'sexsi-esyalar',
  'личные вещи': 'sexsi-esyalar',
  'hobbi və asudə': 'hobbi-ve-asude',
  'хобби и отдых': 'hobbi-ve-asude',
  'məişət texnikası': 'meiset-texnikasi',
  'бытовая техника': 'meiset-texnikasi',
  'uşaq aləmi': 'usaq-alemi',
  'детский мир': 'usaq-alemi',
  'животные': 'heyvanlar',
  'iş elanları': 'is-elanlari',
  'работа': 'is-elanlari',
  'məktəblilər üçün': 'mektebliler-ucun',
  'для школьников': 'mektebliler-ucun',
  'магазины': 'magazalar'
};

export function getCategorySortOrder(cat: any): number {
  if (!cat) return 999;

  // 1. Match by ID
  const idStr = String(cat.id || '').toLowerCase();
  let key = QUICK_MATCHES[idStr];
  if (key) {
    const idx = TAP_AZ_ORDER.indexOf(key);
    if (idx !== -1) return idx;
  }

  // 2. Match by Slug
  const slugStr = String(cat.slug || '').toLowerCase();
  const cleanSlug = slugStr.startsWith('/') ? slugStr.substring(1) : slugStr;
  key = QUICK_MATCHES[cleanSlug] || QUICK_MATCHES[slugStr];
  if (key) {
    const idx = TAP_AZ_ORDER.indexOf(key);
    if (idx !== -1) return idx;
  }

  // 3. Match by Name
  const nameStr = String(cat.name || '').trim().toLowerCase();
  key = QUICK_MATCHES[nameStr];
  if (key) {
    const idx = TAP_AZ_ORDER.indexOf(key);
    if (idx !== -1) return idx;
  }

  // 4. Includes Fallback for safety
  if (nameStr.includes('telefonlar') || nameStr.includes('telefony') || nameStr.includes('телефоны')) return 9;
  if (nameStr.includes('məişət') || nameStr.includes('meiset') || nameStr.includes('бытовая')) return 8;
  if (nameStr.includes('ehtiyat') || nameStr.includes('ehtiyyat') || nameStr.includes('запчаст')) return 3;

  return 999;
}

/**
 * Extracts 10-digit local Azerbaijani phone number starting with 0 (e.g. "0556548514"),
 * or returns null if the input doesn't match a standard 9/10/12-digit AZ format.
 */
function extractAzLocalDigits(phone?: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('994') && digits.length === 12) {
    return '0' + digits.slice(3);
  }
  if (digits.length === 9 && !digits.startsWith('0')) {
    return '0' + digits;
  }
  if (digits.length === 10 && digits.startsWith('0')) {
    return digits;
  }
  return null;
}

/**
 * Formats an Azerbaijani phone number in tap.az style: (055) 654-85-14
 */
export function formatAzPhoneDisplay(phone?: string | null): string {
  if (!phone) return '';
  const local = extractAzLocalDigits(phone);
  if (local) {
    return `(${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6, 8)}-${local.slice(8, 10)}`;
  }
  return phone;
}

/**
 * Formats an Azerbaijani phone number in masked tap.az style: (055) ***-**-**
 */
export function formatAzPhoneMasked(phone?: string | null): string {
  if (!phone) return '';
  const local = extractAzLocalDigits(phone);
  if (local) {
    return `(${local.slice(0, 3)}) ***-**-**`;
  }
  return phone.replace(/(\+994|0)(\d{2})(\d{3})(\d{2})(\d{2})/, '(0$2) ***-**-**');
}

/**
 * Live input mask for Azerbaijani phone numbers: (0XX) XXX-XX-XX
 * Handles typing, pasting (+994..., 994..., 055..., 55...), and smooth backspacing.
 */
export function formatAzPhoneInput(value: string): string {
  if (!value) return '';
  let digits = value.replace(/\D/g, '');
  if (!digits) return '';

  if (digits.startsWith('994') && digits.length > 9) {
    digits = '0' + digits.slice(3);
  }
  if (!digits.startsWith('0')) {
    digits = '0' + digits;
  }
  digits = digits.slice(0, 10);

  if (digits.length <= 3) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  if (digits.length <= 8) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 8)}-${digits.slice(8, 10)}`;
}

/**
 * Normalizes a formatted phone number back to canonical +994XXXXXXXXX for API submission.
 */
export function normalizeAzPhoneForSubmit(phone: string): string {
  const local = extractAzLocalDigits(phone);
  if (local) {
    return `+994${local.slice(1)}`;
  }
  return phone.trim();
}

/**
 * Formats a phone number for tel: links (+994XXXXXXXXX).
 */
export function formatAzPhoneForTel(phone?: string | null): string {
  if (!phone) return '';
  const local = extractAzLocalDigits(phone);
  if (local) {
    return `+994${local.slice(1)}`;
  }
  return phone.replace(/\s+/g, '');
}

/**
 * Formats a phone number for WhatsApp wa.me links (994XXXXXXXXX).
 */
export function formatAzPhoneForWhatsApp(phone?: string | null): string {
  if (!phone) return '';
  const local = extractAzLocalDigits(phone);
  if (local) {
    return `994${local.slice(1)}`;
  }
  return phone.replace(/\D/g, '');
}
