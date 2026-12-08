import { fetchChannels, resolveLang, resolveSite } from '../utils/site';

export default defineEventHandler(async (event) => {
  const site = await resolveSite(event);
  const lang = resolveLang(event, site);
  const channels = await fetchChannels(event, site, lang);
  return { site, lang, channels };
});
