import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { JobBoardSource, WorkplaceType, ExperienceLevel, Prisma } from '@prisma/client';

interface ScrapedJob {
  title: string;
  company: string;
  location: string | null;
  workplaceType: WorkplaceType;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryRaw: string | null;
  description: string | null;
  url: string;
  sourceJobId: string | null;
  postedAt: Date | null;
  skills: string[];
  sponsorsVisa: boolean;
  sponsorsH1b: boolean;
  visaRaw: string | null;
  isFullTime: boolean;
  isContract: boolean;
  experienceLevel: ExperienceLevel;
}

// Common tech skills to extract from descriptions
const COMMON_SKILLS = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Rust', 'C++', 'C#',
  'Ruby', 'PHP', 'Swift', 'Kotlin', 'Scala', 'React', 'Vue', 'Angular',
  'Node.js', 'NestJS', 'Django', 'FastAPI', 'Spring Boot', 'Rails',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch',
  'AWS', 'GCP', 'Azure', 'Docker', 'Kubernetes', 'Terraform',
  'GraphQL', 'REST', 'gRPC', 'Kafka', 'RabbitMQ', 'Spark',
  'Machine Learning', 'Deep Learning', 'PyTorch', 'TensorFlow',
  'CI/CD', 'Git', 'Linux', 'Microservices', 'Serverless',
];

const REMOTE_KEYWORDS = ['remote', 'work from home', 'wfh', 'fully remote', 'distributed'];
const HYBRID_KEYWORDS = ['hybrid', 'partially remote', 'flexible'];
const ONSITE_KEYWORDS = ['on-site', 'onsite', 'in-office', 'in office', 'return to office', 'rto'];

const VISA_KEYWORDS = ['h1b', 'h-1b', 'visa sponsorship', 'sponsorship available', 'sponsor visa'];
const NO_VISA_KEYWORDS = ['no sponsorship', 'no visa', 'must be authorized', 'citizens only', 'gc only'];

const SENIOR_KEYWORDS = ['senior', 'sr.', 'staff', 'principal', 'lead'];
const MID_KEYWORDS = ['mid', 'mid-level', 'intermediate', 'ii', 'iii'];
const ENTRY_KEYWORDS = ['junior', 'jr.', 'entry', 'associate', 'early career', 'new grad'];
const EXEC_KEYWORDS = ['vp', 'director', 'head of', 'chief', 'cto', 'ceo'];

@Injectable()
export class JobScraperService {
  private readonly logger = new Logger(JobScraperService.name);

  private readonly httpClient = axios.create({
    timeout: 15000,
    headers: {
      'User-Agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.5',
    },
  });

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Scrape all active watchlists for a user (or all users if no userId given)
   */
  async scrapeAllActiveWatchlists(userId?: string): Promise<void> {
    const watchlists = await this.prisma.jobWatchlist.findMany({
      where: { isActive: true, ...(userId && { userId }) },
      include: { filters: true },
    });

    this.logger.log(`Starting scrape for ${watchlists.length} active watchlist(s)`);

    for (const watchlist of watchlists) {
      try {
        await this.scrapeAndStoreListings(watchlist);
      } catch (err) {
        this.logger.error(`Failed to scrape watchlist ${watchlist.id}: ${err.message}`);
      }
    }
  }

  /**
   * Scrape a specific watchlist (triggered manually via API)
   */
  async scrapeWatchlist(userId: string, watchlistId: string): Promise<{ scraped: number; newJobs: number }> {
    const watchlist = await this.prisma.jobWatchlist.findUnique({
      where: { id: watchlistId },
      include: { filters: true },
    });

    if (!watchlist) throw new NotFoundException('Watchlist not found');
    if (watchlist.userId !== userId) throw new ForbiddenException();

    return this.scrapeAndStoreListings(watchlist);
  }

