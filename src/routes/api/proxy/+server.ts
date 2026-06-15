import type { RequestHandler } from './$types';

function detectPlatform(fileUrl: string): string {
	if (fileUrl.includes('tiktok') || fileUrl.includes('tikwm')) return 'tiktok';
	if (fileUrl.includes('instagram') || fileUrl.includes('cdninstagram') || fileUrl.includes('fbcdn')) return 'instagram';
	if (fileUrl.includes('youtube') || fileUrl.includes('googlevideo') || fileUrl.includes('ytimg')) return 'youtube';
	if (fileUrl.includes('twimg') || fileUrl.includes('twitter') || fileUrl.includes('snapcdn')) return 'twitter';
	if (fileUrl.includes('threads')) return 'threads';
	if (fileUrl.includes('facebook') || fileUrl.includes('fb')) return 'facebook';
	if (fileUrl.includes('pinimg') || fileUrl.includes('pinterest')) return 'pinterest';
	if (fileUrl.includes('spotify') || fileUrl.includes('musicfab')) return 'spotify';
	return 'donload';
}

export const GET: RequestHandler = async ({ url }) => {
	const fileUrl = url.searchParams.get('url');
	const type = url.searchParams.get('type') || 'video';
	const customName = url.searchParams.get('name');

	if (!fileUrl) {
		return new Response('Missing "url" parameter', { status: 400 });
	}

	try {
		const response = await fetch(fileUrl, {
			headers: {
				'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
				'Referer': 'https://www.tiktok.com/'
			}
		});

		if (!response.ok) {
			return new Response('Failed to fetch file', { status: 502 });
		}

		const contentType = type === 'audio' ? 'audio/mpeg' : type === 'image' ? 'image/jpeg' : 'video/mp4';
		const ext = type === 'audio' ? 'mp3' : type === 'image' ? 'jpg' : 'mp4';

		const platform = detectPlatform(fileUrl);
		const filename = customName
			? `${customName}.${ext}`
			: `${platform}_${Date.now()}.${ext}`;

		return new Response(response.body, {
			headers: {
				'Content-Type': contentType,
				'Content-Disposition': `attachment; filename="${filename}"`,
				'Content-Length': response.headers.get('Content-Length') || ''
			}
		});
	} catch {
		return new Response('Error proxying file', { status: 500 });
	}
};
