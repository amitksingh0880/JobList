const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const zlib = require('node:zlib');

const crawler = require('./crawlJobs');

test('decodeEntities cleans HTML entities, numeric refs, and scraper prefixes', () => {
  assert.equal(
    crawler.decodeEntities('&#9654;NewsTrendingIndian Navy &#038; Coast Guard &#8211; 2026'),
    'Indian Navy & Coast Guard – 2026'
  );
  assert.equal(
    crawler.decodeEntities('NewsIndian Army NCC Special Entry &#8217;26'),
    "Indian Army NCC Special Entry '26"
  );
  assert.equal(
    crawler.decodeEntities('  SSC   CGL &amp;  CHSL  '),
    'SSC CGL & CHSL'
  );
  assert.equal(
    crawler.decodeEntities('Trending RRB NTPC &ndash; CEN 01/2026'),
    'RRB NTPC – CEN 01/2026'
  );
});

test('getCategory classifies Indian recruitment notices accurately', () => {
  assert.equal(crawler.getCategory('Navy Agniveer Apprentices Online Form 2026'), 'Defence');
  assert.equal(crawler.getCategory('Indian Navy Agniveer (Apprentice) Recruitment 2026'), 'Defence');
  assert.equal(crawler.getCategory('Indian Army NCC Special Entry 2026 SSB Centre'), 'Defence');
  assert.equal(crawler.getCategory('Indian Army SSC (Tech) 67th Course 2026'), 'Defence');
  assert.equal(crawler.getCategory('Indian Airforce AFCAT 02/2026 Online Form'), 'Defence');
  assert.equal(crawler.getCategory('UPPSC Assistant Proffesor GDC Answer Key 2026'), 'Teaching');
  assert.equal(crawler.getCategory('NTA UGC NET June Admit Card 2026'), 'Teaching');
  assert.equal(crawler.getCategory('UP-TET 2026 Online Form'), 'Teaching');
  assert.equal(crawler.getCategory('Bihar Police SI/Constable Recruitment 2026'), 'Police');
  assert.equal(crawler.getCategory('BSF Constable Tradesman Result 2026'), 'Police');
  assert.equal(crawler.getCategory('SSC CGL 2026 Online Form'), 'SSC');
  assert.equal(crawler.getCategory('UPSSSC Lower PCS 2026'), 'State');
  assert.equal(crawler.getCategory('UPSC Civil Services 2026'), 'UPSC');
  assert.equal(crawler.getCategory('RRB NTPC Graduate Recruitment 2026'), 'Railway');
  assert.equal(crawler.getCategory('SBI PO June 2026 Online Form'), 'Banking');
  assert.equal(crawler.getCategory('Central Bank Apprentice Recruitment 2026'), 'Banking');
  assert.equal(crawler.getCategory('RPSC RAS 2026 Online Form'), 'State');
});

test('getStatus classifies recruitment types without false positives', () => {
  assert.equal(crawler.getStatus('SSC CGL 2026 Online Form'), 'latest');
  assert.equal(crawler.getStatus('IBPS Clerk Merit List & Cutoff 2026'), 'results');
  assert.equal(crawler.getStatus('RRB NTPC Admit Card & Exam City Slip 2026'), 'admit_card');
  assert.equal(crawler.getStatus('UPPSC GDC Final Answer Key 2026'), 'answer_key');
  assert.equal(crawler.getStatus('Officer to Answer Public Queries Recruitment 2026'), 'latest');
});

test('parseDate parses real dates and strictly rejects fee numbers & invalid dates', () => {
  assert.equal(crawler.parseDate('11/05/2026'), '2026-05-11T00:00:00.000Z');
  assert.equal(crawler.parseDate('04-12-2025'), '2025-12-04T00:00:00.000Z');
  assert.equal(crawler.parseDate('12 July 2026'), '2026-07-12T00:00:00.000Z');
  assert.equal(crawler.parseDate('July 12, 2026'), '2026-07-12T00:00:00.000Z');
  assert.equal(crawler.parseDate('29 Feb 2024'), '2024-02-29T00:00:00.000Z');
  // Reject bogus dates
  assert.equal(crawler.parseDate('31 Feb 2026'), null);
  assert.equal(crawler.parseDate('₹250/-'), null);
  assert.equal(crawler.parseDate('250'), null);
  assert.equal(crawler.parseDate('500'), null);
  assert.equal(crawler.parseDate('0249-12-31'), null);
  assert.equal(crawler.parseDate('Fee ₹500 for General'), null);
  assert.equal(crawler.parseDate('To be announced'), null);
});

