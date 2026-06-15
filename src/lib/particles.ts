export function initParticles(canvas: HTMLCanvasElement) {
	const ctx = canvas.getContext('2d')!;
	let w = canvas.width = window.innerWidth;
	let h = canvas.height = window.innerHeight;
	let mouse = { x: w / 2, y: h / 2 };
	let animId: number;

	const particles: { x: number; y: number; vx: number; vy: number; size: number; color: string }[] = [];
	const COUNT = 70;
	const CONNECT_DIST = 140;
	const colors = ['rgba(78,205,196,', 'rgba(255,230,109,', 'rgba(255,107,157,'];

	for (let i = 0; i < COUNT; i++) {
		particles.push({
			x: Math.random() * w,
			y: Math.random() * h,
			vx: (Math.random() - 0.5) * 0.4,
			vy: (Math.random() - 0.5) * 0.4,
			size: Math.random() * 1.5 + 0.5,
			color: colors[Math.floor(Math.random() * colors.length)]
		});
	}

	function animate() {
		ctx.clearRect(0, 0, w, h);

		for (let i = 0; i < particles.length; i++) {
			const p = particles[i];
			p.x += p.vx;
			p.y += p.vy;

			// Mouse attraction
			const dx = mouse.x - p.x;
			const dy = mouse.y - p.y;
			const dist = Math.sqrt(dx * dx + dy * dy);
			if (dist < 200) {
				p.vx += dx * 0.00004;
				p.vy += dy * 0.00004;
			}

			// Wrap
			if (p.x < 0) p.x = w;
			if (p.x > w) p.x = 0;
			if (p.y < 0) p.y = h;
			if (p.y > h) p.y = 0;

			// Damping
			p.vx *= 0.998;
			p.vy *= 0.998;

			// Draw particle
			ctx.beginPath();
			ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
			ctx.fillStyle = p.color + '0.5)';
			ctx.fill();

			// Connections
			for (let j = i + 1; j < particles.length; j++) {
				const p2 = particles[j];
				const dx2 = p.x - p2.x;
				const dy2 = p.y - p2.y;
				const d = Math.sqrt(dx2 * dx2 + dy2 * dy2);
				if (d < CONNECT_DIST) {
					const opacity = (1 - d / CONNECT_DIST) * 0.12;
					ctx.beginPath();
					ctx.moveTo(p.x, p.y);
					ctx.lineTo(p2.x, p2.y);
					ctx.strokeStyle = p.color + opacity + ')';
					ctx.lineWidth = 0.5;
					ctx.stroke();
				}
			}
		}

		animId = requestAnimationFrame(animate);
	}

	function onMouse(e: MouseEvent) { mouse.x = e.clientX; mouse.y = e.clientY; }
	function onResize() { w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight; }

	window.addEventListener('mousemove', onMouse);
	window.addEventListener('resize', onResize);
	animate();

	return () => {
		cancelAnimationFrame(animId);
		window.removeEventListener('mousemove', onMouse);
		window.removeEventListener('resize', onResize);
	};
}