  private async scrapeAndStoreListings(watchlist: any): Promise<{ scraped: number; newJobs: number }> {
    const allJobs: ScrapedJob[] = [];
    const sources: JobBoardSource[] = watchlist.sources;

    for (const keyword of watchlist.keywords) {
      for (const source of sources) {
        try {
          const jobs = await this.scrapeSource(source, keyword, watchlist.filters);
          allJobs.push(...jobs);
          // Polite delay between requests
          await this.delay(1000 + Math.random() * 2000);
        } catch (err) {
          this.logger.warn(`Scrape failed for source=${source} keyword="${keyword}": ${err.message}`);
        }
      }
    }

    if (allJobs.length === 0) return { scraped: 0, newJobs: 0 };

    // Apply filter-based scoring and deduplication
    const scoredJobs = this.scoreAndFilter(allJobs, watchlist.filters);
    const newJobs = await this.upsertListings(watchlist.id, scoredJobs);

    this.logger.log(
      `Watchlist "${watchlist.name}": scraped=${allJobs.length}, after filters=${scoredJobs.length}, new=${newJobs}`,
    );

    return { scraped: allJobs.length, newJobs };
  }

  private async scrapeSource(
    source: JobBoardSource,
    keyword: string,
    filters: any,
  ): Promise<ScrapedJob[]> {
    switch (source) {
      case 'INDEED':
        return this.scrapeIndeed(keyword, filters);
      case 'LINKEDIN':
        return this.scrapeLinkedIn(keyword, filters);
      case 'REMOTEOK':
        return this.scrapeRemoteOk(keyword);
      case 'WEWORKREMOTELY':
        return this.scrapeWeWorkRemotely(keyword);
      case 'GLASSDOOR':
        return this.scrapeGlassdoor(keyword, filters);
      case 'BUILTIN':
        return this.scrapeBuiltIn(keyword, filters);
      default:
        return [];
    }
  }

  // ── Indeed Scraper ────────────────────────────────────────────────────────

  private async scrapeIndeed(keyword: string, filters: any): Promise<ScrapedJob[]> {
    const locationParam = filters?.locations?.length
      ? filters.locations[0]
      : filters?.remoteOnly
        ? 'remote'
        : '';
    const remoteFilter = filters?.workplaceType === 'REMOTE' || filters?.remoteOnly ? '&remotejob=032b3046-06a3-4876-8dfd-474eb5e7ed11' : '';

    const url = `https://www.indeed.com/jobs?q=${encodeURIComponent(keyword)}&l=${encodeURIComponent(locationParam)}${remoteFilter}&sort=date&fromage=${filters?.postedWithinDays ?? 7}`;

    let html: string;
    try {
      const res = await this.httpClient.get(url);
      html = res.data;
    } catch {
      return [];
    }

    const $ = cheerio.load(html);
    const jobs: ScrapedJob[] = [];

    $('div.job_seen_beacon, div[class*="resultContent"]').each((_, el) => {
      try {
        const titleEl = $(el).find('h2.jobTitle a, a[data-jk]').first();
        const title = titleEl.text().trim();
        if (!title) return;

        const company = $(el).find('[data-testid="company-name"], span.companyName').first().text().trim();
        const locationRaw = $(el).find('[data-testid="text-location"], div.companyLocation').first().text().trim();
        const salaryRaw = $(el).find('[data-testid="attribute_snippet_testid"], div.metadata span').filter((_, s) => /\$/.test($(s).text())).first().text().trim() || null;
        const jobId = titleEl.attr('data-jk') || titleEl.attr('href')?.match(/jk=([^&]+)/)?.[1] || null;
        const href = titleEl.attr('href') || '';
        const jobUrl = href.startsWith('http') ? href : `https://www.indeed.com${href}`;

        const snippet = $(el).find('div.job-snippet, div[class*="jobSnippet"]').text().trim();

        jobs.push(
          this.buildJob({
            title,
            company,
            locationRaw,
            salaryRaw,
            description: snippet,
            url: jobUrl,
            sourceJobId: jobId,
          }),
        );
      } catch {
        // skip malformed listing
      }
    });

    return jobs;
  }

  // ── LinkedIn Scraper ──────────────────────────────────────────────────────

