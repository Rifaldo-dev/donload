import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import axios from 'axios';
import * as cheerio from 'cheerio';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';

async function fetchMediafire(mfUrl: string) {
	const { data: html } = await axios.get(mfUrl, {
		headers: {
			'user-agent': UA,
			'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
		},
		timeout: 15000
	});

	if (!html) return null;

	const $ = cheerio.load(html);

	const downloadUrl = $('#downloadButton').attr('href') ||
		$('a.input.pops498').attr('href') ||
		$('a[aria-label="Download file"]').attr('href') || '';

	const filename = $('.dl-btn-label').text().trim() ||
		$('.filename').text().trim() ||
		$('title').text().replace(' - MediaFire', '').trim() || '';

	const filesize = $('.dl-info .details li:first-child span').text().trim() ||
		$('.details .file-size').text().trim() || '';

	if (!downloadUrl) return null;

	return { filename, filesize, download_url: downloadUrl };
}

export const GET: RequestHandler = async ({ url }) => {
	const mfUrl = url.searchParams.get('url');

	if (!mfUrl) return json({ error: 'Parameter "url" is required' }, { status: 400 });
	if (!mfUrl.includes('mediafire.com')) return json({ error: 'Please provide a valid MediaFire URL' }, { status: 400 });

	try {
		const result = await fetchMediafire(mfUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	return json({ error: 'Failed to fetch MediaFire link. Make sure the file exists and is not private.' }, { status: 502 });
};
