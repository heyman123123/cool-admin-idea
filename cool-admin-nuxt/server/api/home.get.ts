import { fetchArticleList } from '../utils/content';
import {
  channelNameMap,
  fetchChannels,
  resolveLang,
  resolveSite,
} from '../utils/site';

export default defineEventHandler(async (event) => {
  const site = await resolveSite(event);
  const lang = resolveLang(event, site);
  const [channels, articles] = await Promise.all([
    fetchChannels(event, site, lang),
    fetchArticleList(event, site, lang, { page: 1, size: 12 }),
  ]);
  return {
    site,
    lang,
    channels,
    channelNames: channelNameMap(channels),
    articles: articles.list,
    pagination: articles.pagination,
  };
});
