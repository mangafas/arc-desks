function Cypress({ x, y, size }: { x: number; y: number; size: number }) {
	return (
		<g transform={`translate(${x} ${y}) scale(${size})`}>
			<path fill="#205649" d="M-1 0v-9Q-16-16 0-74Q16-16 1-9v9Z" />
			<path fill="#428168" d="M0-74Q-16-16 0-9L-2-27l3 4-2-16-3-4 3 1Z" />
		</g>
	);
}
export function Garden() {
	return (
		<svg viewBox="0 0 360 148" aria-hidden="true" fill="none">
			<path fill="#e5ebd8" d="M0 0H360V148H0Z" />
			<circle cx="115" cy="48" r="28" fill="#f3bb70" />
			<path d="M0 67Q49 26 115 64Q151 57 170 67Q213 22 293 56L360 36v112H0Z" fill="#b2cab1" />
			<path d="M0 46Q50 52 126 85Q198 52 252 76Q318 55 360 56v92H0Z" fill="#7da78a" />
			<path d="M0 99Q104 58 218 90L360 64v84H0Z" fill="#d6d987" />
			<path d="M76 98Q233 48 360 99v49H0V96Z" fill="#92b777" />
			<Cypress x={78} y={96} size={0.72} />
			<Cypress x={90} y={94} size={0.54} />
			<Cypress x={271} y={92} size={1.12} />
			<Cypress x={291} y={93} size={0.86} />
			<g stroke="#255744" strokeWidth="1.6" strokeLinejoin="round">
				<path fill="#eaf0cf" d="M118 102V71l30-27 31 27v31Z" />
				<path fill="#c4dac0" d="M148 44h73l31 27h-73Z" />
				<path fill="#79ae92" d="M179 71h73v31h-73Z" />
				<path d="M130 60v41M142 50v51M154 50v51M166 60v41M118 71h61M118 84h134" />
				{[12, 24, 36, 48, 60].map((x) => (
					<path key={x} d={`M${148 + x} 44l31 27v31`} />
				))}
				<path fill="#497d63" d="M139 102V77h18v25Z" />
			</g>
			<path
				fill="#396f56"
				d="M0 93Q36 66 105 98Q117 81 125 96L156 111Q165 80 182 95Q192 78 205 93Q220 78 231 89Q256 69 269 98Q326 68 360 74v74H0Z"
			/>
			<path fill="#f0e4b2" d="M0 118Q120 84 236 107Q165 118 155 148H0Z" />
			<path fill="#93b464" d="M0 86Q99 94 144 148H0ZM360 89Q205 105 184 148H360Z" />
			<path
				d="M0 94Q84 98 130 148M0 106Q80 111 103 148M0 121Q48 123 72 148M210 148Q237 116 360 98M240 148Q268 121 360 111M279 148Q297 133 360 125"
				stroke="#30654b"
				strokeWidth="8"
			/>
			<path
				d="M0 115Q14 102 30 116Q30 93 61 109Q76 115 78 137Q97 126 112 148H0ZM360 102Q342 88 327 114Q302 105 292 133Q264 123 256 148H360Z"
				fill="#174e41"
			/>
			<g fill="#efb677">
				{[
					[15, 126],
					[24, 120],
					[42, 113],
					[48, 123],
					[61, 120],
					[58, 133],
					[77, 141],
					[303, 130],
					[315, 119],
					[340, 112],
					[325, 127],
					[350, 123],
				].map(([x, y]) => (
					<circle key={x} cx={x} cy={y} r="2.5" />
				))}
			</g>
			<path stroke="#376955" d="M176 27l5 2 4-4m9-5 6 3 5-5m10 12 4 2 4-3" />
		</svg>
	);
}
