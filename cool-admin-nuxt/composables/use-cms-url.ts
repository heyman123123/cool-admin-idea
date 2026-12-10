import type { Channel } from '~/types';

/**
 * 统一的站内链接生成：所有前台链接都要带上语言前缀（默认语言不带），
 * 否则切到 /en 之后点任意链接都会掉回中文。
 */
export function useCmsUrl() {
  const localePath = useLocalePath();

  function channelUrl(channel: Channel): string {
    return localePath(channelHref(channel));
  }

  function articleUrl(slug?: string | null): string {
    return slug ? localePath(`/article/${slug}`) : '#';
  }

  return {
    localePath,
    channelUrl,
    articleUrl,
    homeUrl: () => localePath('/'),
    channelHref,
  };
}