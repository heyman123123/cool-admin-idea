import { fetchArticleDetail } from '../utils/content';
import {
  channelBreadcrumb,
  fetchChannels,
  findChannel,
  resolveLang,
  resolveSite,
} from '../utils/site';

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const site = await resolveSite(event);
  const lang = resolveLang(event, site);
  const slug = String(query.slug || '');
  const [channels, article] = await Promise.all([
    fetchChannels(event, site, lang),
    fetchArticleDetail(event, site, lang, slug),
  ]);
  const channel = article.channelCode
    ? findChannel(channels, article.channelCode)
    : null;
  return {
    site,
    lang,
    channels,
    article,
    channel,
    breadcrumb: channel ? channelBreadcrumb(channels, channel) : [],
  };
});
