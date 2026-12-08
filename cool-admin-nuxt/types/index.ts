export interface Site {
  id: number;
  code: string;
  name: string;
  domain?: string | null;
  logo?: string | null;
  defaultLang: string;
  langs: string[];
  theme?: string | null;
  seo?: Record<string, any>;
}

export interface Channel {
  id: number;
  parentId: number;
  code: string;
  type: string;
  orderNum: number;
  name: string | null;
  path: string | null;
  seo?: Record<string, any>;
  children: Channel[];
}

export interface Article {
  id: number;
  channelId: number;
  cover?: string | null;
  author?: string | null;
  isTop?: number;
  isRecommend?: number;
  publishedAt?: string | null;
  title: string | null;
  summary: string | null;
  slug: string | null;
  seo?: Record<string, any>;
}

export interface ArticleDetail extends Article {
  channelCode?: string | null;
  subtitle?: string | null;
  content?: string | null;
  contentFormat?: string | null;
  tags?: string[];
  source?: string | null;
}

export interface Pagination {
  page: number;
  size: number;
  total: number;
  pages: number;
}

export interface Member {
  id: number;
  siteId: number;
  username: string;
  phone?: string | null;
  email?: string | null;
  nickname?: string | null;
  profile?: Record<string, any> | null;
  status: number;
  lastLoginTime?: string | null;
  createTime?: string | null;
}
