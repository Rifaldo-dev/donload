import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import axios from 'axios';
import * as cheerio from 'cheerio';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';

async function tryKlickaud(scUrl: string) {
	// Step 1: POST to klickaud to get download page
	const form = new URLSearchParams({ value: scUrl });

	const { data: html } = await axios.post('https://www.klickaud.org/download.php', form.toString(), {
		headers: {
			'content-type': 'application/x-www-form-urlencoded',
			'origin': 'https://www.klickaud.org',
			'referer': 'https://www.klickaud.org/',
			'user-agent': UA
		},
		timeout: 15000
	});

	if (!html) return null;

	const $ = cheerio.load(html);

	const title = $('h1, .song-title, b').first().text().trim() || '';
	const thumbnail = $('img[src*="artworks"], img[src*="i1.sndcdn"]').first().attr('src') || '';
	const duration = $('span:contains("Duration"), .duration').first().text().replace('Duration:', '').trim() || '';

	// Find MP3 download links
	const downloads: { quality: string; url: string }[] = [];

	$('a[href*=".mp3"], a[href*="sndcdn"], a[download], a.download-btn, table a[href]').each((_, el) => {
		const href = $(el).attr('href');
		const text = $(el).text().trim();
		if (href && (href.includes('.mp3') || href.includes('sndcdn') || href.includes('media'))) {
			if (!downloads.find(d => d.url === href)) {
				downloads.push({ quality: text || 'MP3', url: href });
			}
		}
	});

	if (downloads.length === 0) return null;

	return { title, thumbnail, duration, downloads };
}

async function trySCToMp3(scUrl: string) {
	const form = new URLSearchParams({ url: scUrl });

	const { data } = await axios.post('https://sctomp3.net/api/convert', form.toString(), {
		headers: {
			'content-type': 'application/x-www-form-urlencoded',
			'origin': 'https://sctomp3.net',
			'referer': 'https://sctomp3.net/',
			'user-agent': UA
		},
		timeout: 15000
	});

	if (!data || !data.url) return null;

	return {
		title: data.title || data.name || '',
		thumbnail: data.thumbnail || data.artwork || '',
		duration: data.duration || '',
		downloads: [{ quality: 'MP3 128kbps', url: data.url }]
	};
}

export const GET: RequestHandler = async ({ url }) => {
	const scUrl = url.searchParams.get('url');

	if (!scUrl) return json({ error: 'Parameter "url" is required' }, { status: 400 });
	if (!scUrl.includes('soundcloud.com')) return json({ error: 'Please provide a valid SoundCloud URL' }, { status: 400 });

	try {
		const result = await tryKlickaud(scUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	try {
		const result = await trySCToMp3(scUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	return json({ error: 'Failed to fetch SoundCloud content.' }, { status: 502 });
};
