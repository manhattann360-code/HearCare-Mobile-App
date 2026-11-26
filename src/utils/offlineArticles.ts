import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ArticleDetail } from '@/api/types';

const KEY = 'hearcare_offline_articles_v1';

export async function getOfflineArticles(): Promise<ArticleDetail[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ArticleDetail[]) : [];
  } catch {
    return [];
  }
}

export async function getOfflineArticle(slugOrId: string): Promise<ArticleDetail | null> {
  const all = await getOfflineArticles();
  return all.find((a) => a.slug === slugOrId || a.id === slugOrId) ?? null;
}

export async function saveArticleOffline(article: ArticleDetail): Promise<ArticleDetail[]> {
  const all = await getOfflineArticles();
  const next = [article, ...all.filter((a) => a.id !== article.id)];
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export async function removeOfflineArticle(articleId: string): Promise<ArticleDetail[]> {
  const all = await getOfflineArticles();
  const next = all.filter((a) => a.id !== articleId);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
