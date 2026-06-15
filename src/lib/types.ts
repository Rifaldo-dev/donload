export interface TikTokAuthor {
	username: string;
	nickname: string;
	avatar: string;
	duration: number;
	view_count: number;
	like_count: number;
	audio_url: string;
}

export interface TikTokVideo {
	title: string;
	content_type: string;
	video_id: string;
	author: TikTokAuthor;
	download_url: string;
}

export interface TikTokError {
	error: string;
}
