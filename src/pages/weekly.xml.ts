import rss from '@astrojs/rss';
import type { APIRoute } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';
import { siteConfig } from '../config/site';
import { getDisplayTitle } from '../utils/contentType';

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const day = 86400000;
const taipei = 8 * 3600000;
export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('Missing site URL');
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  const weeks = new Map<number, CollectionEntry<'blog'>[]>();
  for (const post of posts) {
    const local = new Date(post.data.pubDate.getTime() + taipei);
    const monday = (Math.floor(local.getTime() / day) - (local.getUTCDay() + 6) % 7) * day;
    if (monday + 7 * day > Date.now() + taipei) continue;
    const group = weeks.get(monday) ?? [];
    group.push(post);
    weeks.set(monday, group);
  }
  const url = (id: string) => new URL(base + 'posts/' + id + '/', site).href;
  return rss({
    site, title: siteConfig.name + ' 週報', description: '每週一彙整上週文章',
    items: [...weeks].sort(([a], [b]) => b - a).slice(0, 12).map(([start, group]) => {
      group.sort((a,b) => b.data.pubDate.getTime() - a.data.pubDate.getTime() || a.id.localeCompare(b.id));
      const date = new Date(start).toISOString().slice(0, 10);
      const end = new Date(start + 6 * day).toISOString().slice(5, 10);
      return {
        title: siteConfig.name + ' 週報｜' + date + ' – ' + end,
        pubDate: new Date(start + 7 * day - taipei),
        link: url(group[0].id),
        description: group.length + ' 篇文章 · ' + getDisplayTitle(group[0].data.title),
        content: group.map(({id,data}) => '<h3><a href="' + escape(url(id)) + '">' +
          escape(getDisplayTitle(data.title)) + '</a></h3><p>' + escape(data.description) + '</p>').join(''),
      };
    }),
  });
};
