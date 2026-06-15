import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import axios from 'axios';
import * as cheerio from 'cheerio';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36';

function extractFileId(url: string): string | null {
	// Formats:
	// https://drive.google.com/file/d/FILE_ID/view
	// https://drive.google.com/open?id=FILE_ID
	// https://drive.google.com/uc?id=FILE_ID
	const patterns = [
		/\/file\/d\/([A-Za-z0-9_-]+)/,
		/[?&]id=([A-Za-z0-9_-]+)/,
		/\/d\/([A-Za-z0-9_-]+)/
	];
	for (const p of patterns) {
		const match = url.match(p);
		if (match) return match[1];
	}
	return null;
}

async function fetchGDrive(gUrl: string) {
	const fileId = extractFileId(gUrl);
	if (!fileId) return null;

	// Get file metadata from the confirm page
	const confirmUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
	const { data: html, headers } = await axios.get(confirmUrl, {
		headers: { 'user-agent': UA },
		maxRedirects: 0,
		validateStatus: (s) => s < 400 || s === 303
	});

	// Check if it redirected directly (small file)
	if (headers.location) {
		return {
			filename: `gdrive_${fileId}`,
			filesize: '',
			download_url: headers.location
		};
	}

	// For larger files, Google shows a confirm page
	const $ = cheerio.load(html);

	const filename = $('span.uc-name-size a').text().trim() ||
		$('#uc-text .uc-filename').text().trim() ||
		$('title').text().replace(' - Google Drive', '').trim() || `file_${fileId}`;

	const filesize = $('span.uc-name-size span').text().replace(/[()]/g, '').trim() || '';

	// Get confirm token for large files
	const confirmToken = $('input[name="confirm"]').val() ||
		$('#download-form input[name="confirm"]').val() ||
		html.match(/confirm=([0-9A-Za-z_-]+)/)?.[1] || '';

	let downloadUrl: string;
	if (confirmToken) {
		downloadUrl = `https://drive.google.com/uc?export=download&confirm=${confirmToken}&id=${fileId}`;
	} else {
		// Try direct download link
		const formAction = $('form#download-form').attr('action');
		if (formAction) {
			downloadUrl = formAction.startsWith('http') ? formAction : `https://drive.google.com${formAction}`;
		} else {
			downloadUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;
		}
	}

	return { filename, filesize, download_url: downloadUrl };
}

export const GET: RequestHandler = async ({ url }) => {
	const gUrl = url.searchParams.get('url');

	if (!gUrl) return json({ error: 'Parameter "url" is required' }, { status: 400 });
	if (!gUrl.includes('drive.google.com') && !gUrl.includes('docs.google.com')) {
		return json({ error: 'Please provide a valid Google Drive URL' }, { status: 400 });
	}

	try {
		const result = await fetchGDrive(gUrl);
		if (result) return json({ success: true, ...result });
	} catch { /* continue */ }

	return json({ error: 'Failed to fetch Google Drive file. Make sure the file is public.' }, { status: 502 });
};
