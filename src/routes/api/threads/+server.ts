import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import axios from 'axios';
import * as cheerio from 'cheerio';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';

async function tryLoveThreads(postUrl: string) {
	const form = new URLSearchParams({
		q: postUrl,
		t: 'media',
		lang: 'en'
	});

	const { data } = await axios.post('https://lovethreads.net/api/ajaxSearch', form.toString(), {
		headers: {
			'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'origin': 'https://lovethreads.net',
			'referer': 'https://lovethreads.net/en',
			'x-requested-with': 'XMLHttpRequest',
			'user-agent': UA
		},
		timeout: 15000
	});

	if (data.status !== 'ok' || !data.data) return null;

	const $ = cheerio.load(data.data);

	// Extract caption/text
	const caption = $('.download-items__txt, .result-text, p.maintext').first().text().trim() ||
		$('h3, .title').first().text().trim() || '';

	const photos: { thumbnail: string; url: string }[] = [];
	const videos: { thumbnail: string; url: string }[] = [];

	$('.download-box > li').each((_, li) => {
		const item = $(li);

		// PHOTO
		if (item.find('.icon-dlimage').length) {
			const thumbnail = item.find('.download-items__thumb img').attr('src') || '';
			// Get best resolution
			let bestUrl = '';
			let bestSize = 0;
			item.find('.photo-option option').each((__, opt) => {
				const url = $(opt).attr('value');
				const label = $(opt).text().trim();
				if (!url || !label.includes('x')) return;
				const [w, h] = label.split('x').map(Number);
				const size = w * h;
				if (size > bestSize) {
					bestSize = size;
					bestUrl = url;
				}
			});
			if (bestUrl) {
				photos.push({ thumbnail, url: bestUrl });
			}
		}

		// VIDEO
		if (item.find('.icon-dlvideo').length) {
			const thumbnail = item.find('.download-items__thumb img').attr('src') || '';
			const videoUrl = item.find('a[title="Download Video"]').attr('href') ||
				item.find('.download-items__btn a').first().attr('href');
			if (videoUrl) {
				videos.push({ thumbnail, url: videoUrl });
			}
		}
	});

	if (photos.length === 0 && videos.length === 0) return null;
	return { caption, photos, videos };
}

export const GET: RequestHandler = async ({ url }) => {
	const postUrl = url.searchParams.get('url');

	if (!postUrl) return json({ error: 'Parameter "url" is required' }, { status: 400 });
	if (!postUrl.includes('threads.net') && !postUrl.includes('threads.com')) return json({ error: 'Please provide a valid Threads URL' }, { status: 400 });

	try {
		const result = await tryLoveThreads(postUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	return json({ error: 'Failed to fetch Threads content. Make sure the post is public.' }, { status: 502 });
};
