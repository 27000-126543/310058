interface CacheEntry<T> {
  value: T;
  timestamp: number;
  ttl: number;
}

class LRUCache<K, V> {
  private maxSize: number;
  private cache: Map<K, CacheEntry<V>>;

  constructor(maxSize: number = 100) {
    this.maxSize = maxSize;
    this.cache = new Map();
  }

  get(key: K): V | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;

    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return undefined;
    }

    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V, ttl: number = 60000): void {
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      }
    }

    this.cache.set(key, {
      value,
      timestamp: Date.now(),
      ttl,
    });
  }

  has(key: K): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return false;
    }
    return true;
  }

  delete(key: K): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    this.cleanup();
    return this.cache.size;
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache) {
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
      }
    }
  }

  keys(): K[] {
    this.cleanup();
    return Array.from(this.cache.keys());
  }
}

interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  totalSubjects: number;
  enrolledSubjects: number;
  screeningSubjects: number;
  totalSites: number;
  activeSites: number;
  totalQueries: number;
  pendingQueries: number;
  overdueQueries: number;
  totalAEs: number;
  seriousAEs: number;
  ongoingAEs: number;
  totalDrugBatches: number;
  lowStockBatches: number;
  expiredBatches: number;
  timestamp: string;
  projectStats: {
    id: string;
    name: string;
    code: string;
    targetEnrollment: number;
    currentEnrollment: number;
    enrollmentRate: number;
    status: string;
  }[];
  enrollmentTrend: {
    date: string;
    count: number;
  }[];
}

interface QueryResult {
  id: string;
  subjectId: string;
  patientId: string;
  fieldName: string;
  question: string;
  status: string;
  queryCreatedAt: Date;
  deadline: Date;
  hoursRemaining: number;
  isOverdue: boolean;
}

type CacheKey = 
  | 'dashboard:stats'
  | 'queries:pending'
  | 'queries:overdue'
  | `project:${string}:stats`
  | `subject:${string}:details`
  | `site:${string}:stats`
  | `export:${string}`;

const TTL = {
  DASHBOARD: 10 * 1000,
  QUERIES: 30 * 1000,
  PROJECT_STATS: 60 * 1000,
  SUBJECT_DETAILS: 60 * 1000,
  SITE_STATS: 60 * 1000,
  EXPORT: 5 * 60 * 1000,
};

class AppCache {
  private static instance: AppCache;
  private lruCache: LRUCache<string, any>;

  private constructor() {
    this.lruCache = new LRUCache<string, any>(500);
  }

  static getInstance(): AppCache {
    if (!AppCache.instance) {
      AppCache.instance = new AppCache();
    }
    return AppCache.instance;
  }

  getDashboardStats(): DashboardStats | undefined {
    return this.lruCache.get('dashboard:stats');
  }

  setDashboardStats(stats: DashboardStats): void {
    this.lruCache.set('dashboard:stats', stats, TTL.DASHBOARD);
  }

  getPendingQueries(): QueryResult[] | undefined {
    return this.lruCache.get('queries:pending');
  }

  setPendingQueries(queries: QueryResult[]): void {
    this.lruCache.set('queries:pending', queries, TTL.QUERIES);
  }

  getOverdueQueries(): QueryResult[] | undefined {
    return this.lruCache.get('queries:overdue');
  }

  setOverdueQueries(queries: QueryResult[]): void {
    this.lruCache.set('queries:overdue', queries, TTL.QUERIES);
  }

  getProjectStats(projectId: string): any | undefined {
    return this.lruCache.get(`project:${projectId}:stats`);
  }

  setProjectStats(projectId: string, stats: any): void {
    this.lruCache.set(`project:${projectId}:stats`, stats, TTL.PROJECT_STATS);
  }

  getSubjectDetails(subjectId: string): any | undefined {
    return this.lruCache.get(`subject:${subjectId}:details`);
  }

  setSubjectDetails(subjectId: string, details: any): void {
    this.lruCache.set(`subject:${subjectId}:details`, details, TTL.SUBJECT_DETAILS);
  }

  getSiteStats(siteId: string): any | undefined {
    return this.lruCache.get(`site:${siteId}:stats`);
  }

  setSiteStats(siteId: string, stats: any): void {
    this.lruCache.set(`site:${siteId}:stats`, stats, TTL.SITE_STATS);
  }

  getExportResult(exportId: string): any | undefined {
    return this.lruCache.get(`export:${exportId}`);
  }

  setExportResult(exportId: string, result: any): void {
    this.lruCache.set(`export:${exportId}`, result, TTL.EXPORT);
  }

  invalidateDashboard(): void {
    this.lruCache.delete('dashboard:stats');
  }

  invalidateQueries(): void {
    this.lruCache.delete('queries:pending');
    this.lruCache.delete('queries:overdue');
  }

  invalidateProject(projectId: string): void {
    this.lruCache.delete(`project:${projectId}:stats`);
    this.invalidateDashboard();
  }

  invalidateSubject(subjectId: string): void {
    this.lruCache.delete(`subject:${subjectId}:details`);
    this.invalidateDashboard();
    this.invalidateQueries();
  }

  invalidateSite(siteId: string): void {
    this.lruCache.delete(`site:${siteId}:stats`);
    this.invalidateDashboard();
  }

  invalidateAll(): void {
    this.lruCache.clear();
  }

  getStats(): { size: number; keys: string[] } {
    return {
      size: this.lruCache.size(),
      keys: this.lruCache.keys(),
    };
  }

  async getOrSet<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttl: number = 60000
  ): Promise<T> {
    const cached = this.lruCache.get(key);
    if (cached !== undefined) {
      return cached as T;
    }

    const value = await fetcher();
    this.lruCache.set(key, value, ttl);
    return value;
  }
}

export const cache = AppCache.getInstance();
export { LRUCache, TTL };
export type { DashboardStats, QueryResult, CacheKey, CacheEntry };
