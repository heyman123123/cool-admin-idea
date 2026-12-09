import { fetchArticleList } from '../utils/content';
import {
  channelBreadcrumb,
  channelNameMap,
  fetchChannels,
  findChannel,
  flattenChannels,
  resolveLang,
  resolveSite,
} from '../utils/site';

export default defineEventHandler(async (event) => {
  const query = getQuery(event);
  const site = await resolveSite(event);
  const lang = resolveLang(event, site);
  const channels = await fetchChannels(event, site, lang);
  const channel = findChannel(channels, String(query.path || ''));
  if (!channel) {
    throw createError({
      statusCode: 404,
      statusMessage: tServer(event, 'channel.notFound', '栏目不存在'),
      data: { scope: 'channel' },
    });
  }
  const page = Math.max(1, Math.floor(Number(query.page) || 1));
  const articles = await fetchArticleList(event, site, lang, {
    page,
    size: 10,
    channelCode: channel.code,
  });
  const breadcrumb = channelBreadcrumb(channels, channel);
  const siblings = channel.parentId
    ? flattenChannels(channels).filter((item) => item.parentId === channel.parentId && item.id !== channel.id)
    : channels.filter((item) => item.id !== channel.id);
  return {
    site,
    lang,
    channels,
    channelNames: channelNameMap(channels),
    channel,
    breadcrumb,
    siblings,
    articles: articles.list,
    pagination: articles.pagination,
  };
});
