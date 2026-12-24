/**
 * Multi-Source Government Job Crawler (Production-Hardened)
 *
 * Sources: SarkariResult.com + GovtJobsAlert.in + IndGovtJobs.in
 *
 * Features:
 * - HTTP/HTTPS client with timeouts, redirect following (301/302/307/308),
 *   gzip/deflate/brotli decompression, and retry with exponential backoff.
 * - Strict date, fee, age, URL, and HTML-entity parsers with zero Math.random() data.
 * - Schema validation for every record before saving.
 * - Versioned, TTL-backed detail cache (never clobbers fresh listing metadata).
 * - Non-job / static / legal / hub page filter.
 * - Status-aware deduplication (preserves Online Form alongside Admit Card & Result).
 * - Atomic writes (temp file + rename) and anti-wipe safety guard.
 * - Safe CLI flags: --dry-run, --no-cache, --refresh-cache, --limit=N, --force, --validate-only.
 * - Pure helpers exported for automated testing (`npm run test:crawler`).
 *
 * Run: npm run crawl
 */
const http = require('http');
const https = require('https');
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const CACHE_SCHEMA_VERSION = 2;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_NON_LATEST_AGE_DAYS = 120; // auto-prune stale results/admit cards/answer keys older than 120d
const DEFAULT_TIMEOUT_MS = 12000;
const DEFAULT_RETRIES = 2;
const DEFAULT_BACKOFF_MS = 500;
const MAX_REDIRECTS = 5;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024; // 8 MB safety cap
const DETAIL_CONCURRENCY = 5;
const DETAIL_POLITE_DELAY_MS = 200;
const MIN_VALID_JOBS_TO_WRITE = 10;
const MIN_RATIO_OF_EXISTING = 0.25;

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const DATA_DIR = path.join(__dirname, '..', 'data');
const CACHE_PATH = path.join(DATA_DIR, 'crawled_cache.json');
const JSON_PATH = path.join(DATA_DIR, 'jobs.json');
const TS_PATH = path.join(DATA_DIR, 'jobs.ts');

const ALLOWED_CATEGORIES = new Set([
  'SSC',
  'UPSC',
  'Railway',
  'Banking',
  'Police',
  'Teaching',
  'Defence',
  'State',
]);

const ALLOWED_STATUSES = new Set(['latest', 'results', 'admit_card', 'answer_key']);

const NON_JOB_SLUG_PATTERNS = [
  /terms-and-conditions/,
  /privacy-policy/,
  /disclaimer/,
  /about-us/,
  /contact-us|contactus/,
  /sitemap/,
  /scholarship/,
  /admission/,
  /syllabus/,
  /yojana/,
  /exam-calendar/,
  /age-calculator/,
  /^advertise$/,
  /^editorial-policy$/,
  /^correction-policy$/,
  /photo-resizer|signature-resizer|typing-test|resume-maker/,
  /^previous-papers?$/,
  /^important$/,
  /^certificate$/,
  /^outsourcing$/,
  /^upsssc$/,
  /^mprojgar$/,
  /^indian-air-force$/,
  /^it-fresher-jobs$/,
  /^10th-12th-pass-govt-jobs$/,
  /^pg-jobs-\d+-govt-sector$/,
  /^government-jobs-in-/,
  /-govt-jobs$/,
  /admit-card-download/,
  /\.pdf$/i,
];

const NON_JOB_TITLE_PATTERNS = [
  /\bscholarship\b/i,
  /\badmission\b/i,
  /\bsyllabus\b/i,
  /\byojana\b/i,
  /\bterms and conditions\b/i,
  /\bprivacy policy\b/i,
  /\bdisclaimer\b/i,
  /\bcontact us\b/i,
  /\babout us\b/i,
  /\bprevious papers?\b/i,
  /^important links?$/i,
  /^certificate verification$/i,
];

// ─── HTTP Client (timeout + redirects + compression + retry/backoff) ───────────

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createDecompressStream(contentEncoding) {
  const enc = String(contentEncoding || '').toLowerCase().trim();
  if (enc === 'gzip') return zlib.createGunzip();
  if (enc === 'deflate') return zlib.createInflate();
  if (enc === 'br' && typeof zlib.createBrotliDecompress === 'function') {
    return zlib.createBrotliDecompress();
  }
  return null;
}

