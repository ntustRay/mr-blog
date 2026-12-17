import { getCollection } from 'astro:content';
import { getDisplayTitle } from '../utils/contentType';

export async function GET() {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
  return Response.json(posts.map(({ id, data }) => ({
    id, title: getDisplayTitle(data.title), category: data.category, tags: data.tags,
  })));
}
