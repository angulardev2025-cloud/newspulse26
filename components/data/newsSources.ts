export type SourceHealthStatus = 'unknown' | 'working' | 'error' | 'empty';

export type NewsSourceFormat =
  | 'wp'
  | 'WP'
  | 'RSS'
  | 'QUINTYPE'
  | 'NEWS18'
  | 'UDAYAVANI'
  | 'LIQUIDE'
  | 'UPSTOX'
  | 'CRICKET'
  | 'CRICKET-JSON'
  | 'POST-JSON';

export interface NewsSource {
  id: string;
  aliases?: string[];
  name: string;
  sourceName: string;
  kannadaName: string;
  endpoint: string;
  description: string;
  category: string;
  language: 'kn' | 'en';
  type: 'wordpress' | 'rest';
  format?: NewsSourceFormat;
  needsProxy: boolean;
  viaProxy?: boolean;
  health: SourceHealthStatus;
  isUtility?: boolean;
  logo?: string;
}

export interface AttachedApiEntry {
  index: number;
  id: string;
  name: string;
  category: string;
  language: string;
  format: NewsSourceFormat;
  viaProxy: boolean;
  endpoint: string;
}

// Authoritative API list synced with attached newsgrid-apis JSON
export const ATTACHED_API_ENTRIES: AttachedApiEntry[] = [
  {
    index: 1,
    id: 'cricket-live',
    name: 'Cricket',
    category: 'Sports',
    language: 'English',
    format: 'CRICKET',
    viaProxy: true,
    endpoint: 'https://events.nw18.com/n18sports/cricket/v1/en/top-widget?prioritySort=true',
  },
  {
    index: 2,
    id: '11',
    name: 'Hosa Kannada',
    category: 'General',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://hosakannada.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 3,
    id: '15',
    name: 'Liquide Life',
    category: 'Finance',
    language: 'English',
    format: 'LIQUIDE',
    viaProxy: true,
    endpoint: 'https://api.v2.liquide.life/api/news',
  },
  {
    index: 4,
    id: '23',
    name: 'News Karkala',
    category: 'Local',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://newskarkala.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 5,
    id: '24',
    name: 'NP Newz',
    category: 'General',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://npnewz.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 6,
    id: '33',
    name: 'Public TV',
    category: 'General',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://publictv.in/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 7,
    id: '36',
    name: 'Tulunadu Varthe',
    category: 'Local',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://tulunaduvarthe.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 8,
    id: '37',
    name: 'TV9 Kannada',
    category: 'General',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://tv9kannada.com/wp-json/WP/V2/POSTS?_embed',
  },
  {
    index: 9,
    id: '39',
    name: 'Udayakala',
    category: 'General',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://udayakala.news/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 10,
    id: '42',
    name: 'Udupi Express',
    category: 'Local',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://udupixpress.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 11,
    id: '43',
    name: 'Udupi Times',
    category: 'Local',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://udupitimes.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 12,
    id: '103',
    name: 'Nammurexpress',
    category: 'Local',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://nammurexpress.in/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 13,
    id: '104',
    name: 'TechCrunch',
    category: 'Technology',
    language: 'English',
    format: 'WP',
    viaProxy: false,
    endpoint: 'https://techcrunch.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 14,
    id: '105',
    name: 'Mangalorean',
    category: 'Local',
    language: 'English',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://www.mangalorean.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 15,
    id: '106',
    name: 'Mangalore Mirror',
    category: 'Local',
    language: 'English',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://themangaloremirror.in/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 16,
    id: '107',
    name: 'Belthangady Suddi',
    category: 'Local',
    language: 'Kannada',
    format: 'RSS',
    viaProxy: true,
    endpoint: 'https://belthangady.suddinews.com/feed',
  },
  {
    index: 17,
    id: '109',
    name: 'Vishwanews24',
    category: 'General',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://www.vishwanews24.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 18,
    id: '111',
    name: 'Udupi Digital News',
    category: 'Local',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://udupidigitalnews.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 19,
    id: '112',
    name: 'Times of Kudla',
    category: 'Local',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://www.timesofkudla.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 20,
    id: '113',
    name: 'Capgemini',
    category: 'Technology',
    language: 'English',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://www.capgemini.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 21,
    id: '114',
    name: 'Zerodha Pulse',
    category: 'Finance',
    language: 'English',
    format: 'RSS',
    viaProxy: true,
    endpoint: 'https://pulse.zerodha.com/feed.php?n=500',
  },
  {
    index: 22,
    id: '115',
    name: 'Vijayavani',
    category: 'Top Stories',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.vijayavani.net/api/v1/collections/top-stories?item-type=story',
  },
  {
    index: 23,
    id: '116',
    name: 'Upstox Stories',
    category: 'Finance',
    language: 'English',
    format: 'UPSTOX',
    viaProxy: true,
    endpoint: 'https://service.upstox.com/content/open/v5/news/makestories',
  },
  {
    index: 24,
    id: '28',
    name: 'Prajavani Entertainment',
    category: 'Entertainment',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://publictv.in/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 25,
    id: '29',
    name: 'Prajavani Most Read',
    category: 'Trending',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://newskarkala.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 26,
    id: '30',
    name: 'Prajavani Top Stories',
    category: 'Top Stories',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://hosakannada.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 27,
    id: '31',
    name: 'Prajavani Recent News',
    category: 'General',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://udupixpress.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 28,
    id: '32',
    name: 'Prajavani Technology',
    category: 'Technology',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://udupitimes.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 29,
    id: '117',
    name: 'Udayavani Latest News',
    category: 'General',
    language: 'Kannada',
    format: 'UDAYAVANI',
    viaProxy: true,
    endpoint: 'https://kanapi.udayavani.com/api/v1/users/news/latest-news',
  },
  {
    index: 30,
    id: '118',
    name: 'NDTV Latest',
    category: 'General',
    language: 'English',
    format: 'RSS',
    viaProxy: true,
    endpoint: 'https://feeds.feedburner.com/ndtvnews-latest',
  },
  {
    index: 31,
    id: '119',
    name: 'Kannada Prabha Cricket',
    category: 'Sports',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/cricket?item-type=story',
  },
  {
    index: 32,
    id: '120',
    name: 'Kannada Prabha Karnataka',
    category: 'Local',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/karnataka?item-type=story',
  },
  {
    index: 33,
    id: '121',
    name: 'Kannada Prabha Cinema',
    category: 'Entertainment',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/cinema?item-type=story',
  },
  {
    index: 34,
    id: '122',
    name: 'Kannada Prabha Nation',
    category: 'General',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/nation?item-type=story',
  },
  {
    index: 35,
    id: '123',
    name: 'Kannada Prabha Politics',
    category: 'General',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/politics?item-type=story',
  },
  {
    index: 36,
    id: '124',
    name: 'Kannada Prabha World',
    category: 'General',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/world?item-type=story',
  },
  {
    index: 37,
    id: '125',
    name: 'Kannada Prabha Business',
    category: 'Finance',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/business?item-type=story',
  },
  {
    index: 38,
    id: '127',
    name: 'Kannada Prabha Web Stories',
    category: 'Entertainment',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/web-stories?item-type=story',
  },
  {
    index: 39,
    id: '128',
    name: 'Kannada Prabha Videos',
    category: 'General',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/videos?item-type=story',
  },
  {
    index: 40,
    id: '129',
    name: 'Kannada Prabha Health',
    category: 'General',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/health?item-type=story',
  },
  {
    index: 41,
    id: '130',
    name: 'Kannada Prabha Food',
    category: 'General',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/food?item-type=story',
  },
  {
    index: 42,
    id: '131',
    name: 'Kannada Prabha Sports',
    category: 'Sports',
    language: 'Kannada',
    format: 'QUINTYPE',
    viaProxy: true,
    endpoint: 'https://www.kannadaprabha.com/api/v1/collections/sports?item-type=story',
  },
  {
    index: 43,
    id: '132',
    name: 'News18 Kannada OTT',
    category: 'Entertainment',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=24&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22tags.slug%22%3A%22ott%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 44,
    id: '133',
    name: 'News18 Kannada Photos',
    category: 'General',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=20&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22post_type%22%3A%22photogallery%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%2C%22categories.slug%22%3A%22national-international%22%7D',
  },
  {
    index: 45,
    id: '134',
    name: 'The420',
    category: 'Technology',
    language: 'English',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://the420.in/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 46,
    id: '135',
    name: 'Inc42',
    category: 'Technology',
    language: 'English',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://inc42.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 47,
    id: '136',
    name: 'Network Interview',
    category: 'Technology',
    language: 'English',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://networkinterview.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 48,
    id: '137',
    name: 'Suddi Bindu',
    category: 'Local',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://suddibindu.in/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 49,
    id: '138',
    name: 'Suddi Dina',
    category: 'General',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://suddidina.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 50,
    id: '139',
    name: 'Cini Suddi',
    category: 'Entertainment',
    language: 'Kannada',
    format: 'WP',
    viaProxy: true,
    endpoint: 'https://www.cinisuddi.com/wp-json/wp/v2/posts?_embed',
  },
  {
    index: 51,
    id: '140',
    name: 'News18 Kannada State',
    category: 'Local',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22state%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 52,
    id: '141',
    name: 'News18 Kannada Entertainment',
    category: 'Entertainment',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22entertainment%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 53,
    id: '142',
    name: 'News18 Kannada Lifestyle',
    category: 'General',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22lifestyle%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 54,
    id: '143',
    name: 'News18 Kannada National & World',
    category: 'General',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22national-international%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 55,
    id: '144',
    name: 'News18 Kannada Business',
    category: 'Finance',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22business%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 56,
    id: '145',
    name: 'News18 Kannada Astrology',
    category: 'General',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22astrology%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 57,
    id: '146',
    name: 'News18 Kannada Local18',
    category: 'Local',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22ff_source%22%3A%22Hyperlocal%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 58,
    id: '147',
    name: 'News18 Kannada Sports',
    category: 'Sports',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22sports%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 59,
    id: '148',
    name: 'News18 Kannada Web Stories',
    category: 'Entertainment',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint: 'https://api-lomaka.news18.com/nodeapi/v1/kan/get-webstories-list?count=10',
  },
  {
    index: 60,
    id: '149',
    name: 'News18 Kannada Jobs',
    category: 'General',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22jobs%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 61,
    id: '150',
    name: 'News18 Kannada Videos',
    category: 'General',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22videos%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 62,
    id: '151',
    name: 'News18 Kannada Explained',
    category: 'Top Stories',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22explained%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 63,
    id: '152',
    name: 'News18 Kannada Trending',
    category: 'Trending',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22trend%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 64,
    id: '153',
    name: 'News18 Kannada Tech',
    category: 'Technology',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22tech%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 65,
    id: '154',
    name: 'News18 Kannada Photogallery',
    category: 'Entertainment',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22post_type%22%3A%22photogallery%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 66,
    id: '155',
    name: 'News18 Kannada Live TV',
    category: 'Top Stories',
    language: 'Kannada',
    format: 'NEWS18',
    viaProxy: true,
    endpoint:
      'https://api-lomaka.news18.com/nodeapi/v1/kan/get-article-list?count=10&fields=story_id%2Cheadline%2Cimages%2Cimages_all_sizes%2Cgif_n18_images%2Cdisplay_headline%2Cdisplay%2Cweburl_r%2Cintro%2Cpost_type%2Clocal18_video%2Ccategories%2Cff_source%2Chas_video%2Ccreated_at%2Cupdated_at&filter=%7B%22categories.slug%22%3A%22national-international%22%2C%22post_type%22%3A%22videos%22%2C%22not%22%3A%7B%22app_only%22%3A1%7D%7D',
  },
  {
    index: 67,
    id: 'ndtv-cricket-commentary',
    name: 'NDTV Cricket Match Commentary',
    category: 'Sports',
    language: 'English',
    format: 'CRICKET-JSON',
    viaProxy: true,
    endpoint: 'https://sdata.ndtv.com/sportz/cricket/xml/{matchid}_commentary_all_{innings}.json',
  },
  {
    index: 68,
    id: 'internal-proxy-api',
    name: 'Internal CORS Proxy Route',
    category: 'System',
    language: 'Internal',
    format: 'POST-JSON',
    viaProxy: false,
    endpoint: '/api/proxy',
  },
];

