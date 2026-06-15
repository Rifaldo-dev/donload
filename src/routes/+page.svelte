<script lang="ts">
	let url = $state('');
	let loading = $state(false);
	let error = $state('');
	let platform = $state('');
	let result: Record<string, unknown> | null = $state(null);

	function detectPlatform(input: string): string {
		if (input.includes('tiktok.com') || input.includes('vt.tiktok')) return 'tiktok';
		if (input.includes('instagram.com')) return 'instagram';
		if (input.includes('twitter.com') || input.includes('x.com')) return 'twitter';
		if (input.includes('threads.com') || input.includes('threads.net')) return 'threads';
		if (input.includes('facebook.com') || input.includes('fb.com') || input.includes('fb.watch')) return 'facebook';
		if (input.includes('pinterest.com') || input.includes('pin.it')) return 'pinterest';
		if (input.includes('douyin.com')) return 'douyin';
		if (input.includes('soundcloud.com')) return 'soundcloud';
		if (input.includes('mediafire.com')) return 'mediafire';
		if (input.includes('drive.google.com') || input.includes('docs.google.com')) return 'gdrive';
		return '';
	}

	function getApiUrl(p: string, link: string): string {
		const encoded = encodeURIComponent(link);
		switch (p) {
			case 'tiktok': return `/api/download?url=${encoded}`;
			case 'instagram': return `/api/instagram?url=${encoded}`;
			case 'twitter': return `/api/twitter?url=${encoded}`;
			case 'threads': return `/api/threads?url=${encoded}`;
			case 'facebook': return `/api/facebook?url=${encoded}`;
			case 'pinterest': return `/api/pinterest?url=${encoded}`;
			case 'douyin': return `/api/douyin?url=${encoded}`;
			case 'soundcloud': return `/api/soundcloud?url=${encoded}`;
			case 'mediafire': return `/api/mediafire?url=${encoded}`;
			case 'gdrive': return `/api/gdrive?url=${encoded}`;
			default: return '';
		}
	}

	async function handleDownload() {
		if (!url.trim()) { error = 'Paste a URL to download'; return; }

		const p = detectPlatform(url.trim());
		if (!p) { error = 'Platform not supported. Try TikTok, Instagram, Twitter/X, Threads, Facebook, Pinterest, Douyin, SoundCloud, or MediaFire.'; return; }

		platform = p;
		loading = true;
		error = '';
		result = null;

		try {
			const res = await fetch(getApiUrl(p, url.trim()));
			const data = await res.json();
			if (!res.ok) { error = data.error || 'Failed to fetch content'; return; }
			result = data;
		} catch { error = 'Network error. Please try again.'; }
		finally { loading = false; }
	}

	function proxyUrl(link: string, type: string, name?: string) {
		let u = `/api/proxy?url=${encodeURIComponent(link)}&type=${type}`;
		if (name) {
			// Clean filename: remove special chars, limit length
			const clean = name.replace(/[^\w\s-]/g, '').replace(/\s+/g, '_').substring(0, 60).trim();
			if (clean) u += `&name=${encodeURIComponent(clean)}`;
		}
		return u;
	}

	function getTitle(): string {
		if (!result) return '';
		return String(result.title || result.name || result.caption || '');
	}

	let visitors = $state(0);

	import { onMount } from 'svelte';
	onMount(async () => {
		try {
			const res = await fetch('https://countapi.mileshilliard.com/api/v1/hit/donload_app_visitors');
			const data = await res.json();
			visitors = parseInt(data.value) || 0;
		} catch { /* ignore */ }
	});
</script>

