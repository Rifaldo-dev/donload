import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import axios from 'axios';
import * as cheerio from 'cheerio';

async function trySavePin(pinUrl: string) {
	const encodedUrl = encodeURIComponent(pinUrl);
	const fullUrl = `https://www.savepin.app/download.php?url=${encodedUrl}&lang=en&type=redirect`;

	const { data: html } = await axios.get(fullUrl, {
		headers: {
			'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
			'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
			'referer': 'https://www.savepin.app/'
		},
		timeout: 15000
	});

	const $ = cheerio.load(html);
	const title = $('h1').first().text().trim() || 'Pinterest Media';
	const thumbnail = $('.image-container img').attr('src') || '';
	const results: { quality: string; format: string; url: string }[] = [];

	$('tbody tr').each((_, el) => {
		const quality = $(el).find('.video-quality').text().trim();
		const format = $(el).find('td:nth-child(2)').text().trim();
		const href = $(el).find('a').attr('href');
		if (href) {
			const directUrl = decodeURIComponent(href.split('url=')[1] || href);
			if (quality && directUrl) {
				results.push({ quality, format, url: directUrl });
			}
		}
	});

	// Also look for direct download links
	$('a[href*="pinimg.com"], a[download]').each((_, el) => {
		const href = $(el).attr('href');
		const text = $(el).text().trim();
		if (href && !results.find(r => r.url === href)) {
			results.push({ quality: text || 'Original', format: href.includes('.mp4') ? 'mp4' : 'jpg', url: href });
		}
	});

	if (results.length === 0) return null;
	return { title, thumbnail, downloads: results };
}

export const GET: RequestHandler = async ({ url }) => {
	const pinUrl = url.searchParams.get('url');

	if (!pinUrl) {
		return json({ error: 'Parameter "url" is required' }, { status: 400 });
	}

	if (!pinUrl.includes('pinterest.com') && !pinUrl.includes('pin.it')) {
		return json({ error: 'Please provide a valid Pinterest URL' }, { status: 400 });
	}

	try {
		const result = await trySavePin(pinUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	return json({ error: 'Failed to fetch Pinterest content.' }, { status: 502 });
};