  private async scrapeLinkedIn(keyword: string, filters: any): Promise<ScrapedJob[]> {
    const remoteFilter = filters?.workplaceType === 'REMOTE' || filters?.remoteOnly ? '&f_WT=2' : '';
    const locationParam = filters?.locations?.length ? filters.locations[0] : 'United States';

    const url = `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(keyword)}&location=${encodeURIComponent(locationParam)}${remoteFilter}&sortBy=DD&f_TPR=r${(filters?.postedWithinDays ?? 7) * 86400}`;

    let html: string;
    try {
      const res = await this.httpClient.get(url);
      html = res.data;
    } catch {
      return [];
    }

    const $ = cheerio.load(html);
    const jobs: ScrapedJob[] = [];

    $('li.jobs-search__results-list-item, div.base-card').each((_, el) => {
      try {
        const title = $(el).find('h3.base-search-card__title, a.base-card__full-link').first().text().trim();
        if (!title) return;

        const company = $(el).find('h4.base-search-card__subtitle, a.hidden-nested-link').first().text().trim();
        const locationRaw = $(el).find('span.job-search-card__location').first().text().trim();
        const href = $(el).find('a.base-card__full-link').attr('href') || '';
        const jobId = href.match(/\/jobs\/view\/(\d+)/)?.[1] || null;

        jobs.push(
          this.buildJob({
            title,
            company,
            locationRaw,
            salaryRaw: null,
            description: null,
            url: href,
            sourceJobId: jobId,
          }),
        );
      } catch {
        // skip
      }
    });

    return jobs;
  }

  // ── RemoteOK Scraper (JSON API) ───────────────────────────────────────────

  private async scrapeRemoteOk(keyword: string): Promise<ScrapedJob[]> {
    const url = `https://remoteok.com/api?tag=${encodeURIComponent(keyword)}`;

    let data: any[];
    try {
      const res = await this.httpClient.get(url, {
        headers: { Accept: 'application/json' },
      });
      data = Array.isArray(res.data) ? res.data.slice(1) : []; // First element is metadata
    } catch {
      return [];
    }

    return data.slice(0, 50).map((job: any) => ({
      title: job.position || job.title || '',
      company: job.company || '',
      location: 'Remote',
      workplaceType: 'REMOTE' as WorkplaceType,
      salaryMin: job.salary_min ? parseInt(job.salary_min) : null,
      salaryMax: job.salary_max ? parseInt(job.salary_max) : null,
      salaryRaw: job.salary || null,
      description: job.description || null,
      url: job.url || `https://remoteok.com/remote-jobs/${job.slug}`,
      sourceJobId: String(job.id || ''),
      postedAt: job.date ? new Date(job.date) : null,
      skills: Array.isArray(job.tags) ? job.tags.slice(0, 10) : [],
      sponsorsVisa: false,
      sponsorsH1b: false,
      visaRaw: null,
      isFullTime: true,
      isContract: false,
      experienceLevel: 'ANY' as ExperienceLevel,
    })).filter((j) => j.title);
  }

  // ── WeWorkRemotely Scraper ────────────────────────────────────────────────

  private async scrapeWeWorkRemotely(keyword: string): Promise<ScrapedJob[]> {
    const url = `https://weworkremotely.com/remote-jobs/search?term=${encodeURIComponent(keyword)}`;

    let html: string;
    try {
      const res = await this.httpClient.get(url);
      html = res.data;
    } catch {
      return [];
    }

    const $ = cheerio.load(html);
    const jobs: ScrapedJob[] = [];

    $('section.jobs article li').each((_, el) => {
      try {
        const title = $(el).find('span.title').text().trim();
        if (!title) return;

        const company = $(el).find('span.company').text().trim();
        const href = $(el).find('a').attr('href') || '';
        const jobUrl = href.startsWith('http') ? href : `https://weworkremotely.com${href}`;

        jobs.push(
          this.buildJob({
            title,
            company,
            locationRaw: 'Remote',
            salaryRaw: null,
            description: null,
            url: jobUrl,
            sourceJobId: null,
          }),
        );
      } catch {
        // skip
      }
    });

    return jobs;
  }

