const towers = [
	[0, 95, 23],
	[22, 69, 31],
	[49, 90, 28],
	[78, 49, 25],
	[112, 64, 20],
	[142, 35, 39],
	[192, 54, 32],
	[235, 81, 30],
	[275, 59, 22],
	[307, 86, 36],
	[340, 66, 26],
] as const;

export function City() {
	return (
		<svg viewBox="0 0 360 148" aria-hidden="true" fill="none">
			<path fill="#d6e5ef" d="M0 0H360V148H0Z" />
			<circle cx="243" cy="52" r="34" fill="#fff6d7" />
			<path stroke="#fff" d="M29 35h33m-9-4h28m185 16h42m-17 4h27M116 21h12" />
			<path
				d="M0 91h34V55h18v22h16v-8h31V43h13v36h24v-6h50V46h18v30h40v-5h12V48h11v14h10v34h43V55h18v33h22v60H0Z"
				fill="#a7c3d9"
			/>
			{towers.map(([x, y, w]) => (
				<g key={x} transform={`translate(${x} ${y})`}>
					<path fill="#f3f4e9" d={`M0 0l${w} -10V130H0Z`} />
					<path fill="#537da2" d={`M${w} -10l13 6V130H${w}Z`} />
					{Array.from({ length: Math.floor(w / 4) }, (_, i) => i * 4 + 2).map((a) => (
						<path key={a} d={`M${a} ${3 - (10 * a) / w}v120`} stroke="#38618c" strokeWidth="2" />
					))}
				</g>
			))}
			<path
				d="M0 93l37-10 19 8v57H0ZM116 148V87l20-6 24 8v59M203 148V86l30-12 17 8v66M293 148V103l27-9 40 14v40"
				fill="#315880"
			/>
			<path d="M37 83v65H0V93ZM136 81v67h-20V87ZM233 74v74h-30V86ZM320 94v54h-27V103Z" fill="#719abb" />
			<path
				fill="#1d3d61"
				d="M0 134l26-8 17 5V71l32-12 17 8v41l13-3 16 7v36H0ZM155 148V77l20-6 27 12v45l22-6 19 6V99l34-11 17 7v36l34-12 32 8v21Z"
			/>
			<path fill="#b5d0df" d="M43 71l32-12v89H43ZM155 77l20-6v77h-20ZM243 99l34-11v60h-34Z" />
			{Array.from({ length: 15 }, (_, i) => i * 5).map((y) => (
				<path
					key={y}
					stroke="#38618c"
					strokeWidth="2.2"
					d={`M43 ${75 + y}l32-12M155 ${81 + y}l20-6M243 ${103 + y}l34-11`}
				/>
			))}
			<path d="M0 142l28-12 36 9 49-17 30 13 39-13 20 6 15-4 46 17 48-17 49 11v13H0Z" fill="#173554" />
			<path d="M13 43l5 2 4-4 M89 27l6 3 4-5m-20 4 4 2 3-3" stroke="#315880" strokeLinecap="round" />
		</svg>
	);
}