test('parseFeeAmount extracts first valid rupee amount without concatenating', () => {
  assert.equal(crawler.parseFeeAmount('₹500'), 500);
  assert.equal(crawler.parseFeeAmount('₹500 / ₹250'), 500);
  assert.equal(crawler.parseFeeAmount('Rs. 1,000/-'), 1000);
  assert.equal(crawler.parseFeeAmount('Nil / Free / Exempted'), 0);
  assert.equal(crawler.parseFeeAmount('0'), 0);
  assert.equal(crawler.parseFeeAmount('No Fee'), 0);
  assert.equal(crawler.parseFeeAmount('Check notification'), null);
});

test('parseAgeRange handles common Indian recruitment age limit formats', () => {
  assert.deepEqual(crawler.parseAgeRange('18 to 27 Years'), { min: 18, max: 27 });
  assert.deepEqual(crawler.parseAgeRange('18-32 yrs'), { min: 18, max: 32 });
  assert.deepEqual(crawler.parseAgeRange('Minimum 21 Years, Maximum 35 Years'), { min: 21, max: 35 });
  assert.deepEqual(crawler.parseAgeRange('Not exceeding 30 years'), { min: null, max: 30 });
});

test('resolveUrl safely resolves relative/protocol-relative URLs and blocks unsafe schemes', () => {
  assert.equal(
    crawler.resolveUrl('/files/notice.pdf?v=2', 'https://example.gov.in/jobs/1'),
    'https://example.gov.in/files/notice.pdf?v=2'
  );
  assert.equal(
    crawler.resolveUrl('//cdn.example.in/ad.pdf', 'https://example.gov.in/'),
    'https://cdn.example.in/ad.pdf'
  );
  assert.equal(crawler.resolveUrl('javascript:void(0)', 'https://example.gov.in/'), null);
  assert.equal(crawler.resolveUrl('mailto:info@example.in', 'https://example.gov.in/'), null);
  assert.equal(crawler.resolveUrl('#apply', 'https://example.gov.in/'), null);
});

test('isNonJobEntry filters static/hub/legal/guide pages while keeping real recruitments', () => {
  const blocked = [
    { id: 'terms-and-conditions', title: 'Terms and Conditions', applyLink: 'https://x.in/terms-and-conditions' },
    { id: 'previous-papers', title: 'Previous Papers Download', applyLink: 'https://x.in/previous-papers' },
    { id: 'important', title: 'Important Links', applyLink: 'https://x.in/important' },
    { id: 'certificate', title: 'Certificate Verification', applyLink: 'https://x.in/certificate' },
    { id: '10th-12th-pass-govt-jobs', title: '10th 12th Pass Govt Jobs', applyLink: 'https://x.in/10th-12th-pass-govt-jobs' },
    { id: 'government-jobs-in-tamilnadu', title: 'Government Jobs in Tamilnadu', applyLink: 'https://x.in/government-jobs-in-tamilnadu' },
    { id: 'it-fresher-jobs', title: 'IT Fresher Jobs', applyLink: 'https://x.in/it-fresher-jobs' },
    { id: 'up-scholarship-2026', title: 'UP Scholarship Online Form 2026', applyLink: 'https://x.in/up-scholarship-2026' },
    { id: 'bhu-admission-2026', title: 'BHU Admission Form 2026', applyLink: 'https://x.in/bhu-admission-2026' },
    { id: 'ssc-syllabus-2026', title: 'SSC CGL Syllabus 2026', applyLink: 'https://x.in/ssc-syllabus-2026' },
    { id: 'SarkariResult.Com_BSF_Result.pdf', title: 'BSF Result PDF', applyLink: 'https://x.in/BSF.pdf' },
  ];
  for (const b of blocked) {
    assert.equal(crawler.isNonJobEntry(b), true, `Expected blocked: ${b.id}`);
  }

  const allowed = [
    { id: 'ssc-cgl-2026', title: 'SSC CGL Recruitment 2026', applyLink: 'https://x.in/ssc-cgl-2026' },
    { id: 'rrb-ntpc-ug-2026', title: 'RRB NTPC Under Graduate Recruitment 2026', applyLink: 'https://x.in/rrb-ntpc-ug-2026' },
    { id: 'upsc-civil-services-2026', title: 'UPSC Civil Services Exam 2026', applyLink: 'https://x.in/upsc-cse-2026' },
    { id: 'sbi-po-2026', title: 'SBI PO Online Form 2026', applyLink: 'https://x.in/sbi-po-2026' },
  ];
  for (const a of allowed) {
    assert.equal(crawler.isNonJobEntry(a), false, `Expected allowed: ${a.id}`);
  }
});