  // ── Glassdoor Scraper ─────────────────────────────────────────────────────

  private async scrapeGlassdoor(keyword: string, filters: any): Promise<ScrapedJob[]> {
    const locationParam = filters?.locations?.length ? filters.locations[0] : '';
    const url = `https://www.glassdoor.com/Job/jobs.htm?suggestCount=0&suggestChosen=false&clickSource=searchBtn&typedKeyword=${encodeURIComponent(keyword)}&sc.keyword=${encodeURIComponent(keyword)}&locT=&locId=&jobType=`;

    let html: string;
    try {
      const res = await this.httpClient.get(url);
      html = res.data;
    } catch {
      return [];
    }

    const $ = cheerio.load(html);
    const jobs: ScrapedJob[] = [];

    $('li[data-test="jobListing"], div[class*="JobCard"]').each((_, el) => {
      try {
        const title = $(el).find('[data-test="job-title"], a[class*="jobTitle"]').first().text().trim();
        if (!title) return;

        const company = $(el).find('[data-test="employer-name"], div[class*="employerName"]').first().text().trim();
        const locationRaw = $(el).find('[data-test="emp-location"], span[class*="location"]').first().text().trim();
        const salaryRaw = $(el).find('[data-test="detailSalary"], span[class*="salary"]').first().text().trim() || null;
        const href = $(el).find('a[data-test="job-title"], a[class*="jobTitle"]').attr('href') || '';
        const jobUrl = href.startsWith('http') ? href : `https://www.glassdoor.com${href}`;

        jobs.push(
          this.buildJob({
            title,
            company,
            locationRaw,
            salaryRaw,
            description: null,
            url: jobUrl,
            sourceJobId: null,
          }),
        );
      } catch {
        // skip
      }
    });

    return jobs;
  }

  // ── Built In Scraper ──────────────────────────────────────────────────────

