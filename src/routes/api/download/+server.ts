import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { TikTokVideo } from '$lib/types';

interface ApiResult {
	success: boolean;
	data?: TikTokVideo;
}

async function tryTdownV4(tiktokUrl: string): Promise<ApiResult> {
	try {
		const apiUrl = `https://tdownv4.sl-bjs.workers.dev/?down=${encodeURIComponent(tiktokUrl)}`;
		const response = await fetch(apiUrl, { signal: AbortSignal.timeout(10000) });

		if (!response.ok) return { success: false };

		const data = await response.json();
		if (!data.download_url) return { success: false };

		return { success: true, data };
	} catch {
		return { success: false };
	}
}

async function tryTiklydown(tiktokUrl: string): Promise<ApiResult> {
	try {
		const apiUrl = `https://api.tiklydown.eu.org/api/download?url=${encodeURIComponent(tiktokUrl)}`;
		const response = await fetch(apiUrl, { signal: AbortSignal.timeout(10000) });

		if (!response.ok) return { success: false };

		const data = await response.json();

		// Normalize response to our format
		const normalized: TikTokVideo = {
			title: data.title || data.desc || '',
			content_type: 'video',
			video_id: data.id || '',
			author: {
				username: data.author?.unique_id || data.author?.username || '',
				nickname: data.author?.nickname || data.author?.name || '',
				avatar: data.author?.avatar || '',
				duration: data.duration || data.video?.duration || 0,
				view_count: data.play_count || data.stats?.playCount || 0,
				like_count: data.like_count || data.stats?.diggCount || 0,
				audio_url: data.music || data.audio?.url || data.music_info?.play || ''
			},
			download_url: data.video || data.video?.noWatermark || data.hdVideo || ''
		};

		if (!normalized.download_url) return { success: false };

		return { success: true, data: normalized };
	} catch {
		return { success: false };
	}
}

async function tryTikwm(tiktokUrl: string): Promise<ApiResult> {
	try {
		const response = await fetch('https://www.tikwm.com/api/', {
			method: 'POST',
			headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
			body: `url=${encodeURIComponent(tiktokUrl)}`,
			signal: AbortSignal.timeout(10000)
		});

		if (!response.ok) return { success: false };

		const result = await response.json();
		const data = result.data;

		if (!data) return { success: false };

		// Normalize response to our format
		const normalized: TikTokVideo = {
			title: data.title || '',
			content_type: 'video',
			video_id: data.id || '',
			author: {
				username: data.author?.unique_id || '',
				nickname: data.author?.nickname || '',
				avatar: data.author?.avatar || '',
				duration: data.duration || 0,
				view_count: data.play_count || 0,
				like_count: data.digg_count || 0,
				audio_url: data.music || ''
			},
			download_url: data.play || data.hdplay || ''
		};

		if (!normalized.download_url) return { success: false };

		return { success: true, data: normalized };
	} catch {
		return { success: false };
	}
}

export const GET: RequestHandler = async ({ url }) => {
	const tiktokUrl = url.searchParams.get('url');

	if (!tiktokUrl) {
		return json({ error: 'Parameter "url" is required' }, { status: 400 });
	}

	// Try each API in order (fallback chain)
	const apis = [tryTikwm, tryTdownV4, tryTiklydown];

	for (const apiFn of apis) {
		const result = await apiFn(tiktokUrl);
		if (result.success && result.data) {
			return json(result.data);
		}
	}

	return json({ error: 'All download APIs are currently unavailable. Please try again later.' }, { status: 502 });
};
