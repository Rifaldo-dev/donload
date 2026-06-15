import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import axios from 'axios';
import * as cheerio from 'cheerio';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';

async function trySaveInsta(igUrl: string) {
	// Step 1: Fetch main page to extract JS tokens
	const { data: pageHtml } = await axios.get('https://saveinsta.to/en/highlights', {
		headers: {
			'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
			'accept-language': 'en-US,en;q=0.9',
			'referer': 'https://www.google.com/',
			'user-agent': UA
		},
		timeout: 15000
	});

	// Extract tokens from script block
	const scriptMatch = pageHtml.match(/<script[^>]*>var\s+k_url_search="[^"]+"(.*?)<\/script>/s);
	if (!scriptMatch) return null;

	const scriptBlock = scriptMatch[1];
	const kExp = scriptBlock.match(/k_exp\s*=\s*"([^"]+)"/)?.[1] || '';
	const kToken = scriptBlock.match(/k_token\s*=\s*"([^"]+)"/)?.[1] || '';

	if (!kExp || !kToken) return null;

	// Step 2: Get CF token from userverify
	const { data: verifyData } = await axios.post('https://saveinsta.to/api/userverify',
		`url=${encodeURIComponent(igUrl)}`,
		{
			headers: {
				'accept': '*/*',
				'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
				'origin': 'https://saveinsta.to',
				'referer': 'https://saveinsta.to/en/video',
				'user-agent': UA,
				'x-requested-with': 'XMLHttpRequest'
			},
			timeout: 10000
		}
	);

	const cftoken = verifyData?.token || '';

	// Step 3: Request media download via ajaxSearch
	const form = new URLSearchParams({
		k_exp: kExp,
		k_token: kToken,
		q: igUrl,
		t: 'media',
		lang: 'en',
		v: 'v2',
		cftoken: cftoken
	});

	const { data: searchData } = await axios.post('https://saveinsta.to/api/ajaxSearch', form.toString(), {
		headers: {
			'accept': '*/*',
			'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'origin': 'https://saveinsta.to',
			'referer': 'https://saveinsta.to/en/highlights',
			'user-agent': UA,
			'x-requested-with': 'XMLHttpRequest'
		},
		timeout: 15000
	});

	if (searchData?.status !== 'ok' || !searchData?.data) return null;

	// Step 4: Parse the HTML response
	const $ = cheerio.load(searchData.data);
	const items: { download_url: string; thumbnail: string; type: string }[] = [];

	$('ul.download-box > li, .download-box > li').each((_, li) => {
		const $li = $(li);
		const thumb = $li.find('.download-items__thumb img').attr('src') ||
			$li.find('.download-items__thumb img').attr('data-src') || '';

		// Check for video
		const videoLink = $li.find('a[video]').attr('href') ||
			$li.find('a:contains("Download Video")').attr('href') ||
			$li.find('.download-items__btn a').first().attr('href');

		const hasVideoIcon = $li.find('.icon-dlvideo, i[class*="video"]').length > 0;
		const hasImageIcon = $li.find('.icon-dlimage, i[class*="image"]').length > 0;

		if (hasVideoIcon || (videoLink && videoLink.includes('.mp4'))) {
			if (videoLink && videoLink !== '#') {
				items.push({ download_url: videoLink, thumbnail: thumb, type: 'video' });
			}
		} else if (hasImageIcon) {
			// Get image resolutions from select
			const resolutions: string[] = [];
			$li.find('.photo-option select option, select option').each((_, opt) => {
				const val = $(opt).attr('value');
				if (val && val.startsWith('http')) resolutions.push(val);
			});

			if (resolutions.length > 0) {
				// Use highest resolution (first option usually)
				items.push({ download_url: resolutions[0], thumbnail: thumb, type: 'image' });
			} else if (thumb && thumb.startsWith('http')) {
				items.push({ download_url: thumb, thumbnail: thumb, type: 'image' });
			}
		} else {
			// Fallback: try to find any download link
			const anyLink = $li.find('.download-items__btn a[href]').first().attr('href');
			if (anyLink && anyLink !== '#' && anyLink.startsWith('http')) {
				const isVid = anyLink.includes('.mp4') || anyLink.includes('video');
				items.push({ download_url: anyLink, thumbnail: thumb, type: isVid ? 'video' : 'image' });
			}
		}
	});

	return items.length > 0 ? items : null;
}

export const GET: RequestHandler = async ({ url }) => {
	const igUrl = url.searchParams.get('url');

	if (!igUrl) return json({ error: 'Parameter "url" is required' }, { status: 400 });
	if (!igUrl.includes('instagram.com')) return json({ error: 'Please provide a valid Instagram URL' }, { status: 400 });

	// Clean URL - remove tracking params
	const cleanUrl = igUrl.split('?')[0].replace(/\/$/, '') + '/';

	try {
		const result = await trySaveInsta(cleanUrl);
		if (result) return json({ success: true, items: result });
	} catch (e) {
		console.error('SaveInsta error:', e instanceof Error ? e.message : e);
	}

	return json({ error: 'Failed to fetch Instagram content. Make sure the URL is valid and the post is public.' }, { status: 502 });
};