// Additional regional & tech endpoints preserved from existing setup (non-conflicting with attached list)
const EXTRA_EXISTING_SOURCES: NewsSource[] = [
  {
    id: 'prajavani',
    name: 'Prajavani',
    sourceName: 'Prajavani',
    kannadaName: 'ಪ್ರಜಾವಾಣಿ',
    endpoint: 'https://www.prajavani.net/wp-json/wp/v2/posts?_embed',
    description: 'Prajavani Kannada newspaper wire.',
    category: 'Newspaper',
    language: 'kn',
    type: 'wordpress',
    format: 'wp',
    needsProxy: true,
    viaProxy: true,
    health: 'unknown',
    logo: '/assets/aistudio/images__2__07cf62ef.jpeg',
  },
  {
    id: 'dvgsuddi-com',
    name: 'DVG Suddi',
    sourceName: 'DVG Suddi',
    kannadaName: 'ಡಿವಿಜಿ ಸುದ್ದಿ',
    endpoint: 'https://dvgsuddi.com/wp-json/wp/v2/posts?_embed',
    description: 'DVG Suddi regional news wire.',
    category: 'Local',
    language: 'kn',
    type: 'wordpress',
    format: 'wp',
    needsProxy: true,
    viaProxy: true,
    health: 'unknown',
  },
  {
    id: 'kahalenews-com',
    name: 'Kahale News',
    sourceName: 'Kahale News',
    kannadaName: 'ಕಹಳೆ ನ್ಯೂಸ್',
    endpoint: 'https://kahalenews.com/wp-json/wp/v2/posts?_embed',
    description: 'Kahale News coastal & state coverage.',
    category: 'General',
    language: 'kn',
    type: 'wordpress',
    format: 'wp',
    needsProxy: true,
    viaProxy: true,
    health: 'unknown',
  },
  {
    id: 'ts2-tech',
    name: 'TS2 Tech',
    sourceName: 'TS2 Tech',
    kannadaName: 'TS2 Tech',
    endpoint: 'https://ts2.tech/wp-json/wp/v2/posts?_embed',
    description: 'Global technology and AI developments.',
    category: 'Technology',
    language: 'en',
    type: 'wordpress',
    format: 'wp',
    needsProxy: true,
    viaProxy: true,
    health: 'unknown',
  },
  {
    id: 'api-univest-in',
    name: 'Univest Finance',
    sourceName: 'Univest Finance',
    kannadaName: 'Univest Finance',
    endpoint: 'https://api.univest.in/wp-json/wp/v2/posts?_embed',
    description: 'Market & financial updates.',
    category: 'Finance',
    language: 'en',
    type: 'wordpress',
    format: 'wp',
    needsProxy: true,
    viaProxy: true,
    health: 'unknown',
  },
];