  private async scrapeBuiltIn(keyword: string, filters: any): Promise<ScrapedJob[]> {
    const remoteSlug = filters?.workplaceType === 'REMOTE' || filters?.remoteOnly ? 'remote/' : '';
    const url = `https://builtin.com/jobs/${remoteSlug}?search=${encodeURIComponent(keyword)}`;

    let html: string;
    try {
      const res = await this.httpClient.get(url);
      html = res.data;
    } catch {
      return [];
    }

    const $ = cheerio.load(html);
    const jobs: ScrapedJob[] = [];

    $('div[class*="job-listing"], article[class*="job"]').each((_, el) => {
      try {
        const title = $(el).find('h2, h3, a[class*="job-title"]').first().text().trim();
        if (!title) return;

        const company = $(el).find('[class*="company-name"], [class*="employer"]').first().text().trim();
        const locationRaw = $(el).find('[class*="location"]').first().text().trim();
        const href = $(el).find('a').attr('href') || '';
        const jobUrl = href.startsWith('http') ? href : `https://builtin.com${href}`;

        jobs.push(
          this.buildJob({
            title,
            company,
            locationRaw,
            salaryRaw: null,
            description: null,
            url: jobUrl,
            sourceJobId: null,
          }),
        );
      } catch {
        // skip
      }
    });

    return jobs;
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private buildJob(raw: {
    title: string;
    company: string;
    locationRaw: string;
    salaryRaw: string | null;
    description: string | null;
    url: string;
    sourceJobId: string | null;
  }): ScrapedJob {
    const text = `${raw.title} ${raw.locationRaw} ${raw.description ?? ''}`.toLowerCase();

    const workplaceType = this.detectWorkplaceType(text);
    const { min: salaryMin, max: salaryMax } = this.parseSalary(raw.salaryRaw);
    const skills = this.extractSkills(`${raw.title} ${raw.description ?? ''}`);
    const { sponsorsVisa, sponsorsH1b, visaRaw } = this.detectVisa(text);
    const experienceLevel = this.detectExperienceLevel(`${raw.title} ${raw.description ?? ''}`);
    const isContract = /contract|contractor|freelance|1099/i.test(text);

    return {
      title: raw.title,
      company: raw.company,
      location: raw.locationRaw || null,
      workplaceType,
      salaryMin,
      salaryMax,
      salaryRaw: raw.salaryRaw,
      description: raw.description,
      requirements: null,
      url: raw.url,
      sourceJobId: raw.sourceJobId,
      postedAt: null,
      skills,
      sponsorsVisa,
      sponsorsH1b,
      visaRaw,
      isFullTime: !isContract,
      isContract,
      experienceLevel,
    } as any;
  }

  private detectWorkplaceType(text: string): WorkplaceType {
    if (REMOTE_KEYWORDS.some((k) => text.includes(k))) return 'REMOTE';
    if (HYBRID_KEYWORDS.some((k) => text.includes(k))) return 'HYBRID';
    if (ONSITE_KEYWORDS.some((k) => text.includes(k))) return 'ONSITE';
    return 'ANY';
  }

  private parseSalary(raw: string | null): { min: number | null; max: number | null } {
    if (!raw) return { min: null, max: null };

    // Normalize: remove spaces, commas
    const normalized = raw.replace(/,/g, '');
    const matches = normalized.match(/\$?([\d.]+)k?\s*[-–to]+\s*\$?([\d.]+)k?/i);

    if (matches) {
      let min = parseFloat(matches[1]);
      let max = parseFloat(matches[2]);
      if (min < 1000) min *= 1000; // Convert from "k" notation
      if (max < 1000) max *= 1000;
      // If values look hourly (< 500), convert to annual
      if (max < 500) { min *= 2080; max *= 2080; }
      return { min: Math.round(min), max: Math.round(max) };
    }

    // Single value
    const single = normalized.match(/\$?([\d.]+)k?/i);
    if (single) {
      let val = parseFloat(single[1]);
      if (val < 1000) val *= 1000;
      if (val < 500) val *= 2080;
      return { min: null, max: Math.round(val) };
    }

    return { min: null, max: null };
  }

  private extractSkills(text: string): string[] {
    return COMMON_SKILLS.filter((skill) =>
      new RegExp(`\\b${skill.replace(/[+.]/g, '\\$&')}\\b`, 'i').test(text),
    );
  }

  private detectVisa(text: string): {
    sponsorsVisa: boolean;
    sponsorsH1b: boolean;
    visaRaw: string | null;
  } {
    const noVisa = NO_VISA_KEYWORDS.some((k) => text.includes(k));
    if (noVisa) return { sponsorsVisa: false, sponsorsH1b: false, visaRaw: 'No sponsorship' };

    const sponsorsH1b = text.includes('h1b') || text.includes('h-1b');
    const sponsorsVisa = VISA_KEYWORDS.some((k) => text.includes(k));

    return {
      sponsorsVisa: sponsorsVisa || sponsorsH1b,
      sponsorsH1b,
      visaRaw: sponsorsVisa ? 'Visa sponsorship available' : null,
    };
  }

  private detectExperienceLevel(text: string): ExperienceLevel {
    const lower = text.toLowerCase();
    if (EXEC_KEYWORDS.some((k) => lower.includes(k))) return 'EXECUTIVE';
    if (SENIOR_KEYWORDS.some((k) => lower.includes(k))) return 'SENIOR';
    if (MID_KEYWORDS.some((k) => lower.includes(k))) return 'MID';
    if (ENTRY_KEYWORDS.some((k) => lower.includes(k))) return 'ENTRY';
    return 'ANY';
  }

  /**
   * Score a job against user-defined filters (0–100)
   */
  private calculateMatchScore(job: ScrapedJob, filters: any): number {
    if (!filters) return 50;

    let score = 50;

    // Workplace type match
    if (filters.workplaceType !== 'ANY' && job.workplaceType === filters.workplaceType) score += 15;
    else if (filters.workplaceType !== 'ANY' && job.workplaceType !== filters.workplaceType) score -= 20;

    // Salary match
    if (filters.minSalary && job.salaryMax) {
      if (job.salaryMax >= filters.minSalary) score += 10;
      else score -= 15;
    }

    // Skills match
    if (filters.requiredSkills?.length) {
      const matched = filters.requiredSkills.filter((s: string) =>
        job.skills.some((js) => js.toLowerCase() === s.toLowerCase()),
      ).length;
      score += Math.round((matched / filters.requiredSkills.length) * 15);
    }

    // Experience level match
    if (filters.experienceLevel !== 'ANY' && job.experienceLevel === filters.experienceLevel) score += 10;

    // Visa match
    if (filters.visaSponsorship === 'REQUIRED' && !job.sponsorsVisa) score -= 30;
    if (filters.visaSponsorship === 'REQUIRED' && job.sponsorsVisa) score += 10;
    if (filters.requireH1b && job.sponsorsH1b) score += 10;
    if (filters.requireH1b && !job.sponsorsH1b) score -= 20;

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Filter out jobs that hard-fail (excluded skills, excluded companies, etc.)
   */
  private scoreAndFilter(jobs: ScrapedJob[], filters: any): Array<ScrapedJob & { matchScore: number }> {
    return jobs
      .map((job) => {
        if (filters) {
          // Hard filter: excluded companies
          if (filters.excludedCompanies?.length) {
            if (filters.excludedCompanies.some((c: string) =>
              job.company.toLowerCase().includes(c.toLowerCase()),
            )) return null;
          }

          // Hard filter: target companies (if set, only allow these)
          if (filters.targetCompanies?.length) {
            if (!filters.targetCompanies.some((c: string) =>
              job.company.toLowerCase().includes(c.toLowerCase()),
            )) return null;
          }

          // Hard filter: excluded skills
          if (filters.excludedSkills?.length) {
            if (filters.excludedSkills.some((s: string) =>
              job.skills.some((js) => js.toLowerCase() === s.toLowerCase()),
            )) return null;
          }

          // Hard filter: visa requirement
          if (filters.visaSponsorship === 'REQUIRED' && !job.sponsorsVisa) return null;

          // Hard filter: H1B
          if (filters.requireH1b && !job.sponsorsH1b) return null;

          // Hard filter: salary minimum
          if (filters.minSalary && job.salaryMax && job.salaryMax < filters.minSalary) return null;

          // Hard filter: workplace type
          if (filters.remoteOnly && job.workplaceType !== 'REMOTE') return null;
        }

        const matchScore = this.calculateMatchScore(job, filters);
        return { ...job, matchScore };
      })
      .filter((j): j is ScrapedJob & { matchScore: number } => j !== null);
  }

  private async upsertListings(
    watchlistId: string,
    jobs: Array<ScrapedJob & { matchScore: number; source?: JobBoardSource }>,
  ): Promise<number> {
    let newCount = 0;

    for (const job of jobs) {
      try {
        const existing = await this.prisma.jobListing.findFirst({
          where: { watchlistId, url: job.url },
          select: { id: true },
        });

        if (!existing) {
          await this.prisma.jobListing.create({
            data: {
              watchlistId,
              title: job.title,
              company: job.company,
              location: job.location,
              workplaceType: job.workplaceType,
              salaryMin: job.salaryMin,
              salaryMax: job.salaryMax,
              salaryCurrency: 'USD',
              salaryRaw: job.salaryRaw,
              description: job.description,
              experienceLevel: job.experienceLevel,
              skills: job.skills,
              sponsorsVisa: job.sponsorsVisa,
              sponsorsH1b: job.sponsorsH1b,
              visaRaw: job.visaRaw,
              isFullTime: job.isFullTime,
              isContract: job.isContract,
              source: job.source ?? 'INDEED',
              sourceJobId: job.sourceJobId,
              url: job.url,
              postedAt: job.postedAt,
              isNew: true,
              matchScore: job.matchScore,
            },
          });
          newCount++;
        } else {
          // Update match score on existing listings
          await this.prisma.jobListing.update({
            where: { id: existing.id },
            data: { matchScore: job.matchScore },
          });
        }
      } catch {
        // skip DB errors for individual listings
      }
    }

    return newCount;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