function fetchOnce(url, timeoutMs, redirectsLeft) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch (err) {
      reject(new Error(`Invalid URL: ${url}`));
      return;
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      reject(new Error(`Unsupported protocol: ${parsed.protocol}`));
      return;
    }

    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get(
      parsed,
      {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-IN,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
        },
        timeout: timeoutMs,
      },
      (res) => {
        const status = res.statusCode || 0;

        // Follow redirects cleanly
        if ([301, 302, 303, 307, 308].includes(status) && res.headers.location) {
          res.resume();
          if (redirectsLeft <= 0) {
            reject(new Error(`Too many redirects for ${url}`));
            return;
          }
          const nextUrl = resolveUrl(res.headers.location, url);
          if (!nextUrl) {
            reject(new Error(`Invalid redirect location: ${res.headers.location}`));
            return;
          }
          fetchOnce(nextUrl, timeoutMs, redirectsLeft - 1).then(resolve, reject);
          return;
        }

        if (status < 200 || status >= 300) {
          res.resume();
          const err = new Error(`HTTP Status ${status} for ${url}`);
          err.statusCode = status;
          reject(err);
          return;
        }

        const chunks = [];
        let totalBytes = 0;
        const decompressor = createDecompressStream(res.headers['content-encoding']);
        const stream = decompressor ? res.pipe(decompressor) : res;

        stream.on('data', (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            req.destroy(new Error(`Response exceeded ${MAX_RESPONSE_BYTES} bytes for ${url}`));
            return;
          }
          chunks.push(chunk);
        });

        stream.on('end', () => {
          resolve(Buffer.concat(chunks).toString('utf8'));
        });

        stream.on('error', reject);
        res.on('error', reject);
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Request timeout after ${timeoutMs}ms for ${url}`));
    });
    req.on('error', reject);
  });
}

async function fetchPage(url, options = {}) {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const retries = options.retries ?? DEFAULT_RETRIES;
  const backoffMs = options.backoffMs ?? DEFAULT_BACKOFF_MS;
  const maxRedirects = options.maxRedirects ?? MAX_REDIRECTS;

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetchOnce(url, timeoutMs, maxRedirects);
    } catch (err) {
      lastError = err;
      const status = err.statusCode;
      // Do not retry permanent 4xx errors (except 429 rate-limit)
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < retries) {
        const delay = backoffMs * Math.pow(2, attempt);
        await sleep(delay);
      }
    }
  }
  throw lastError;
}

// ─── Text, URL, Date, Fee, Age Helpers ──────────────────────────────────────────

function decodeEntities(text) {
  return String(text || '')
    .replace(/&#038;|&amp;/g, '&')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&#8217;|&rsquo;|&#8216;|&lsquo;/g, "'")
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = parseInt(code, 10);
      return n >= 32 && n <= 126 ? String.fromCharCode(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return n >= 32 && n <= 126 ? String.fromCharCode(n) : '';
    })
    .replace(/^(?:NewsTrending|News|Trending)\s*/i, '')
    .replace(/^[▶►▸•\-\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<[^>]*>/g, ' '));
}

function resolveUrl(href, baseUrl) {
  if (!href) return null;
  const trimmed = String(href).trim();
  if (!trimmed || trimmed.startsWith('#') || /^(?:javascript|mailto|tel|data):/i.test(trimmed)) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

function getCategory(text) {
  const t = decodeEntities(text).toLowerCase();

  // Check specific sectors first so generic terms (e.g., "apprentice", "officer") don't misclassify
  if (
    /\b(teacher|teaching|tet|tgt|pgt|professor|proffesor|lecturer|school|d\.el\.ed|ctet|htet|jhtet|ugc\s*net|csir\s*net)\b/i.test(
      t
    )
  ) {
    return 'Teaching';
  }

  if (
    /\b(defence|defense|army|navy|air\s*force|airforce|military|nda|cds|agniveer|agniveervayu|havildar|jco|coast\s*guard|afcat)\b/i.test(
      t
    )
  ) {
    return 'Defence';
  }

  if (
    /\b(police|constable|sub\s*inspector|si|daroga|bsf|crpf|cisf|itbp)\b/i.test(t) ||
    (/\bssb\b/i.test(t) && !/\bdsssb\b/i.test(t))
  ) {
    return 'Police';
  }

  if (
    (/\bssc\b/i.test(t) && !/\b(upsssc|hssc|bssc|ossc|jssc|kssc|uksssc)\b/i.test(t)) ||
    /\bstaff\s+selection\b/i.test(t)
  ) {
    return 'SSC';
  }

  if (/\b(upsc|union\s+public\s+service)\b/i.test(t)) {
    return 'UPSC';
  }

  if (/\b(railway|railways|rrb|rrc|ntpc|alp|loco\s*pilot)\b/i.test(t)) {
    return 'Railway';
  }

  if (/\b(bank|banking|ibps|sbi|rbi|lic|nabard|insurance|po|clerk)\b/i.test(t)) {
    return 'Banking';
  }

  return 'State';
}

function getStatus(text) {
  const t = decodeEntities(text).toLowerCase();
  if (/\b(answer\s*key|answerkey|key\s*paper|response\s*sheet|omr\s*sheet)\b/i.test(t)) {
    return 'answer_key';
  }
  if (/\b(admit\s*card|exam\s*city|hall\s*ticket|call\s*letter|exam\s*date)\b/i.test(t)) {
    return 'admit_card';
  }
  if (/\b(result|results|score\s*card|marks?\s*out|merit\s*list|cut[-\s]?off|shortlisted)\b/i.test(t)) {
    return 'results';
  }
  return 'latest';
}

function getDepartmentShort(dept) {
  const words = decodeEntities(dept).split(/\s+/).filter(Boolean);
  const acronyms = words.filter((w) => /^[A-Z]{2,10}$/.test(w));
  return acronyms.length > 0 ? acronyms.slice(0, 3).join(' ') : words.slice(0, 2).join(' ');
}

function getQualification(text) {
  const t = decodeEntities(text).toLowerCase();
  if (/\b(technician|iti)\b/i.test(t)) return '10th Pass with ITI Certificate';
  if (/\b(ldc|stenographer|chsl|constable|agniveer)\b/i.test(t)) return '10+2 / Intermediate Pass';
  if (/\b(teacher|lecturer|professor|proffesor|tet|ctet|ugc\s*net)\b/i.test(t)) {
    return 'B.Ed / D.El.Ed / Graduate in Education';
  }
  if (/\b(engineer|je|junior\s*engineer)\b/i.test(t)) return 'Diploma / B.E. / B.Tech in Engineering';
  if (/\b(nursing|medical|doctor|gnm|mbbs)\b/i.test(t)) return 'B.Sc Nursing / GNM / MBBS';
  if (/\b(officer|grade\s*b|aao|po|manager)\b/i.test(t)) return 'Graduate Degree (Any Stream)';
  return '10th / 12th / Graduation as per post';
}

function isPlausibleDate(d) {
  if (!d || isNaN(d.getTime())) return false;
  const y = d.getUTCFullYear();
  return y >= 2000 && y <= 2100;
}

const MONTHS_FULL = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
];
const MONTHS_SHORT = [
  'jan', 'feb', 'mar', 'apr', 'may', 'jun',
  'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
];

function buildValidUtcDate(year, monthIndex, day) {
  if (year < 2000 || year > 2100) return null;
  if (monthIndex < 0 || monthIndex > 11) return null;
  if (day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, monthIndex, day));
  // Guard against JS rolling e.g. 31 Feb -> 3 Mar
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== monthIndex ||
    d.getUTCDate() !== day
  ) {
    return null;
  }
  return d.toISOString();
}

function lookupMonth(name) {
  const m = String(name || '').toLowerCase().replace(/\.$/, '').trim();
  const idx = MONTHS_FULL.indexOf(m);
  if (idx !== -1) return idx;
  return MONTHS_SHORT.indexOf(m);
}

/**
 * Strictly parses recognizable calendar dates with 4-digit years (2000–2100).
 * Rejects bare numbers, rupee amounts, and impossible dates like 31 Feb.
 */
function parseDate(dateStr) {
  if (!dateStr) return null;
  const clean = stripTags(dateStr);
  if (!clean) return null;

  // ISO YYYY-MM-DD
  const isoM = clean.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoM) {
    return buildValidUtcDate(parseInt(isoM[1], 10), parseInt(isoM[2], 10) - 1, parseInt(isoM[3], 10));
  }

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY
  const dmyM = clean.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](20\d{2})\b/);
  if (dmyM) {
    return buildValidUtcDate(parseInt(dmyM[3], 10), parseInt(dmyM[2], 10) - 1, parseInt(dmyM[1], 10));
  }

  // 12 July 2026 / 12 Jul 2026
  const textDmyM = clean.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+)\.?,?\s+(20\d{2})\b/i);
  if (textDmyM) {
    const month = lookupMonth(textDmyM[2]);
    if (month !== -1) {
      return buildValidUtcDate(parseInt(textDmyM[3], 10), month, parseInt(textDmyM[1], 10));
    }
  }

  // July 12, 2026 / Jul 12 2026
  const textMdyM = clean.match(/\b([A-Za-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/i);
  if (textMdyM) {
    const month = lookupMonth(textMdyM[1]);
    if (month !== -1) {
      return buildValidUtcDate(parseInt(textMdyM[3], 10), month, parseInt(textMdyM[2], 10));
    }
  }

  return null;
}

/**
 * Extracts the FIRST valid rupee fee amount without concatenating multiple figures.
 * Examples: "₹500 / ₹250" -> 500, "Rs. 1,000/-" -> 1000, "Nil / Free" -> 0.
 */
function parseFeeAmount(rawVal) {
  const clean = stripTags(rawVal).toLowerCase();
  if (!clean) return null;
  if (/\b(nil|free|exempted|no\s+fee|zero)\b/.test(clean) && !/[1-9]/.test(clean)) {
    return 0;
  }
  const numM = clean.match(/(?:₹|rs\.?|inr)?\s*(\d{1,2},\d{3}|\d{1,5})\b/);
  if (!numM) return null;
  const parsed = parseInt(numM[1].replace(/,/g, ''), 10);
  if (isNaN(parsed) || parsed < 0 || parsed > 50000) return null;
  return parsed;
}

/**
 * Parses common Indian recruitment age limits:
 * "18 to 27 Years", "18-32 yrs", "Minimum 21 Years, Maximum 35 Years", "Not exceeding 30 years".
 */
function parseAgeRange(rawVal) {
  const clean = stripTags(rawVal);
  if (!clean) return { min: null, max: null };

  const rangeM = clean.match(/\b(1[5-9]|2\d|3\d)\s*(?:to|–|-|—)\s*(2\d|3\d|4\d|5\d|6\d)\b/i);
  if (rangeM) {
    return {
      min: parseInt(rangeM[1], 10),
      max: parseInt(rangeM[2], 10),
    };
  }

  const minM = clean.match(/(?:min|minimum|least|above)\s*(?:age)?\s*[:\-]?\s*(\d{2})\b/i);
  const maxM = clean.match(/(?:max|maximum|not\s+exceeding|up\s*to)\s*(?:age)?\s*[:\-]?\s*(\d{2})\b/i);
  return {
    min: minM ? parseInt(minM[1], 10) : null,
    max: maxM ? parseInt(maxM[1], 10) : null,
  };
}

function makeDates(lastDateStr) {
  const today = new Date();
  let lastDate = null;
  if (lastDateStr) {
    const year = /\b20\d{2}\b/.test(lastDateStr) ? '' : ` ${today.getUTCFullYear()}`;
    const iso = parseDate(`${lastDateStr}${year}`);
    if (iso) lastDate = new Date(iso);
  }
  if (!isPlausibleDate(lastDate)) {
    lastDate = new Date(today.getTime() + 14 * 86400000);
  }
  const notif = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  return { lastDate: lastDate.toISOString(), notif: notif.toISOString() };
}

function makeJob({
  id,
  title,
  department,
  totalPosts,
  lastDateStr,
  salary,
  status,
  applyLink,
  category,
}) {
  const cleanTitle = decodeEntities(title);
  const dept =
    decodeEntities(department) ||
    cleanTitle
      .split(/recruitment|online form|apply|result|admit card|answer key/i)[0]
      .trim()
      .replace(/[^A-Za-z0-9\s&()/-]/g, '')
      .replace(/\b20\d{2}\b/g, '')
      .replace(/\s+/g, ' ')
      .trim() ||
    'Central Govt';
  const { lastDate, notif } = makeDates(lastDateStr);
  const cat = ALLOWED_CATEGORIES.has(category) ? category : getCategory(cleanTitle);
  const finalStatus = ALLOWED_STATUSES.has(status) ? status : getStatus(cleanTitle);
  const qual = getQualification(cleanTitle);
  const today = new Date();

  return {
    id,
    title: cleanTitle,
    department: dept,
    departmentShort: getDepartmentShort(dept),
    category: cat,
    totalPosts: typeof totalPosts === 'number' && totalPosts > 0 ? totalPosts : 0,
    lastDate,
    notificationDate: notif,
    applicationStartDate: notif,
    applicationEndDate: lastDate,
    ageLimit: { min: 18, max: cat === 'Defence' ? 22 : 35, relaxation: 'As per government rules' },
    qualification: qual,
    applicationFee: { general: 0, sc_st: 0, female: 0 },
    applyLink,
    notificationLink: applyLink,
    status: finalStatus,
    isNew: today.getTime() - new Date(notif).getTime() < 3 * 86400000,
    isUrgent:
      new Date(lastDate).getTime() - today.getTime() < 3 * 86400000 &&
      new Date(lastDate).getTime() - today.getTime() > 0,
    description: `Government recruitment notification for ${cleanTitle}. Check eligibility, age limit, salary, application fee, and how to apply on the official portal.`,
    howToApply: [
      'Click "Apply Online" to visit the official recruitment page.',
      'Read the detailed notification / advertisement carefully.',
      'Register with your email and phone number on the official portal.',
      'Fill in personal, educational, and experience details.',
      'Upload photo, signature and required documents.',
      'Pay the application fee (if applicable) and submit.',
      'Download and save the confirmation / printout.',
    ],
    importantDates: [
      { label: 'Notification Released', date: notif },
      { label: 'Application Start Date', date: notif },
      { label: 'Last Date to Apply', date: lastDate },
    ],
    salary: salary ? decodeEntities(salary) : undefined,
    location: 'All India',
  };
}

// ─── Source Scrapers ────────────────────────────────────────────────────────────

function isNonJobEntry(job) {
  const idLower = String(job.id || '').toLowerCase().trim();
  const titleLower = decodeEntities(job.title).toLowerCase();
  if (!idLower || titleLower.length < 5) return true;
  if (NON_JOB_SLUG_PATTERNS.some((rx) => rx.test(idLower))) return true;
  if (NON_JOB_TITLE_PATTERNS.some((rx) => rx.test(titleLower))) return true;
  return false;
}

async function crawlSarkariResult() {
  const baseUrl = 'https://www.sarkariresult.com/';
  console.log('  Fetching SarkariResult.com...');
  const html = await fetchPage(baseUrl);
  console.log(`  Fetched ${html.length} bytes`);
  const jobs = [];
  const seen = new Set();
  const linkRx = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = linkRx.exec(html)) !== null) {
    const resolved = resolveUrl(m[1], baseUrl);
    if (!resolved) continue;
    const rawText = stripTags(m[2]);
    if (!rawText || rawText.length < 5 || rawText.toLowerCase() === 'view more') continue;
    const hrefLower = resolved.toLowerCase();
    const isSameSite =
      hrefLower.startsWith('https://www.sarkariresult.com/') ||
      hrefLower.startsWith('https://sarkariresult.com/');
    if (!isSameSite || resolved === baseUrl || resolved === 'https://sarkariresult.com/') continue;
    if (
      /\/(latestjob|admitcard|result|answerkey|answer-key|admission|syllabus|scholarship|contactus|about-us|disclaimer|privacy-policy|terms-and-conditions)\/?/i.test(
        hrefLower
      ) ||
      /(delhi-dsssb|sscall|ibpsall|upscall|tetall|policeall|railwayall|admit-card-download|\/result-)/i.test(
        hrefLower
      ) ||
      /\/(delhi|up|bihar|mp)\/$/i.test(hrefLower)
    ) {
      continue;
    }

    const id = resolved.split('/').filter(Boolean).pop() || '';
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const status = getStatus(rawText);
    const postsM = rawText.match(/(\d[\d,]*)\s*(?:post|posts|vacancy|vacancies)/i);
    const totalPosts = postsM ? parseInt(postsM[1].replace(/,/g, ''), 10) : 0;
    const job = makeJob({ id, title: rawText, totalPosts, status, applyLink: resolved });
    if (!isNonJobEntry(job)) jobs.push(job);
  }
  console.log(`  SarkariResult: ${jobs.length} jobs`);
  return jobs;
}

async function crawlGovtJobsAlert() {
  const baseUrl = 'https://govtjobsalert.in/';
  console.log('  Fetching govtjobsalert.in...');
  const html = await fetchPage(baseUrl);
  console.log(`  Fetched ${html.length} bytes`);
  const jobs = [];
  const seen = new Set();
  const SKIP_SUFFIXES = [
    '/govt-jobs/', '/upsc-jobs/', '/ssc-jobs/', '/railway-jobs/', '/banking-jobs/',
    '/defence-jobs/', '/other-govt-jobs/', '/teaching-faculty-govt-jobs/', '/psu-jobs/',
    '/results/', '/admit-cards/', '/answer-keys/', '/contact-us/', '/privacy-policy/',
    '/disclaimer/', '/about-us/', '/sitemap/', '/page/',
  ];
  const linkRx = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = linkRx.exec(html)) !== null) {
    const resolved = resolveUrl(m[1], baseUrl);
    if (!resolved || !resolved.startsWith(baseUrl) || resolved === baseUrl) continue;
    if (SKIP_SUFFIXES.some((s) => resolved.endsWith(s))) continue;

    const rawText = stripTags(m[2]);
    if (rawText.length < 15) continue;
    const slug = resolved.split('/').filter(Boolean).pop() || '';
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);

    const status = /^result\b/i.test(rawText)
      ? 'results'
      : /^admit card\b/i.test(rawText)
      ? 'admit_card'
      : /^answer key\b/i.test(rawText)
      ? 'answer_key'
      : getStatus(rawText);

    const ldM = rawText.match(/Last Date:\s*([0-9]{1,2}\s+[A-Za-z]+(?:\s+20\d{2})?)/i);
    const lastDateStr = ldM ? ldM[1] : null;

    const vacM = rawText.match(/Vacancy:\s*([\d,]+)/i);
    const totalPosts = vacM ? parseInt(vacM[1].replace(/,/g, ''), 10) : 0;

    const orgM = rawText.match(/Org:\s*([A-Za-z]+)/i);
    const orgText = orgM ? orgM[1].toLowerCase() : '';
    const ORG_MAP = {
      railway: 'Railway',
      banking: 'Banking',
      ssc: 'SSC',
      upsc: 'UPSC',
      defence: 'Defence',
      police: 'Police',
      teaching: 'Teaching',
    };

    let title = decodeEntities(
      rawText
        .replace(/^(Job Post|Result|Admit Card|Answer Key)(Trending)?/i, '')
        .replace(ldM ? `Last Date: ${ldM[1]}` : '', '')
        .split(/(?:State:|Org:|Vacancy:|Updated on)/i)[0]
    );

    const salM = title.match(/(₹[\d,]+(?:\s*[–-]\s*₹?[\d,]+)?(?:\s*\/?\s*PM|Per Month)?)/i);
    const salary = salM ? salM[1].trim() : undefined;
    if (salary) title = title.replace(salary, '').replace(/,\s*$/, '').trim();
    title = title.replace(/,?\s*Salary\s*$/i, '').trim();

    if (title.length < 5) continue;

    // Derive category from explicit Org only when title doesn't signal a more specific sector (e.g. Navy)
    const category = getCategory(title) !== 'State' ? getCategory(title) : ORG_MAP[orgText] || 'State';
    const job = makeJob({
      id: slug,
      title,
      totalPosts,
      lastDateStr,
      salary,
      status,
      applyLink: resolved,
      category,
    });
    if (!isNonJobEntry(job)) jobs.push(job);
  }
  console.log(`  GovtJobsAlert: ${jobs.length} jobs`);
  return jobs;
}

async function crawlIndGovtJobs() {
  const baseUrl = 'https://www.indgovtjobs.in/';
  console.log('  Fetching indgovtjobs.in...');
  const html = await fetchPage(baseUrl);
  console.log(`  Fetched ${html.length} bytes`);
  const jobs = [];
  const seen = new Set();
  const currentYear = new Date().getUTCFullYear();
  const minYear = currentYear - 1;
  const maxYear = currentYear + 1;

  // Match real recent post URLs (e.g. /2026/11/asrb-ta-sta-recruitment.html)
  // while skipping old 2013-2019 evergreen hub/category pages.
  const linkRx =
    /<a\s+[^>]*href=['"](https?:\/\/(?:www\.)?indgovtjobs\.in\/(20\d{2})\/\d{2}\/[^'"]+\.html)['"][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = linkRx.exec(html)) !== null) {
    const resolved = resolveUrl(m[1], baseUrl);
    const postYear = parseInt(m[2], 10);
    if (!resolved || postYear < minYear || postYear > maxYear) continue;
    if (resolved.includes('/p/')) continue;

    const rawText = stripTags(m[3]);
    if (rawText.length < 15) continue;

    const slug = resolved.split('/').filter(Boolean).pop().replace(/\.html$/i, '');
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);

    const postsM = rawText.match(/(\d[\d,]*)\s*(?:post|posts|vacancy|vacancies)/i);
    const totalPosts = postsM ? parseInt(postsM[1].replace(/,/g, ''), 10) : 0;

    const ldM = rawText.match(/Last\s*Date[:\s]*([0-9]{1,2}[\/\-\.][0-9]{1,2}[\/\-\.]20\d{2}|[0-9]{1,2}\s+[A-Za-z]+(?:\s+20\d{2})?)/i);
    const lastDateStr = ldM ? ldM[1] : null;

    const cleanTitle = rawText.split(/\s*\|\s*Last\s*Date/i)[0].trim();
    const status = getStatus(cleanTitle);
    const job = makeJob({
      id: slug,
      title: cleanTitle,
      totalPosts,
      lastDateStr,
      status,
      applyLink: resolved,
      category: getCategory(cleanTitle),
    });
    if (!isNonJobEntry(job)) jobs.push(job);
  }
  console.log(`  IndGovtJobs: ${jobs.length} jobs`);
  return jobs;
}

// ─── Detail Page Parser ─────────────────────────────────────────────────────────

const DATE_ROW_LABEL_RX =
  /\b(date|start|begin|opening|closing|last\s*date|deadline|exam|admit|result|fee\s*payment|correction|notification\s*(?:date|released))\b/i;
const FEE_ROW_IGNORE_AS_DATE_RX = /\b(candidate|transgender|female|male|sc\s*\/\s*st|obc|ews|fee|pay|rs\.?|amount|refund)\b/i;

function parseDetailPage(html, url, title, existingJob) {
  const parsed = {
    qualification: existingJob.qualification,
    totalPosts: existingJob.totalPosts,
    lastDate: existingJob.lastDate,
    notificationDate: existingJob.notificationDate,
    applicationStartDate: existingJob.applicationStartDate,
    applicationEndDate: existingJob.applicationEndDate,
    ageLimit: { ...existingJob.ageLimit },
    applicationFee: { ...existingJob.applicationFee },
    applyLink: existingJob.applyLink,
    notificationLink: existingJob.notificationLink || existingJob.applyLink,
    importantDates: [...existingJob.importantDates],
    salary: existingJob.salary,
    description: existingJob.description,
  };

  try {
    let mainContent = html;
    const articleM = html.match(/<article[\s\S]*?>([\s\S]*?)<\/article>/i);
    if (articleM) {
      mainContent = articleM[1];
    } else {
      const tableM = html.match(/<table[\s\S]*?>([\s\S]*?)<\/table>/i);
      if (tableM) mainContent = tableM[1];
    }

    // 1. Extract PDF notification and Apply Online links (resolving relative URLs)
    let foundPdf = false;
    let foundApply = false;
    const linkRx = /<a\s+([^>]*?)\bhref=["']([^"']+)["']([^>]*?)>([\s\S]*?)<\/a>/gi;
    let lm;
    while ((lm = linkRx.exec(mainContent)) !== null) {
      const attrs = (lm[1] + ' ' + lm[3]).toLowerCase();
      const resolved = resolveUrl(lm[2], url);
      if (!resolved) continue;
      const innerText = stripTags(lm[4]).toLowerCase();

      const isPdf =
        /\.pdf(?:$|\?)/i.test(resolved) ||
        resolved.includes('files.govtjobsalert.in') ||
        resolved.includes('drive.google.com/file');
      const isNotificationText =
        /\b(notification|brochure|advertisement|pdf|notice)\b/i.test(innerText) ||
        /\b(notification|brochure)\b/i.test(attrs);

      if ((isPdf || isNotificationText) && !foundPdf) {
        parsed.notificationLink = resolved;
        foundPdf = true;
      }

      const isApplyText =
        /\b(apply\s*online|apply\s*link|online\s*registration)\b/i.test(innerText) ||
        attrs.includes('apply');
      if (isApplyText && !foundApply && !isPdf) {
        parsed.applyLink = resolved;
        foundApply = true;
      }
    }

    // 2. Parse HTML tables
    const importantDates = [];
    let tableEndDate = null;
    let tableStartDate = null;

    const trRx = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let trm;
    while ((trm = trRx.exec(mainContent)) !== null) {
      const cells = [];
      const tdRx = /<(?:td|th)[^>]*>([\s\S]*?)<\/(?:td|th)>/gi;
      let tdm;
      while ((tdm = tdRx.exec(trm[1])) !== null) {
        cells.push(stripTags(tdm[1]));
      }
      if (cells.length < 2) continue;
      const label = cells[0];
      const val = cells[1];
      const cleanLabel = label.toLowerCase();

      if (DATE_ROW_LABEL_RX.test(cleanLabel) && !FEE_ROW_IGNORE_AS_DATE_RX.test(cleanLabel)) {
        const isoDate = parseDate(val);
        if (isoDate) {
          importantDates.push({ label, date: isoDate });
          if (/\b(last\s*date|closing|deadline|end\s*date)\b/i.test(cleanLabel)) {
            tableEndDate = isoDate;
          }
          if (/\b(start|begin|opening|notification)\b/i.test(cleanLabel)) {
            tableStartDate = isoDate;
          }
        }
      }

      if (/\b(total\s*vacanc|vacancies|total\s*posts?|no\.\s*of\s*posts?)\b/i.test(cleanLabel)) {
        const numM = val.replace(/,/g, '').match(/\b(\d{1,7})\b/);
        if (numM) {
          const num = parseInt(numM[1], 10);
          if (num > 0 && num < 500000) parsed.totalPosts = num;
        }
      }

      if (/\b(qualification|eligibility|education|edu)\b/i.test(cleanLabel) && val.length >= 3) {
        parsed.qualification = val;
      }

      if (/\bfee\b/i.test(cleanLabel)) {
        const feeVal = parseFeeAmount(val);
        if (feeVal !== null) {
          parsed.applicationFee.general = feeVal;
          // If second rupee amount exists (e.g. "₹500 / ₹250"), capture it as SC/ST
          const multi = val.match(/(?:₹|rs\.?|inr)\s*(\d[\d,]*)\s*(?:\/|,|and|-)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)/i);
          if (multi) {
            const secondFee = parseInt(multi[2].replace(/,/g, ''), 10);
            if (!isNaN(secondFee) && secondFee <= feeVal) {
              parsed.applicationFee.sc_st = secondFee;
            }
          }
        }
      }

      if (/\b(salary|pay\s*scale|remuneration|stipend|pay\s*level)\b/i.test(cleanLabel) && val.length >= 3) {
        parsed.salary = val;
      }

      if (/\bage\b/i.test(cleanLabel) && /\b(limit|criteria|year|yrs)\b/i.test(cleanLabel + ' ' + val)) {
        const { min, max } = parseAgeRange(val);
        if (min !== null && min >= 14 && min <= 45) parsed.ageLimit.min = min;
        if (max !== null && max >= 18 && max <= 70) parsed.ageLimit.max = max;
      }
    }

    // 3. Fallback list-based parsing (SarkariResult <li> format)
    let listEndDate = null;
    let listStartDate = null;
    const liRx = /<li[^>]*>([\s\S]*?)<\/li>/gi;
    let lim;
    while ((lim = liRx.exec(mainContent)) !== null) {
      const cleanLi = stripTags(lim[1]);
      const colonIdx = cleanLi.indexOf(':');
      if (colonIdx === -1) continue;
      const label = cleanLi.slice(0, colonIdx).trim();
      const val = cleanLi.slice(colonIdx + 1).trim();
      const cleanLabel = label.toLowerCase();

      if (/\b(begin|start|opening)\b/i.test(cleanLabel) && !FEE_ROW_IGNORE_AS_DATE_RX.test(cleanLabel)) {
        const d = parseDate(val);
        if (d) {
          listStartDate = d;
          importantDates.push({ label, date: d });
        }
      }
      if (/\b(last\s*date|closing|deadline)\b/i.test(cleanLabel) && !FEE_ROW_IGNORE_AS_DATE_RX.test(cleanLabel)) {
        const d = parseDate(val);
        if (d) {
          listEndDate = d;
          importantDates.push({ label, date: d });
        }
      }
      if (/\b(general|obc|ews)\b/i.test(cleanLabel)) {
        const fee = parseFeeAmount(val);
        if (fee !== null) parsed.applicationFee.general = fee;
      }
      if (/\b(sc|st|ph|pwd)\b/i.test(cleanLabel)) {
        const fee = parseFeeAmount(val);
        if (fee !== null) parsed.applicationFee.sc_st = fee;
      }
      if (/\bfemale\b/i.test(cleanLabel)) {
        const fee = parseFeeAmount(val);
        if (fee !== null) parsed.applicationFee.female = fee;
      }
      if (/\b(minimum|min\s*age)\b/i.test(cleanLabel)) {
        const ageM = val.match(/\b(\d{2})\b/);
        if (ageM) {
          const age = parseInt(ageM[1], 10);
          if (age >= 14 && age <= 45) parsed.ageLimit.min = age;
        }
      }
      if (/\b(maximum|max\s*age)\b/i.test(cleanLabel)) {
        const ageM = val.match(/\b(\d{2})\b/);
        if (ageM) {
          const age = parseInt(ageM[1], 10);
          if (age >= 18 && age <= 70) parsed.ageLimit.max = age;
        }
      }
    }

    // 4. Consolidate dates safely
    const finalStartDate = tableStartDate || listStartDate || parsed.applicationStartDate;
    const finalEndDate = tableEndDate || listEndDate || parsed.applicationEndDate;

    if (finalStartDate && isPlausibleDate(new Date(finalStartDate))) {
      parsed.applicationStartDate = finalStartDate;
      parsed.notificationDate = finalStartDate;
    }
    if (finalEndDate && isPlausibleDate(new Date(finalEndDate))) {
      parsed.applicationEndDate = finalEndDate;
      parsed.lastDate = finalEndDate;
    }

    if (importantDates.length > 0) {
      const seenLabels = new Set();
      parsed.importantDates = importantDates.filter((d) => {
        const lNorm = d.label.toLowerCase().trim();
        if (seenLabels.has(lNorm)) return false;
        seenLabels.add(lNorm);
        return true;
      });
    } else {
      parsed.importantDates = [
        { label: 'Notification Released', date: parsed.notificationDate },
        { label: 'Application Start Date', date: parsed.applicationStartDate },
        { label: 'Last Date to Apply', date: parsed.lastDate },
      ];
    }
  } catch (err) {
    console.error(`  Error parsing detail page (${url}): ${err.message}`);
  }

  return parsed;
}

// ─── Validation, Deduplication, Safety & Atomic I/O ─────────────────────────────

function isExpiredPosting(job, referenceNow = new Date()) {
  const todayStart = Date.UTC(
    referenceNow.getUTCFullYear(),
    referenceNow.getUTCMonth(),
    referenceNow.getUTCDate()
  );
  const lastMs = job.lastDate ? new Date(job.lastDate).getTime() : NaN;
  const notifMs = job.notificationDate ? new Date(job.notificationDate).getTime() : NaN;

  if (job.status === 'latest') {
    // Recruitment forms are expired once their closing date is strictly before today
    return !isNaN(lastMs) && lastMs < todayStart;
  }

  // Results / Admit Cards / Answer Keys remain useful after form close,
  // but auto-prune entries whose latest known date is older than 120 days
  const newestMs = Math.max(isNaN(lastMs) ? 0 : lastMs, isNaN(notifMs) ? 0 : notifMs);
  if (newestMs === 0) return false;
  return todayStart - newestMs > MAX_NON_LATEST_AGE_DAYS * 86400000;
}

function validateJobRecord(job) {
  const errors = [];
  if (!job || typeof job !== 'object') return { valid: false, errors: ['Job is not an object'] };
  if (!job.id || typeof job.id !== 'string') errors.push('Missing id');
  if (!job.title || typeof job.title !== 'string' || job.title.trim().length < 3) {
    errors.push('Invalid title');
  }
  if (!ALLOWED_CATEGORIES.has(job.category)) errors.push(`Invalid category: ${job.category}`);
  if (!ALLOWED_STATUSES.has(job.status)) errors.push(`Invalid status: ${job.status}`);
  if (!isPlausibleDate(new Date(job.lastDate))) errors.push(`Invalid lastDate: ${job.lastDate}`);
  if (!isPlausibleDate(new Date(job.notificationDate))) {
    errors.push(`Invalid notificationDate: ${job.notificationDate}`);
  }
  if (typeof job.totalPosts !== 'number' || isNaN(job.totalPosts) || job.totalPosts < 0) {
    errors.push(`Invalid totalPosts: ${job.totalPosts}`);
  }
  if (job.applyLink && !/^https?:\/\//i.test(job.applyLink)) {
    errors.push(`Unsafe applyLink: ${job.applyLink}`);
  }
  if (job.notificationLink && !/^https?:\/\//i.test(job.notificationLink)) {
    errors.push(`Unsafe notificationLink: ${job.notificationLink}`);
  }
  return { valid: errors.length === 0, errors };
}

function normalizeTitleKey(title) {
  return decodeEntities(title)
    .toLowerCase()
    .replace(/\b(recruitment|online\s*form|apply|vacancy|vacancies|job|jobs|notification)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

function dedupeJobs(jobs) {
  const unique = [];
  const seenUrls = new Set();
  const seenStatusTitles = new Set();

  for (const job of jobs) {
    const url = (job.applyLink || '').toLowerCase().trim();
    const statusTitleKey = `${job.status}::${normalizeTitleKey(job.title)}`;

    if (url && seenUrls.has(url)) continue;
    if (normalizeTitleKey(job.title) && seenStatusTitles.has(statusTitleKey)) continue;

    if (url) seenUrls.add(url);
    if (normalizeTitleKey(job.title)) seenStatusTitles.add(statusTitleKey);
    unique.push(job);
  }

  return unique;
}

function shouldAbortWrite(newCount, existingCount, minJobs = MIN_VALID_JOBS_TO_WRITE) {
  if (newCount < minJobs) return true;
  if (existingCount > 0 && newCount < Math.floor(existingCount * MIN_RATIO_OF_EXISTING)) {
    return true;
  }
  return false;
}

function writeFileAtomic(targetPath, content) {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, targetPath);
}

function loadCache() {
  if (!fs.existsSync(CACHE_PATH)) return { __meta: { version: CACHE_SCHEMA_VERSION }, entries: {} };
  try {
    const raw = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
    if (raw && raw.__meta && raw.__meta.version === CACHE_SCHEMA_VERSION && raw.entries) {
      return raw;
    }
    // Older unversioned cache format — invalidate safely so stale bugs don't persist
    console.log('  Cache schema upgraded; starting fresh cache.');
    return { __meta: { version: CACHE_SCHEMA_VERSION }, entries: {} };
  } catch {
    console.warn('  Cache file unreadable; starting fresh cache.');
    return { __meta: { version: CACHE_SCHEMA_VERSION }, entries: {} };
  }
}

function saveCache(cache) {
  try {
    writeFileAtomic(CACHE_PATH, JSON.stringify(cache, null, 2) + '\n');
  } catch (err) {
    console.error('  Failed to save cache:', err.message);
  }
}

function mergeDetailIntoJob(job, detail) {
  // Never overwrite fresh listing title/department/category/status/id from cache
  return {
    ...job,
    qualification: detail.qualification || job.qualification,
    totalPosts: detail.totalPosts > 0 ? detail.totalPosts : job.totalPosts,
    lastDate: isPlausibleDate(new Date(detail.lastDate)) ? detail.lastDate : job.lastDate,
    notificationDate: isPlausibleDate(new Date(detail.notificationDate))
      ? detail.notificationDate
      : job.notificationDate,
    applicationStartDate: isPlausibleDate(new Date(detail.applicationStartDate))
      ? detail.applicationStartDate
      : job.applicationStartDate,
    applicationEndDate: isPlausibleDate(new Date(detail.applicationEndDate))
      ? detail.applicationEndDate
      : job.applicationEndDate,
    ageLimit: detail.ageLimit || job.ageLimit,
    applicationFee: detail.applicationFee || job.applicationFee,
    applyLink: detail.applyLink && /^https?:\/\//i.test(detail.applyLink) ? detail.applyLink : job.applyLink,
    notificationLink:
      detail.notificationLink && /^https?:\/\//i.test(detail.notificationLink)
        ? detail.notificationLink
        : job.notificationLink,
    importantDates: Array.isArray(detail.importantDates) && detail.importantDates.length > 0
      ? detail.importantDates.filter((d) => isPlausibleDate(new Date(d.date)))
      : job.importantDates,
    salary: detail.salary || job.salary,
  };
}

function mergeSources(src1, src2) {
  return dedupeJobs([...src1, ...src2]);
}

async function processQueue(queue, cache, stats) {
  let index = 0;

  async function worker() {
    while (index < queue.length) {
      const idx = index++;
      const item = queue[idx];
      if (!item) break;

      try {
        console.log(`    [${idx + 1}/${queue.length}] Fetching: ${item.url}`);
        const html = await fetchPage(item.url);
        const parsed = parseDetailPage(html, item.url, item.job.title, item.job);
        cache.entries[item.job.id] = { cachedAt: Date.now(), data: parsed };
        queue[idx].result = mergeDetailIntoJob(item.job, parsed);
        stats.detailsFetched++;
        if (stats.detailsFetched % 10 === 0) saveCache(cache);
      } catch (err) {
        stats.detailsFailed++;
        console.error(`    Failed (${item.job.id}): ${err.message}`);
        queue[idx].result = item.job;
      }

      await sleep(DETAIL_POLITE_DELAY_MS);
    }
  }

  const workers = Array.from({ length: Math.min(DETAIL_CONCURRENCY, queue.length) }, () => worker());
  await Promise.all(workers);
}

// ─── CLI ────────────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    noCache: false,
    refreshCache: false,
    keepExpired: false,
    force: false,
    validateOnly: false,
    limit: null,
  };
  for (const arg of argv) {
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--no-cache') opts.noCache = true;
    else if (arg === '--refresh-cache') opts.refreshCache = true;
    else if (arg === '--keep-expired') opts.keepExpired = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--validate-only') opts.validateOnly = true;
    else if (arg.startsWith('--limit=')) {
      const n = parseInt(arg.slice('--limit='.length), 10);
      if (!isNaN(n) && n > 0) opts.limit = n;
    }
  }
  return opts;
}

async function main(argv = process.argv.slice(2)) {
  const startMs = Date.now();
  const opts = parseArgs(argv);

  if (opts.validateOnly) {
    const existing = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
    let invalid = 0;
    for (const job of existing) {
      const res = validateJobRecord(job);
      if (!res.valid) {
        invalid++;
        console.error(`  INVALID ${job.id}: ${res.errors.join(', ')}`);
      }
    }
    console.log(`Validated ${existing.length} records: ${invalid} invalid.`);
    if (invalid > 0) process.exitCode = 1;
    return;
  }

  console.log('\nStarting Multi-Source Job Crawler...');
  if (opts.dryRun) console.log('  Mode: DRY RUN (no files will be written)');

  const stats = {
    sources: {},
    cacheHits: 0,
    detailsFetched: 0,
    detailsFailed: 0,
    rejectedNonJob: 0,
    removedExpired: 0,
    prunedCache: 0,
    rejectedInvalid: 0,
  };

  // 1. Fetch listings across all three sources independently
  const [srJobs, gjaJobs, igjJobs] = await Promise.all([
    crawlSarkariResult()
      .then((list) => {
        stats.sources.sarkariResult = list.length;
        return list;
      })
      .catch((err) => {
        stats.sources.sarkariResult = 0;
        console.error(`  SarkariResult failed: ${err.message}`);
        return [];
      }),
    crawlGovtJobsAlert()
      .then((list) => {
        stats.sources.govtJobsAlert = list.length;
        return list;
      })
      .catch((err) => {
        stats.sources.govtJobsAlert = 0;
        console.error(`  GovtJobsAlert failed: ${err.message}`);
        return [];
      }),
    crawlIndGovtJobs()
      .then((list) => {
        stats.sources.indGovtJobs = list.length;
        return list;
      })
      .catch((err) => {
        stats.sources.indGovtJobs = 0;
        console.error(`  IndGovtJobs failed: ${err.message}`);
        return [];
      }),
  ]);

  let combined = mergeSources(srJobs, gjaJobs);
  combined = mergeSources(combined, igjJobs);
  if (opts.limit) combined = combined.slice(0, opts.limit);

  console.log(`\nDiscovered ${combined.length} unique candidate listings.`);

  // 2. Load TTL-backed versioned cache
  const cache = opts.noCache || opts.refreshCache
    ? { __meta: { version: CACHE_SCHEMA_VERSION }, entries: {} }
    : loadCache();
  const now = Date.now();
  const queue = [];
  const enriched = [];

  for (const job of combined) {
    const cached = !opts.noCache && !opts.refreshCache ? cache.entries[job.id] : null;
    if (cached && cached.data && now - (cached.cachedAt || 0) < CACHE_TTL_MS) {
      stats.cacheHits++;
      enriched.push(mergeDetailIntoJob(job, cached.data));
    } else {
      const entry = { job, url: job.applyLink, result: job };
      queue.push(entry);
    }
  }

  console.log(`  Cache hits: ${stats.cacheHits} | To fetch: ${queue.length}`);

  if (queue.length > 0) {
    await processQueue(queue, cache, stats);
    for (const entry of queue) enriched.push(entry.result);
  }

  if (!opts.dryRun && !opts.noCache) {
    saveCache(cache);
  }

  // 3. Final non-job filtering, dedupe, schema validation, and urgency flags
  const today = new Date();
  const validJobs = [];

  for (const job of dedupeJobs(enriched)) {
    if (isNonJobEntry(job)) {
      stats.rejectedNonJob++;
      continue;
    }
    const validation = validateJobRecord(job);
    if (!validation.valid) {
      stats.rejectedInvalid++;
      console.warn(`  Skipping invalid job (${job.id}): ${validation.errors.join(', ')}`);
      continue;
    }

    if (!opts.keepExpired && isExpiredPosting(job, today)) {
      stats.removedExpired++;
      delete cache.entries[job.id];
      continue;
    }

    const lastMs = new Date(job.lastDate).getTime();
    const notifMs = new Date(job.notificationDate).getTime();
    job.isUrgent = lastMs - today.getTime() < 3 * 86400000 && lastMs - today.getTime() > 0;
    job.isNew = today.getTime() - notifMs < 3 * 86400000;
    validJobs.push(job);
  }

  // Prune stale cache entries beyond TTL so cache never grows unbounded
  for (const [id, entry] of Object.entries(cache.entries)) {
    if (!entry || now - (entry.cachedAt || 0) >= CACHE_TTL_MS) {
      delete cache.entries[id];
      stats.prunedCache++;
    }
  }
  if (!opts.dryRun && !opts.noCache) {
    saveCache(cache);
  }

  // 4. Safety guard against wiping data/jobs.json during outages
  let existingCount = 0;
  if (fs.existsSync(JSON_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
      if (Array.isArray(prev)) existingCount = prev.length;
    } catch {
      existingCount = 0;
    }
  }

  const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
  console.log('\n── Crawl Report ───────────────────────────────');
  console.log(`  Sources:        ${JSON.stringify(stats.sources)}`);
  console.log(`  Cache hits:     ${stats.cacheHits}`);
  console.log(`  Details ok/err: ${stats.detailsFetched} / ${stats.detailsFailed}`);
  console.log(`  Rejected junk:  ${stats.rejectedNonJob}`);
  console.log(`  Removed expired:${stats.removedExpired}`);
  console.log(`  Pruned cache:   ${stats.prunedCache}`);
  console.log(`  Invalid schema: ${stats.rejectedInvalid}`);
  console.log(`  Final valid:    ${validJobs.length} (existing: ${existingCount})`);
  console.log(`  Duration:       ${elapsedSec}s`);
  console.log('───────────────────────────────────────────────\n');

  if (opts.dryRun) {
    console.log('Dry run complete. No files modified.');
    return;
  }

  if (!opts.force && shouldAbortWrite(validJobs.length, existingCount)) {
    console.error(
      `ABORTED: refusing to overwrite ${existingCount} existing jobs with ${validJobs.length} scraped jobs. Pass --force to override.`
    );
    process.exitCode = 1;
    return;
  }

  // 5. Atomic writes so crashes never leave partial JSON
  writeFileAtomic(JSON_PATH, JSON.stringify(validJobs, null, 2) + '\n');
  writeFileAtomic(
    TS_PATH,
    `// Auto-generated by crawler — do not edit manually\nimport type { Job } from '../types/job';\nimport jobsJson from './jobs.json';\n\nexport const MOCK_JOBS: Job[] = jobsJson as Job[];\n`
  );
  console.log(`Saved atomically -> ${JSON_PATH}`);
  console.log(`Saved atomically -> ${TS_PATH}`);
}

module.exports = {
  fetchPage,
  decodeEntities,
  stripTags,
  resolveUrl,
  getCategory,
  getStatus,
  getDepartmentShort,
  getQualification,
  isPlausibleDate,
  parseDate,
  parseFeeAmount,
  parseAgeRange,
  makeDates,
  makeJob,
  isNonJobEntry,
  isExpiredPosting,
  parseDetailPage,
  validateJobRecord,
  dedupeJobs,
  shouldAbortWrite,
  mergeDetailIntoJob,
  mergeSources,
  parseArgs,
  main,
};

if (require.main === module) {
  main().catch((err) => {
    console.error('Crawler failed:', err);
    process.exit(1);
  });
}