// Branding, Kannada display titles, logos, and legacy route aliases mapped by source ID
const SOURCE_BRANDING: Record<
  string,
  {
    kannadaName?: string;
    logo?: string;
    aliases?: string[];
    description?: string;
    isUtility?: boolean;
  }
> = {
  'cricket-live': {
    kannadaName: 'ಕ್ರಿಕೆಟ್ ಲೈವ್',
    description: 'Live scores, match schedules, and cricket highlights.',
  },
  '11': {
    kannadaName: 'ಹೊಸ ಕನ್ನಡ',
    logo: '/assets/aistudio/images__1__919b0bc9.jpeg',
    aliases: ['hosakannada', 'hosakannada-com'],
    description: 'Hosa Kannada digital news wire.',
  },
  '15': {
    kannadaName: 'ಲಿಕ್ವಿಡ್ ಲೈಫ್',
    description: 'Finance, equities, and market intelligence.',
  },
  '23': {
    kannadaName: 'ನ್ಯೂಸ್ ಕಾರ್ಕಳ',
    aliases: ['newskarkala-com'],
    description: 'Karkala and coastal district local news.',
  },
  '24': {
    kannadaName: 'ಎನ್‌ಪಿ ನ್ಯೂಸ್',
    aliases: ['npnewz-com'],
    description: 'NP Newz state & regional updates.',
  },
  '33': {
    kannadaName: 'ಪಬ್ಲಿಕ್ ಟಿವಿ',
    logo: '/assets/aistudio/images__2__608cc933.png',
    aliases: ['public-tv', 'publictv-in'],
    description: 'Public TV live Karnataka breaking news.',
  },
  '36': {
    kannadaName: 'ತುಳುನಾಡು ವಾರ್ತೆ',
    aliases: ['tulunaduvarthe-com'],
    description: 'Tulunadu coastal news and cultural stories.',
  },
  '37': {
    kannadaName: 'ಟಿವಿ೯ ಕನ್ನಡ',
    logo: '/assets/aistudio/images__1__7605c7ae.png',
    aliases: ['tv9', 'tv9kannada-com'],
    description: 'TV9 Kannada breaking & state headlines.',
  },
  '39': {
    kannadaName: 'ಉದಯಕಾಲ',
    description: 'Udayakala Kannada daily news wire.',
  },
  '42': {
    kannadaName: 'ಉಡುಪಿ ಎಕ್ಸ್‌ಪ್ರೆಸ್',
    logo: '/assets/aistudio/images__3__f45460f1.jpeg',
    aliases: ['udupi-express', 'udupixpress-com'],
    description: 'Udupi district express news coverage.',
  },
  '43': {
    kannadaName: 'ಉಡುಪಿ ಟೈಮ್ಸ್',
    logo: '/assets/aistudio/images__5__8a832d02.jpeg',
    aliases: ['udupi-times', 'udupitimes-com'],
    description: 'Udupi Times coastal bulletin.',
  },
  '103': {
    kannadaName: 'ನಮ್ಮೂರು ಎಕ್ಸ್‌ಪ್ರೆಸ್',
    aliases: ['nammurexpress-in'],
    description: 'Nammur Express coastal & Malnad news.',
  },
  '104': {
    kannadaName: 'TechCrunch',
    aliases: ['techcrunch-com'],
    description: 'Startups, venture capital, and technology news.',
  },
  '105': {
    kannadaName: 'ಮಂಗಳೂರಿಯನ್',
    aliases: ['mangalorean-com'],
    description: 'Mangalore city and coastal English news.',
  },
  '106': {
    kannadaName: 'ಮಂಗಳೂರು ಮಿರರ್',
    aliases: ['themangaloremirror-in'],
    description: 'The Mangalore Mirror regional news.',
  },
  '107': {
    kannadaName: 'ಬೆಳ್ತಂಗಡಿ ಸುದ್ದಿ',
    aliases: ['belthangady-suddinews-com'],
    description: 'Belthangady & Dakshina Kannada RSS feed.',
  },
  '109': {
    kannadaName: 'ವಿಶ್ವ ನ್ಯೂಸ್ 24',
    aliases: ['vishwanews24-com'],
    description: 'Vishwa News 24 Kannada news portal.',
  },
  '111': {
    kannadaName: 'ಉಡುಪಿ ಡಿಜಿಟಲ್ ನ್ಯೂಸ್',
    description: 'Udupi Digital local news updates.',
  },
  '112': {
    kannadaName: 'ಟೈಮ್ಸ್ ಆಫ್ ಕುಡ್ಲ',
    description: 'Times of Kudla coastal bulletin.',
  },
  '113': {
    kannadaName: 'Capgemini Insights',
    description: 'Enterprise technology & digital transformation.',
  },
  '114': {
    kannadaName: 'Zerodha Pulse',
    description: 'Aggregated Indian financial & market headlines.',
  },
  '115': {
    kannadaName: 'ವಿಜಯವಾಣಿ',
    logo: '/assets/aistudio/images__4__4cb37b0e.jpeg',
    aliases: ['vijayavani', 'vijayavani-net'],
    description: 'Vijayavani top stories & Karnataka headlines.',
  },
  '116': {
    kannadaName: 'Upstox Stories',
    description: 'Visual market & financial web stories.',
  },
  '28': {
    kannadaName: 'ಪ್ರಜಾವಾಣಿ ಮನರಂಜನೆ',
    description: 'Kannada entertainment & cinema desk.',
  },
  '29': {
    kannadaName: 'ಪ್ರಜಾವಾಣಿ ಹೆಚ್ಚು ಓದಿದವು',
    description: 'Most read trending Kannada stories.',
  },
  '30': {
    kannadaName: 'ಪ್ರಜಾವಾಣಿ ಪ್ರಮುಖ ಸುದ್ದಿ',
    description: 'Top breaking state headlines.',
  },
  '31': {
    kannadaName: 'ಪ್ರಜಾವಾಣಿ ಇತ್ತೀಚಿನ ಸುದ್ದಿ',
    description: 'Recent state and district wire.',
  },
  '32': {
    kannadaName: 'ಪ್ರಜಾವಾಣಿ ತಂತ್ರಜ್ಞಾನ',
    description: 'Technology & digital world in Kannada.',
  },
  '117': {
    kannadaName: 'ಉದಯವಾಣಿ ಲೇಟೆಸ್ಟ್',
    aliases: ['udayavani-com'],
    description: 'Udayavani live coastal & state news.',
  },
  '118': {
    kannadaName: 'NDTV Latest',
    description: 'NDTV national & global breaking news RSS.',
  },
  '119': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ಕ್ರಿಕೆಟ್' },
  '120': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ಕರ್ನಾಟಕ', aliases: ['kannadaprabha-com'] },
  '121': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ಸಿನಿಮಾ' },
  '122': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ದೇಶ' },
  '123': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ರಾಜಕೀಯ' },
  '124': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ವಿಶ್ವ' },
  '125': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ವಾಣಿಜ್ಯ' },
  '127': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ವೆಬ್ ಸ್ಟೋರೀಸ್' },
  '128': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ವಿಡಿಯೋಸ್' },
  '129': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ಆರೋಗ್ಯ' },
  '130': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ಆಹಾರ' },
  '131': { kannadaName: 'ಕನ್ನಡಪ್ರಭ ಕ್ರೀಡೆ' },
  '132': { kannadaName: 'ನ್ಯೂಸ್18 ಓಟಿಟಿ' },
  '133': { kannadaName: 'ನ್ಯೂಸ್18 ಫೋಟೋಸ್' },
  '134': { kannadaName: 'The420', description: 'Cybersecurity & tech policy updates.' },
  '135': { kannadaName: 'Inc42', description: 'Indian startup & tech ecosystem.' },
  '136': { kannadaName: 'Network Interview', description: 'Networking & engineering interviews.' },
  '137': { kannadaName: 'ಸುದ್ದಿ ಬಿಂದು', description: 'Suddi Bindu coastal local news.' },
  '138': { kannadaName: 'ಸುದ್ದಿ ದಿನ', description: 'Suddi Dina Kannada news wire.' },
  '139': { kannadaName: 'ಸಿನಿ ಸುದ್ದಿ', description: 'Sandalwood & cinema updates.' },
  '140': { kannadaName: 'ನ್ಯೂಸ್18 ರಾಜ್ಯ' },
  '141': { kannadaName: 'ನ್ಯೂಸ್18 ಮನರಂಜನೆ' },
  '142': { kannadaName: 'ನ್ಯೂಸ್18 ಲೈಫ್‌ಸ್ಟೈಲ್' },
  '143': { kannadaName: 'ನ್ಯೂಸ್18 ದೇಶ-ವಿದೇಶ' },
  '144': { kannadaName: 'ನ್ಯೂಸ್18 ವಾಣಿಜ್ಯ' },
  '145': { kannadaName: 'ನ್ಯೂಸ್18 ಜ್ಯೋತಿಷ್ಯ' },
  '146': { kannadaName: 'ನ್ಯೂಸ್18 ಲೋಕಲ್18' },
  '147': { kannadaName: 'ನ್ಯೂಸ್18 ಕ್ರೀಡೆ' },
  '148': { kannadaName: 'ನ್ಯೂಸ್18 ವೆಬ್ ಸ್ಟೋರೀಸ್' },
  '149': { kannadaName: 'ನ್ಯೂಸ್18 ಉದ್ಯೋಗ' },
  '150': { kannadaName: 'ನ್ಯೂಸ್18 ವಿಡಿಯೋಸ್' },
  '151': { kannadaName: 'ನ್ಯೂಸ್18 ಎಕ್ಸ್‌ಪ್ಲೇನ್ಡ್' },
  '152': { kannadaName: 'ನ್ಯೂಸ್18 ಟ್ರೆಂಡಿಂಗ್' },
  '153': { kannadaName: 'ನ್ಯೂಸ್18 ಟೆಕ್' },
  '154': { kannadaName: 'ನ್ಯೂಸ್18 ಫೋಟೋಗ್ಯಾಲರಿ' },
  '155': { kannadaName: 'ನ್ಯೂಸ್18 ಲೈವ್ ಟಿವಿ' },
  'ndtv-cricket-commentary': {
    kannadaName: 'NDTV Cricket Commentary',
    description: 'Parameterized match commentary JSON endpoint.',
    isUtility: true,
  },
  'internal-proxy-api': {
    kannadaName: 'Internal CORS Proxy',
    description: 'Internal Next.js API CORS proxy route.',
    isUtility: true,
  },
};