test('parseDetailPage extracts valid dates, fees, age range, PDF & apply links without fee-as-date bugs', () => {
  const html = `
    <article>
      <table>
        <tr><th>Total Vacancies</th><td>14,582</td></tr>
        <tr><th>Qualification</th><td>Bachelor Degree in any stream</td></tr>
        <tr><th>Application Start Date</th><td>10/06/2026</td></tr>
        <tr><th>Closing Date for Online Application</th><td>15/07/2026</td></tr>
        <tr><th>Application Fee</th><td>₹500 / ₹250</td></tr>
        <tr><th>All Candidates (except categories below)</th><td>500</td></tr>
        <tr><th>All Female / Transgender Candidates</th><td>250</td></tr>
        <tr><th>Age Limit</th><td>18 to 30 Years</td></tr>
        <tr><th>Pay Scale</th><td>₹44,900 – ₹1,42,400/- PM</td></tr>
      </table>
      <a href="/downloads/notice.pdf?v=2026">Download Official Notification PDF</a>
      <a href="https://apply.example.gov.in/register">Apply Online</a>
    </article>
  `;
  const baseJob = crawler.makeJob({
    id: 'test-cgl-2026',
    title: 'Test CGL Recruitment 2026',
    status: 'latest',
    applyLink: 'https://portal.example.in/test-cgl-2026',
  });

  const parsed = crawler.parseDetailPage(html, 'https://portal.example.in/test-cgl-2026', baseJob.title, baseJob);
  assert.equal(parsed.totalPosts, 14582);
  assert.equal(parsed.applicationFee.general, 500);
  assert.equal(parsed.applicationFee.sc_st, 250);
  assert.deepEqual(parsed.ageLimit, { min: 18, max: 30, relaxation: 'As per government rules' });
  assert.equal(parsed.lastDate, '2026-07-15T00:00:00.000Z');
  assert.equal(parsed.applicationStartDate, '2026-06-10T00:00:00.000Z');
  assert.equal(parsed.notificationLink, 'https://portal.example.in/downloads/notice.pdf?v=2026');
  assert.equal(parsed.applyLink, 'https://apply.example.gov.in/register');
  // Fee rows must NEVER appear in importantDates
  assert.equal(parsed.importantDates.some((d) => /candidates|female/i.test(d.label)), false);
});

test('dedupeJobs removes true duplicates while preserving distinct statuses of same exam', () => {
  const mk = (id, title, status, applyLink) =>
    crawler.makeJob({ id, title, status, applyLink });

  const input = [
    mk('ssc-cgl-form', 'SSC CGL 2026 Online Form', 'latest', 'https://a.in/ssc-cgl-form'),
    mk('ssc-cgl-form-dup', 'SSC CGL 2026 Recruitment Apply', 'latest', 'https://b.in/ssc-cgl-form'),
    mk('ssc-cgl-url-dup', 'Different Title', 'latest', 'https://a.in/ssc-cgl-form'),
    mk('ssc-cgl-admit', 'SSC CGL 2026 Admit Card', 'admit_card', 'https://a.in/ssc-cgl-admit'),
    mk('ssc-cgl-result', 'SSC CGL 2026 Result', 'results', 'https://a.in/ssc-cgl-result'),
  ];

  const out = crawler.dedupeJobs(input);
  assert.equal(out.length, 3);
  assert.deepEqual(
    out.map((j) => j.id),
    ['ssc-cgl-form', 'ssc-cgl-admit', 'ssc-cgl-result']
  );
});

