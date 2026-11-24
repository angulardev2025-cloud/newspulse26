import '@/styles/globals.css';
import type { AppProps } from 'next/app';
import { useEffect } from 'react';
import { useRouter } from 'next/router';
import OwnerOtpModal from '@/components/utility/ownerOtpModal';
import { ThemeProvider } from '@/lib/context/ThemeContext';
import { BookmarkProvider } from '@/lib/context/BookmarkContext';
import SavedArticlesModal from '@/components/news/savedModal';
import BookmarkToast from '@/components/utility/bookmarkToast';

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter();

  useEffect(() => {
    const handleRouteChangeError = (err: Error & { cancelled?: boolean }, url: string) => {
      if (err?.cancelled) return;
      const msg = err?.message || '';
      if (
        msg.includes('Failed to load script') ||
        msg.includes('Loading chunk') ||
        msg.includes('ChunkLoadError')
      ) {
        if (typeof window !== 'undefined' && url) {
          const retryKey = `np_chunk_retry_${url}`;
          try {
            const lastRetry = Number(sessionStorage.getItem(retryKey) || '0');
            if (Date.now() - lastRetry > 10000) {
              sessionStorage.setItem(retryKey, String(Date.now()));
              window.location.assign(url);
            }
          } catch {
            window.location.assign(url);
          }
        }
      }
    };

    router.events.on('routeChangeError', handleRouteChangeError);
    return () => {
      router.events.off('routeChangeError', handleRouteChangeError);
    };
  }, [router]);

  return (
    <ThemeProvider>
      <BookmarkProvider>
        <Component {...pageProps} />
        <SavedArticlesModal />
        <BookmarkToast />
        <OwnerOtpModal />
      </BookmarkProvider>
    </ThemeProvider>
  );
}

