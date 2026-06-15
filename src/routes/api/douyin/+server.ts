import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import axios from 'axios';
import * as cheerio from 'cheerio';

async function fetchDouyin(douyinUrl: string) {
	const params = new URLSearchParams({
		q: douyinUrl,
		lang: 'en',
		cftoken: ''
	});

	const { data } = await axios.post('https://tikvideo.app/api/ajaxSearch', params.toString(), {
		headers: {
			'accept': '*/*',
			'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
			'x-requested-with': 'XMLHttpRequest',
			'Referer': 'https://tikvideo.app/en/download-douyin-video',
			'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
		},
		timeout: 15000
	});

	if (data.status !== 'ok' || !data.data) return null;

	const $ = cheerio.load(data.data);

	const thumbnail = $('.tik-left .thumbnail .image-tik img').attr('src') || '';
	const title = $('.tik-left .thumbnail .content h3').text().trim() || '';
	const duration = $('.tik-left .thumbnail .content p').text().trim() || '';

	const links: { label: string; url: string }[] = [];
	$('.tik-right .dl-action a.tik-button-dl').each((_, el) => {
		const label = $(el).text().trim();
		const url = $(el).attr('href');
		if (url && !label.toLowerCase().includes('profile')) {
			links.push({ label, url });
		}
	});

	if (links.length === 0) return null;

	return { title, duration, thumbnail, links };
}

export const GET: RequestHandler = async ({ url }) => {
	const douyinUrl = url.searchParams.get('url');

	if (!douyinUrl) return json({ error: 'Parameter "url" is required' }, { status: 400 });
	if (!douyinUrl.includes('douyin.com')) return json({ error: 'Please provide a valid Douyin URL' }, { status: 400 });

	try {
		const result = await fetchDouyin(douyinUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	return json({ error: 'Failed to fetch Douyin content.' }, { status: 502 });
};