<div class="app">
	<div class="logo"><i class="fa-solid fa-download"></i> Donload</div>
	<p class="tagline">Paste a link, download anything</p>

	<div class="search-box">
		<form onsubmit={(e) => { e.preventDefault(); handleDownload(); }}>
			<div class="input-wrap">
				<input
					type="text"
					bind:value={url}
					placeholder="Paste URL here..."
					disabled={loading}
				/>
				<button type="submit" disabled={loading}>
					{#if loading}<span class="spinner"></span>{:else}<i class="fa-solid fa-download"></i>{/if}
					{loading ? 'Wait...' : 'Download'}
				</button>
			</div>
		</form>
	</div>

	<div class="platforms">
		<span><i class="fa-brands fa-tiktok"></i> TikTok</span>
		<span><i class="fa-brands fa-instagram"></i> Instagram</span>
		<span><i class="fa-brands fa-x-twitter"></i> Twitter</span>
		<span><i class="fa-brands fa-threads"></i> Threads</span>
		<span><i class="fa-brands fa-facebook"></i> Facebook</span>
		<span><i class="fa-brands fa-pinterest"></i> Pinterest</span>
		<span><i class="fa-solid fa-music"></i> Douyin</span>
		<span><i class="fa-brands fa-soundcloud"></i> SoundCloud</span>
		<span><i class="fa-solid fa-fire"></i> MediaFire</span>
		<span><i class="fa-brands fa-google-drive"></i> GDrive</span>
	</div>

	{#if visitors > 0}
		<p class="visitor-count"><i class="fa-solid fa-users"></i> {visitors.toLocaleString()} visitors</p>
	{/if}

	{#if error}
		<div class="error"><i class="fa-solid fa-triangle-exclamation"></i> {error}</div>
	{/if}

	{#if result}
		<div class="result">
			<!-- TIKTOK -->
			{#if platform === 'tiktok' && result.download_url}
				<div class="card">
					{#if result.author && typeof result.author === 'object'}
						{@const author = result.author as Record<string, unknown>}
						<div class="card-header">
							{#if author.avatar}<img src={String(author.avatar)} alt="" />{/if}
							<div class="info">
								<strong>{author.nickname || ''}</strong>
								<span>@{author.username || ''}</span>
							</div>
						</div>
					{/if}
					<!-- svelte-ignore a11y_media_has_caption -->
					<video controls preload="metadata" src={proxyUrl(String(result.download_url), 'video', getTitle())}></video>
					{#if result.title}<p class="caption">{result.title}</p>{/if}
					<div class="btn-group">
						<a href={proxyUrl(String(result.download_url), 'video', getTitle())} download class="btn btn-primary"><i class="fa-solid fa-video"></i> Download Video</a>
						{#if result.author && typeof result.author === 'object' && (result.author as Record<string, unknown>).audio_url}
							<a href={proxyUrl(String((result.author as Record<string, unknown>).audio_url), 'audio', getTitle())} download class="btn btn-outline"><i class="fa-solid fa-music"></i> Download Audio</a>
						{/if}
					</div>
				</div>

			<!-- INSTAGRAM / FACEBOOK -->
			{:else if (platform === 'instagram' || platform === 'facebook') && result.items && Array.isArray(result.items)}
				{#each result.items as item}
					{@const it = item as Record<string, unknown>}
					<div class="card">
						{#if it.type === 'video'}
							<!-- svelte-ignore a11y_media_has_caption -->
							<video controls preload="metadata" poster={String(it.thumbnail || '')} src={proxyUrl(String(it.download_url), 'video', getTitle())}></video>
							<a href={proxyUrl(String(it.download_url), 'video', getTitle())} download class="btn btn-primary"><i class="fa-solid fa-video"></i> Download Video {it.quality ? `(${it.quality})` : ''}</a>
						{:else}
							{#if it.thumbnail}<img class="preview" src={String(it.thumbnail)} alt="" />{/if}
							<a href={proxyUrl(String(it.download_url), 'image', getTitle())} download class="btn btn-primary"><i class="fa-solid fa-image"></i> Download Image</a>
						{/if}
					</div>
				{/each}

			<!-- TWITTER -->
			{:else if platform === 'twitter'}
				<div class="card">
					{#if result.title}<p class="caption"><strong>{result.title}</strong></p>{/if}
					{#if result.thumbnail}<img class="preview" src={String(result.thumbnail)} alt="" />{/if}
					{#if result.videos && Array.isArray(result.videos) && result.videos.length > 0}
						<div class="btn-group">
							{#each result.videos as vid}
								{@const v = vid as Record<string, unknown>}
								<a href={proxyUrl(String(v.url), 'video')} download class="btn btn-primary"><i class="fa-solid fa-video"></i> Download {v.quality}</a>
							{/each}
						</div>
					{/if}
					{#if result.images && Array.isArray(result.images) && result.images.length > 0}
						<div class="btn-group" style="margin-top: 0.5rem;">
							{#each result.images as img, i}
								{@const im = img as Record<string, unknown>}
								<a href={proxyUrl(String(im.url), 'image')} download class="btn btn-outline"><i class="fa-solid fa-image"></i> Image {i + 1}</a>
							{/each}
						</div>
					{/if}
				</div>

			<!-- THREADS -->
			{:else if platform === 'threads'}
				{#if result.caption}<div class="card"><p class="caption">{result.caption}</p></div>{/if}
				{#if result.videos && Array.isArray(result.videos)}
					{#each result.videos as vid}
						{@const v = vid as Record<string, unknown>}
						<div class="card">
							{#if v.thumbnail}<img class="preview" src={String(v.thumbnail)} alt="" />{/if}
							<a href={proxyUrl(String(v.url), 'video')} download class="btn btn-primary"><i class="fa-solid fa-video"></i> Download Video</a>
						</div>
					{/each}
				{/if}
				{#if result.photos && Array.isArray(result.photos)}
					{#each result.photos as photo}
						{@const p = photo as Record<string, unknown>}
						<div class="card">
							{#if p.thumbnail}<img class="preview" src={String(p.thumbnail)} alt="" />{/if}
							<a href={proxyUrl(String(p.url), 'image')} download class="btn btn-outline"><i class="fa-solid fa-image"></i> Download Photo</a>
						</div>
					{/each}
				{/if}

			<!-- PINTEREST -->
			{:else if platform === 'pinterest'}
				<div class="card">
					{#if result.thumbnail}<img class="preview" src={String(result.thumbnail)} alt="" />{/if}
					{#if result.title}<p class="caption"><strong>{result.title}</strong></p>{/if}
					{#if result.downloads && Array.isArray(result.downloads)}
						<div class="btn-group">
							{#each result.downloads as dl}
								{@const d = dl as Record<string, unknown>}
								<a href={proxyUrl(String(d.url), String(d.format) === 'mp4' ? 'video' : 'image')} download class="btn btn-primary"><i class="fa-solid fa-download"></i> {d.quality} ({d.format})</a>
							{/each}
						</div>
					{/if}
				</div>

			<!-- DOUYIN -->
			{:else if platform === 'douyin'}
				<div class="card">
					{#if result.thumbnail}<img class="preview" src={String(result.thumbnail)} alt="" />{/if}
					{#if result.title}<p class="caption"><strong>{result.title}</strong></p>{/if}
					{#if result.duration}<p class="caption" style="margin-top:-0.5rem;font-size:0.8rem;"><i class="fa-solid fa-clock"></i> {result.duration}</p>{/if}
					{#if result.links && Array.isArray(result.links)}
						<div class="btn-group">
							{#each result.links as link}
								{@const l = link as Record<string, unknown>}
								<a href={proxyUrl(String(l.url), 'video', getTitle())} download class="btn btn-primary"><i class="fa-solid fa-download"></i> {l.label}</a>
							{/each}
						</div>
					{/if}
				</div>

			<!-- SOUNDCLOUD -->
			{:else if platform === 'soundcloud'}
				<div class="card">
					{#if result.thumbnail}<img class="preview" src={String(result.thumbnail)} alt="" style="max-height:250px;" />{/if}
					{#if result.title}<p class="caption"><strong>{result.title}</strong></p>{/if}
					{#if result.duration}<p class="caption" style="margin-top:-0.5rem;font-size:0.8rem;"><i class="fa-solid fa-clock"></i> {result.duration}</p>{/if}
					{#if result.downloads && Array.isArray(result.downloads)}
						<div class="btn-group">
							{#each result.downloads as dl}
								{@const d = dl as Record<string, unknown>}
								<a href={proxyUrl(String(d.url), 'audio', getTitle())} download class="btn btn-primary"><i class="fa-solid fa-music"></i> {d.quality}</a>
							{/each}
						</div>
					{/if}
				</div>

			<!-- MEDIAFIRE -->
			{:else if platform === 'mediafire'}
				<div class="card">
					{#if result.filename}<p class="caption"><strong><i class="fa-solid fa-file"></i> {result.filename}</strong></p>{/if}
					{#if result.filesize}<p class="caption" style="margin-top:-0.5rem;font-size:0.8rem;"><i class="fa-solid fa-hard-drive"></i> {result.filesize}</p>{/if}
					{#if result.download_url}
						<a href={String(result.download_url)} download class="btn btn-primary"><i class="fa-solid fa-download"></i> Download File</a>
					{/if}
				</div>

			<!-- GOOGLE DRIVE -->
			{:else if platform === 'gdrive'}
				<div class="card">
					{#if result.filename}<p class="caption"><strong><i class="fa-brands fa-google-drive"></i> {result.filename}</strong></p>{/if}
					{#if result.filesize}<p class="caption" style="margin-top:-0.5rem;font-size:0.8rem;"><i class="fa-solid fa-hard-drive"></i> {result.filesize}</p>{/if}
					{#if result.download_url}
						<a href={String(result.download_url)} target="_blank" rel="noopener" class="btn btn-primary"><i class="fa-solid fa-download"></i> Download File</a>
					{/if}
				</div>

			{/if}
		</div>
	{/if}
</div>
