import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import axios from 'axios';
import * as cheerio from 'cheerio';

async function trySnapSave(fbUrl: string) {
	const form = new URLSearchParams({ url: fbUrl });

	const { data: html } = await axios.post('https://snapsave.app/action.php', form.toString(), {
		headers: {
			'content-type': 'application/x-www-form-urlencoded',
			'origin': 'https://snapsave.app',
			'referer': 'https://snapsave.app/',
			'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
		},
		timeout: 15000
	});

	if (!html) return null;

	// Try to decode the obfuscated response
	const items: { download_url: string; thumbnail: string; type: string; quality: string }[] = [];

	// Extract URLs from the response (snapsave returns obfuscated JS with URLs)
	const urlMatches = [...html.matchAll(/https?:\/\/[^"'\s\\<>]+/g)];
	for (const match of urlMatches) {
		let url = match[0].replace(/\\u0026/g, '&').replace(/\\\//g, '/').replace(/\\u003d/g, '=');
		if (url.includes('snapsave') || url.includes('action.php') || url.includes('google')) continue;
		if (url.includes('.mp4') || url.includes('fbcdn') || url.includes('video') || url.includes('scontent')) {
			if (!items.find(i => i.download_url === url)) {
				const isHD = url.includes('720') || url.includes('1080') || url.includes('hd');
				items.push({ download_url: url, thumbnail: '', type: 'video', quality: isHD ? 'HD' : 'SD' });
			}
		}
	}

	return items.length > 0 ? items : null;
}

async function tryFDown(fbUrl: string) {
	const form = new URLSearchParams({ URLz: fbUrl });

	const { data: html } = await axios.post('https://fdown.net/download.php', form.toString(), {
		headers: {
			'content-type': 'application/x-www-form-urlencoded',
			'origin': 'https://fdown.net',
			'referer': 'https://fdown.net/',
			'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
		},
		timeout: 15000
	});

	if (!html) return null;

	const $ = cheerio.load(html);
	const items: { download_url: string; thumbnail: string; type: string; quality: string }[] = [];

	$('a[href*=".mp4"], a[href*="fbcdn"], a[href*="video"]').each((_, el) => {
		const href = $(el).attr('href');
		const text = $(el).text().trim();
		if (href && !items.find(i => i.download_url === href)) {
			items.push({
				download_url: href,
				thumbnail: '',
				type: 'video',
				quality: text.includes('HD') ? 'HD' : 'SD'
			});
		}
	});

	return items.length > 0 ? items : null;
}

export const GET: RequestHandler = async ({ url }) => {
	const fbUrl = url.searchParams.get('url');

	if (!fbUrl) return json({ error: 'Parameter "url" is required' }, { status: 400 });
	if (!fbUrl.includes('facebook.com') && !fbUrl.includes('fb.com') && !fbUrl.includes('fb.watch')) {
		return json({ error: 'Please provide a valid Facebook URL' }, { status: 400 });
	}

	try {
		const result = await trySnapSave(fbUrl);
		if (result) return json({ success: true, items: result });
	} catch { /* continue */ }

	try {
		const result = await tryFDown(fbUrl);
		if (result) return json({ success: true, items: result });
	} catch { /* continue */ }

	return json({ error: 'Failed to fetch Facebook content. Make sure the video is public.' }, { status: 502 });
};
