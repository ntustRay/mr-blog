import type { CollectionEntry } from 'astro:content';

export function minutes(post: CollectionEntry<'blog'>) {
  const text = post.body ?? post.data.description;
  const chars = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length ?? 0;
  const words = text.match(/[a-zA-Z0-9_]+/g)?.length ?? 0;
  return Math.max(1, Math.ceil(chars / 400 + words / 220));
}