/**
 * Extracts the domain badge text from a URL (e.g. after www. and before .com/.in/.net)
 */
export function extractDomainBadge(url: string): string {
  if (!url || typeof url !== 'string') return 'NEWS';
  if (url.startsWith('/api/')) return 'INTERNAL';
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./i, '');
    const domainName = host.split('.')[0];
    return domainName ? domainName.toUpperCase() : host.toUpperCase();
  } catch {
    const match = url.match(/https?:\/\/(?:www\.)?([^/.]+)\./i);
    if (match && match[1]) {
      return match[1].toUpperCase();
    }
    return 'NEWS';
  }
}

function buildSourcesFromAttached(): NewsSource[] {
  const allWireSource: NewsSource = {
    id: 'all',
    name: 'All Coastal & Kannada Feeds',
    sourceName: 'All Coastal & Kannada Feeds',
    kannadaName: 'ಎಲ್ಲಾ ಕರಾವಳಿ ಮತ್ತು ಕನ್ನಡ ಸುದ್ದಿ ಮೂಲಗಳು',
    endpoint: '',
    description: 'Combined live wire across all Coastal and Kannada API endpoints.',
    category: 'General',
    language: 'kn',
    type: 'wordpress',
    format: 'wp',
    needsProxy: true,
    viaProxy: true,
    health: 'unknown',
    logo: '/assets/aistudio/images_8efc4be7.png',
  };

  const mappedAttached: NewsSource[] = ATTACHED_API_ENTRIES.map((entry) => {
    const brand = SOURCE_BRANDING[entry.id] || {};
    const lang: 'kn' | 'en' = entry.language === 'Kannada' ? 'kn' : 'en';
    const isWp =
      String(entry.format).toLowerCase() === 'wp' ||
      /\/wp-json\/wp\/v2\/posts/i.test(entry.endpoint);

    return {
      id: entry.id,
      aliases: brand.aliases,
      name: entry.name,
      sourceName: entry.name,
      kannadaName: brand.kannadaName || entry.name,
      endpoint: entry.endpoint,
      description: brand.description || `${entry.name} (${entry.category}) live news wire.`,
      category: entry.category,
      language: lang,
      type: isWp ? 'wordpress' : 'rest',
      format: isWp ? 'wp' : entry.format,
      needsProxy: entry.id === 'internal-proxy-api' ? false : true,
      viaProxy: entry.id === 'internal-proxy-api' ? false : true,
      health: 'unknown',
      isUtility: brand.isUtility || false,
      logo: brand.logo,
    };
  });

  return [allWireSource, ...mappedAttached, ...EXTRA_EXISTING_SOURCES];
}

// Single source of truth dynamically constructed from ATTACHED_API_ENTRIES + preserved extras
export const newsSources: NewsSource[] = buildSourcesFromAttached();

// Readable news sources for the landing page & reader (excludes internal/template utility endpoints)
export const readableNewsSources: NewsSource[] = newsSources.filter((s) => !s.isUtility);

// Lookup helper supporting both primary ID and legacy route aliases
export function findNewsSource(sourceId: string): NewsSource | undefined {
  if (!sourceId) return undefined;
  return newsSources.find(
    (s) => s.id === sourceId || (s.aliases && s.aliases.includes(sourceId))
  );
}