test('isExpiredPosting auto-removes closed latest jobs and stale non-latest postings', () => {
  const ref = new Date('2026-12-24T12:00:00.000Z');
  const mk = (status, lastDate, notificationDate) => ({ status, lastDate, notificationDate });

  // Latest jobs: strictly before today UTC is expired
  assert.equal(crawler.isExpiredPosting(mk('latest', '2026-12-23T00:00:00.000Z', '2026-11-20T00:00:00.000Z'), ref), true);
  assert.equal(crawler.isExpiredPosting(mk('latest', '2026-12-24T00:00:00.000Z', '2026-11-20T00:00:00.000Z'), ref), false);
  assert.equal(crawler.isExpiredPosting(mk('latest', '2027-01-15T00:00:00.000Z', '2026-12-10T00:00:00.000Z'), ref), false);

  // Results / Admit Cards / Answer Keys: keep recent, prune >120d old
  assert.equal(crawler.isExpiredPosting(mk('results', '2026-11-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z'), ref), false);
  assert.equal(crawler.isExpiredPosting(mk('admit_card', '2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z'), ref), false);
  assert.equal(crawler.isExpiredPosting(mk('answer_key', '2026-05-01T00:00:00.000Z', '2026-05-01T00:00:00.000Z'), ref), true);
  assert.equal(crawler.isExpiredPosting(mk('results', '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z'), ref), true);
});

test('shouldAbortWrite protects existing dataset from empty or severely degraded scrapes', () => {
  assert.equal(crawler.shouldAbortWrite(0, 167, 10), true);
  assert.equal(crawler.shouldAbortWrite(8, 167, 10), true);
  assert.equal(crawler.shouldAbortWrite(20, 167, 10), true); // < 25% of existing
  assert.equal(crawler.shouldAbortWrite(60, 167, 10), false);
  assert.equal(crawler.shouldAbortWrite(15, 0, 10), false); // fresh repo
});

test('validateJobRecord verifies schema invariants', () => {
  const good = crawler.makeJob({
    id: 'valid-job-2026',
    title: 'UPSC CAPF 2026 Online Form',
    status: 'latest',
    totalPosts: 350,
    lastDateStr: '20 Aug 2026',
    applyLink: 'https://upsc.gov.in/capf-2026',
  });
  assert.equal(crawler.validateJobRecord(good).valid, true);

  const bad = { ...good, lastDate: '0249-12-31T00:00:00.000Z', applyLink: 'javascript:alert(1)' };
  const res = crawler.validateJobRecord(bad);
  assert.equal(res.valid, false);
  assert.ok(res.errors.length >= 2);
});

test('fetchPage handles gzip responses, redirects, and retries cleanly on localhost', async () => {
  let attempts = 0;
  const server = http.createServer((req, res) => {
    if (req.url === '/redirect') {
      res.writeHead(302, { Location: '/gzip-ok' });
      res.end();
      return;
    }
    if (req.url === '/gzip-ok') {
      const payload = zlib.gzipSync('<html><body>OK-GZIP</body></html>');
      res.writeHead(200, { 'Content-Encoding': 'gzip', 'Content-Type': 'text/html' });
      res.end(payload);
      return;
    }
    if (req.url === '/flaky') {
      attempts++;
      if (attempts < 2) {
        res.writeHead(503);
        res.end('Temporary error');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<html><body>RECOVERED</body></html>');
      return;
    }
    if (req.url === '/missing') {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200);
    res.end('ROOT');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const body = await crawler.fetchPage(`${base}/redirect`, { retries: 1, timeoutMs: 3000 });
    assert.equal(body, '<html><body>OK-GZIP</body></html>');

    const flaky = await crawler.fetchPage(`${base}/flaky`, { retries: 2, backoffMs: 20, timeoutMs: 3000 });
    assert.equal(flaky, '<html><body>RECOVERED</body></html>');
    assert.equal(attempts, 2);

    await assert.rejects(
      () => crawler.fetchPage(`${base}/missing`, { retries: 2, backoffMs: 10, timeoutMs: 3000 }),
      /404/
    );
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
