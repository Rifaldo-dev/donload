import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import axios from 'axios';
import * as cheerio from 'cheerio';

async function trySSSTwitter(tweetUrl: string) {
	const form = new URLSearchParams({
		id: tweetUrl,
		locale: 'en',
		tt: 'dHl6Ylg4'
	});

	const { data: html } = await axios.post('https://ssstwitter.com/r', form.toString(), {
		headers: {
			'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'origin': 'https://ssstwitter.com',
			'referer': 'https://ssstwitter.com/en',
			'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
			'hx-request': 'true',
			'hx-target': 'target',
			'hx-trigger': '_gcaptcha_pt'
		},
		timeout: 15000
	});

	if (!html) return null;

	const $ = cheerio.load(typeof html === 'string' ? html : '');
	const title = $('p.maintext, .result_overlay p').first().text().trim() || null;
	const thumbnail = $('img.result_img, .result_overlay img, img[src*="twimg"]').first().attr('src') || null;

	const videos: { quality: string; url: string }[] = [];
	const images: { url: string }[] = [];

	// Video download links
	$('a.download_link, a.pure-button, a[href*=".mp4"]').each((_, el) => {
		const href = $(el).attr('href');
		const text = $(el).text().trim();
		if (!href || href === '#' || href.includes('ssstwitter')) return;

		if (href.includes('.mp4') || href.includes('video') || text.toLowerCase().includes('mp4') || text.toLowerCase().includes('download')) {
			const qMatch = text.match(/(\d+p)/i);
			if (!videos.find(v => v.url === href)) {
				videos.push({ quality: qMatch ? qMatch[1] : (text || 'HD'), url: href });
			}
		}
	});

	// Image links
	$('a[href*=".jpg"], a[href*=".png"], img[src*="pbs.twimg"]').each((_, el) => {
		const url = $(el).attr('href') || $(el).attr('src');
		if (url && !images.find(i => i.url === url)) {
			images.push({ url });
		}
	});

	if (videos.length === 0 && images.length === 0) return null;
	videos.sort((a, b) => (parseInt(b.quality) || 0) - (parseInt(a.quality) || 0));
	return { title, thumbnail, videos, images };
}

async function tryTwDown(tweetUrl: string) {
	const form = new URLSearchParams({ URL: tweetUrl });

	const { data: html } = await axios.post('https://twdown.net/download.php', form.toString(), {
		headers: {
			'content-type': 'application/x-www-form-urlencoded',
			'origin': 'https://twdown.net',
			'referer': 'https://twdown.net/',
			'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
		},
		timeout: 15000
	});

	if (!html) return null;

	const $ = cheerio.load(html);
	const videos: { quality: string; url: string }[] = [];

	$('a[href*=".mp4"], a[href*="video.twimg"]').each((_, el) => {
		const href = $(el).attr('href');
		const text = $(el).closest('tr').find('td').first().text().trim() || $(el).text().trim();
		if (href && !videos.find(v => v.url === href)) {
			videos.push({ quality: text || 'HD', url: href });
		}
	});

	if (videos.length === 0) return null;
	return { title: null, thumbnail: null, videos, images: [] as { url: string }[] };
}

async function trySaveTwitter(tweetUrl: string) {
	const form = new URLSearchParams({ q: tweetUrl, lang: 'en', cftoken: '' });

	const { data } = await axios.post('https://savetwitter.net/api/ajaxSearch', form.toString(), {
		headers: {
			'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'origin': 'https://savetwitter.net',
			'referer': 'https://savetwitter.net/en4',
			'x-requested-with': 'XMLHttpRequest',
			'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
		},
		timeout: 15000
	});

	if (data.status !== 'ok' || !data.data) return null;

	const $ = cheerio.load(data.data);
	const title = $('.tw-middle h3').first().text().trim() || null;
	const thumbnail = $('.thumbnail img, .download-items__thumb img').first().attr('src') || null;

	const videos: { quality: string; url: string }[] = [];
	const images: { url: string }[] = [];

	$('.tw-button-dl, a.download').each((_, el) => {
		const href = $(el).attr('href');
		const text = $(el).text().trim();
		if (!href || href === '#') return;
		if (text.includes('MP4') || href.includes('.mp4')) {
			const q = text.match(/\((\d+p)\)/);
			videos.push({ quality: q ? q[1] : 'HD', url: href });
		}
	});

	$('.photo-list img').each((_, img) => {
		const src = $(img).attr('src');
		if (src) images.push({ url: src });
	});

	if (videos.length === 0 && images.length === 0) return null;
	videos.sort((a, b) => (parseInt(b.quality) || 0) - (parseInt(a.quality) || 0));
	return { title, thumbnail, videos, images };
}

export const GET: RequestHandler = async ({ url }) => {
	const tweetUrl = url.searchParams.get('url');

	if (!tweetUrl) return json({ error: 'Parameter "url" is required' }, { status: 400 });
	if (!tweetUrl.includes('twitter.com') && !tweetUrl.includes('x.com')) {
		return json({ error: 'Please provide a valid Twitter/X URL' }, { status: 400 });
	}

	try {
		const result = await trySSSTwitter(tweetUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	try {
		const result = await tryTwDown(tweetUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	try {
		const result = await trySaveTwitter(tweetUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	return json({ error: 'Failed to fetch Twitter content. Make sure the tweet is public.' }, { status: 502 });
};
