// Card pictures, drawn as small SVGs.
(function (root) {
  const ink = '#14202e';
  const eye = (x, y, r, p = r * 0.5) => `<g class="eye"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y + r * 0.15}" r="${p}" fill="${ink}"/></g>`;
  const glow = (x, y, r) => `<g class="eye"><circle cx="${x}" cy="${y}" r="${r}" fill="#ffe36b"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="#ff4a26"/></g>`;
  // The tall dark eye that the snowman and the cactus have had since the first game.
  const tall = (x, y, w, h) => `<rect class="eye" x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="${ink}"/>`;
  const floor = '<ellipse class="shadow" cx="50" cy="91" rx="30" ry="5" fill="#0004"/>';
  const line = (path, colour, width, more = '') => `<path d="${path}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
  const steam = (...xs) => xs.map((x, i) => `<g class="bub ${'abc'[i % 3]}">${line(`M${x} 14c-5-6 5-9 0-16`, '#ffffffc0', 4)}</g>`).join('');
  const flake = (x, y, r, colour) => `<g transform="translate(${x} ${y}) scale(${r / 50})">${line('M0-46V46M-40-23L40 23M-40 23L40-23M-12-38L0-26 12-38M-12 38L0 26 12 38', colour, 9)}</g>`;

  // The hero, facing right as he always has. `.melt` and `.puddle` follow his health.
  const SNOWMAN = `<ellipse class="puddle" cx="50" cy="93" rx="46" ry="6" fill="#8fd3f5"/><g class="melt">${line('M26 58L4 40M13 47L12 34M13 47L2 50', '#93607f', 6)}<path d="M50 2c13 0 22 9 22 21 0 7-3 12-7 16 10 5 16 14 16 26 0 18-12 28-31 28S19 83 19 65c0-12 6-21 16-26-4-4-7-9-7-16C28 11 37 2 50 2z" fill="#fff" stroke="${ink}" stroke-width="6" stroke-linejoin="round"/><path d="M58 6c7 3 11 9 11 17 0 7-4 12-9 17 11 4 18 13 18 25 0 14-8 23-20 24 10-14 8-34-5-46 8-10 10-24 5-37z" fill="#d5e8f6"/>${tall(52, 12, 7, 14)}<path d="M62 21q3-3 7-1l29 11-30 5q-6 0-7-6-1-6 1-9z" fill="#ff7a1a" stroke="${ink}" stroke-width="3.500" stroke-linejoin="round"/>${line('M73 24l2 5M82 27l1 4', '#c24e00', 2.5)}<g fill="${ink}"><circle cx="55" cy="54" r="3.500"/><circle cx="57" cy="66" r="3.500"/><circle cx="55" cy="78" r="3.500"/></g></g>`;

  const rays = Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 50 50)" d="M42 20L50-${i % 2 ? 2 : 8}l8 ${i % 2 ? 22 : 28}z" fill="${i % 2 ? '#ff8a1f' : '#ffc531'}"/>`).join('');
  const SUN = `<g class="turn">${rays}</g><circle cx="50" cy="50" r="33" fill="#ffc531"/><path d="M50 17a33 33 0 0 1 0 66c20-16 20-50 0-66z" fill="#f79a1e"/><path d="M26 34l20 9M74 34l-20 9" stroke="#a3330f" stroke-width="6" stroke-linecap="round"/><g class="eye"><path d="M28 43l18 7c-2 9-17 7-18-7zM72 43l-18 7c2 9 17 7 18-7z" fill="#fff6d0"/><circle cx="39" cy="49" r="3" fill="#a3330f"/><circle cx="61" cy="49" r="3" fill="#a3330f"/></g><path d="M31 61q19 9 38 0-4 17-19 17T31 61z" fill="#7a1f0c"/><path d="M35 63l4 6 4-4.500 4 5.500 3-5 3 5 4-5.500 4 4.500 4-6q-15 5-30 0z" fill="#fff"/><g fill="#ff6a3c88"><circle cx="26" cy="57" r="4"/><circle cx="74" cy="57" r="4"/></g>`;

  // Everything that likes it hot.
  const MONSTERS = [
    { to: 3, name: 'Match', svg: `<path d="M45 52h10v40H45z" fill="#f4d7a1"/><path d="M50 52h5v40h-5z" fill="#d1a869"/>${line('M46 70L32 62M54 70l14-8', '#d1a869', 4)}<path class="flame" d="M50-4c4 16 26 24 26 48a26 26 0 0 1-52 0c0-12 8-16 12-26 4 3 6 6 8 9 4-8 8-16 6-31z" fill="#ff6a2c"/><path class="flame b" d="M50 22c4 9 15 13 15 25a15 15 0 0 1-30 0c0-9 10-13 15-25z" fill="#ffd04d"/>${eye(43, 46, 5.5)}${eye(57, 46, 5.5)}${line('M45 56q5 4 10 0', ink, 2.5)}` },
    { to: 5, name: 'Mosquito', svg: `<g class="wing"><path d="M46 50C36 16 10 8 3 22c-5 14 18 30 43 28z" fill="#e4f5ffcc"/>${line('M42 46L12 24', '#9cc4dc', 2)}</g><g class="wing r"><path d="M54 50C64 16 90 8 97 22c5 14-18 30-43 28z" fill="#e4f5ffcc"/>${line('M58 46l30-22', '#9cc4dc', 2)}</g>${line('M42 58L20 62 14 86M42 64L28 74 26 92M58 58l22 4 6 24M58 64l14 10 2 18', '#6b3b34', 3)}<ellipse cx="50" cy="68" rx="13" ry="21" fill="#d46a4c"/><path d="M50 47c7 0 13 9 13 21s-6 21-13 21c8-10 8-32 0-42z" fill="#a8432f"/><path d="M38 62h24M37 71h26M40 80h20" stroke="#6b3b34" stroke-width="4"/><circle cx="50" cy="36" r="16" fill="#d46a4c"/>${eye(41, 33, 8.5)}${eye(59, 33, 8.5)}<path d="M46 45h8l-4 32z" fill="${ink}"/>${line('M42 20L34 8M58 20l8-12', '#6b3b34', 3)}` },
    { to: 7, name: 'Cactus', svg: `<path d="M18 92q32-16 64 0z" fill="#e9b766"/>${line('M36 64H20V34', '#23894a', 13)}${line('M64 64h16V30', '#176b37', 13)}<path d="M32 90V28a18 18 0 0 1 36 0v62z" fill="#23894a"/><path d="M50 10a18 18 0 0 1 18 18v62H56c4-28 4-58-6-80z" fill="#176b37"/>${tall(52, 22, 8, 17)}${line('M50 52q7-5 13 1', ink, 3.5)}<g fill="#d3f7e3"><circle cx="39" cy="24" r="3"/><circle cx="37" cy="44" r="3"/><circle cx="42" cy="60" r="3"/><circle cx="60" cy="66" r="3"/><circle cx="38" cy="76" r="3"/><circle cx="58" cy="82" r="3"/><circle cx="20" cy="36" r="3"/><circle cx="21" cy="54" r="3"/><circle cx="80" cy="40" r="3"/><circle cx="78" cy="58" r="3"/></g><path d="M50 10c-10 0-12-8-7-10 3-1 5 1 7 4 2-3 4-5 7-4 5 2 3 10-7 10z" fill="#ff6f9c"/>` },
    { to: 9, name: 'Chili', svg: `${line('M50 16C50 4 58-2 68-4', '#2f8f4e', 8)}<path d="M50 14c24-6 38 8 36 34-2 26-28 42-66 42 18-10 22-20 18-36C33 36 32 20 50 14z" fill="#ee3b2c"/><path d="M58 13c18 1 29 13 28 35-2 26-28 42-66 42 46-10 58-44 38-77z" fill="#bb2219"/><path d="M34 26c4-12 34-20 44-4-6 4-10 0-14 2-4 6-8 2-12 1-6 6-12 3-18 1z" fill="#2f8f4e"/>${line('M43 34l12 5M76 34l-11 5', ink, 4)}${glow(50, 45, 6)}${glow(70, 45, 6)}<path d="M50 58h22q-2 12-12 12T50 58z" fill="${ink}"/><path class="flame" d="M60 60c3 8 10 10 10 19a10 10 0 0 1-20 0c0-8 7-11 10-19z" fill="#ffb52e"/>` },
    { to: 10, name: 'Scorpion', svg: `${line('M60 64C96 62 96 14 62 14', '#a85d12', 15)}${line('M60 64C96 62 96 14 62 14', '#eba02c', 11, 'stroke-dasharray="9 7" stroke-linecap="butt"')}<path d="M70 2C54 0 42 8 38 24c10-6 20-4 30 0z" fill="#ef3f24"/>${line('M32 78L22 92M42 82l-4 11M56 82l5 11M66 78l11 14', '#a85d12', 5)}${line('M28 66C14 66 8 58 12 46', '#eba02c', 7)}<path d="M12 48C-4 42 0 22 14 20c-6 8-4 12 0 14 2-6 8-8 14-6-1 12-6 20-16 20z" fill="#eba02c"/>${line('M68 72c12 4 20 0 22-8', '#a85d12', 7)}<path d="M90 68c-10-8-4-20 6-20-4 6-2 8 0 10 2-2 4-3 7-2-1 7-5 12-13 12z" fill="#c9781b"/><ellipse cx="46" cy="70" rx="27" ry="17" fill="#eba02c"/><path d="M46 53c15 0 27 8 27 17s-12 17-27 17c12-8 12-26 0-34z" fill="#c9781b"/>${line('M30 59l9 4M60 59l-9 4', ink, 3.5)}${eye(37, 68, 5.5)}${eye(53, 68, 5.5)}${line('M38 79q7-5 14 0', ink, 3)}` },
    { to: 11, name: 'Grill', svg: `${line('M34 74L22 94M66 74l12 20M50 78v14', '#8a97a5', 5)}<path class="flame" d="M22 52c-4-14 4-16 6-28 8 6 8 12 12 8 6-6 4-14 10-22 4 10 6 14 12 20 4-4 6-6 8-10 4 10 12 16 8 32z" fill="#ff7a2c"/><path d="M14 42C14 18 32 6 50 6s36 12 36 36z" fill="#d93a2b"/><path d="M50 6c18 0 36 12 36 36H60C64 26 60 14 50 6z" fill="#a62318"/><path d="M42-2h16v10H42z" fill="${ink}"/><path d="M18 42h64v14H18z" fill="${ink}"/>${glow(38, 49, 6)}${glow(62, 49, 6)}<path d="M12 54h76c0 20-18 28-38 28S12 74 12 54z" fill="#d93a2b"/><path d="M58 54h30c0 20-18 28-38 28 8-6 10-16 8-28z" fill="#a62318"/><path d="M28 60h44l-4 12H32z" fill="${ink}"/><path d="M34 60v12M42 60v12M50 60v12M58 60v12M66 60v12" stroke="#ffb52e" stroke-width="3"/>` },
    { to: 12, name: 'Flamingo', svg: `${line('M52 72v20h-9', '#d94f7c', 4)}${line('M62 72l10 8-14 5', '#d94f7c', 4)}<path d="M20 62c2-16 18-22 36-20 14 2 28 2 38-10 4 26-14 46-40 46-20 0-35-6-34-16z" fill="#ff86ab"/><path d="M58 42c14 2 26 2 36-10 4 26-14 46-40 46 16-8 16-24 4-36z" fill="#e4588a"/>${line('M46 54q12 8 24 2M50 64q10 6 18 1', '#c23f70', 3)}${line('M28 60C8 48 16 34 30 30S46 16 38 10', '#ff86ab', 11)}<circle cx="38" cy="10" r="12" fill="#ff86ab"/><path d="M28 8C14 8 8 16 10 26c6-6 12-6 19-8z" fill="#fff0d8"/><path d="M10 26c0-6 1-10 4-12l6 6c-4 1-7 3-10 6z" fill="${ink}"/><path d="M26 4h26v5q-2 7-9 7t-8-6q-1 6-5 6-5-1-4-12z" fill="${ink}"/><path d="M29 6h5M40 6h6" stroke="#8fd8ff" stroke-width="2.500"/><path d="M28 1l-1-12 7 6 5-8 5 8 7-6-2 12z" fill="#ffc531"/>` },
    { to: 13, name: 'Volcano', svg: `<g class="bub"><circle cx="38" cy="10" r="5" fill="#ff7a2c"/></g><g class="bub b"><circle cx="62" cy="6" r="6" fill="#ffc531"/></g><g class="bub c"><circle cx="50" cy="2" r="4" fill="#ff4a26"/></g><path class="flame" d="M34 32c-4-10 6-12 8-22 4 4 5 6 8 10 3-6 5-8 9-12 1 10 12 14 7 24z" fill="#ffb52e"/><path d="M4 92l28-62h36l28 62z" fill="#84503f"/><path d="M50 30h18l28 62H64z" fill="#5d3429"/><path d="M32 30h36l8 18-7 10-6-10-6 20-7-16-7 8-6-14-8 6-4-7z" fill="#ff5a26"/><path d="M36 30h28l4 9-5 6-5-6-6 12-5-10-6 5-4-6-4 2z" fill="#ffc531"/>${line('M27 62l14 6M73 62l-14 6', ink, 4.5)}${glow(36, 72, 6)}${glow(64, 72, 6)}<path d="M36 82h28l-6 8H42z" fill="#ff5a26"/>` },
    { to: 14, name: 'Burning glass', svg: `<path class="flame" d="M18 72c3 8 11 10 11 19H5c0-8 9-10 13-19z" fill="#ff5a26"/><path d="M22 54L10 90h16l36-22z" fill="#ffe36baa"/>${line('M76 64l18 24', '#5a2f22', 15)}${line('M78 64l16 22', '#8a4b34', 7)}<circle cx="52" cy="36" r="38" fill="#c9862a"/><path d="M52-2a38 38 0 0 1 0 76c26-14 26-62 0-76z" fill="#96591a"/><circle cx="52" cy="36" r="30" fill="#bfe6f7"/><path d="M52 6a30 30 0 0 1 0 60c18-12 18-48 0-60z" fill="#93c9e3"/><g class="eye"><ellipse cx="52" cy="37" rx="23" ry="16" fill="#fff"/><circle cx="52" cy="37" r="12" fill="#ff7a1a"/><ellipse cx="52" cy="37" rx="4" ry="10" fill="${ink}"/></g>${line('M30 20l18 6M74 20l-18 6', '#7a3210', 5)}${line('M30 28q3-9 11-14', '#fff', 4)}` },
  ];

  const ice = '#e2f6ff', iceD = '#8ccbea', wood = '#a8683c', woodD = '#7c4526', scarf = '#e0432f', scarfD = '#ad2a1c', steel = '#eef3f6', dark = '#a9bac7';
  const WEAPONS = [
    { to: 4, name: 'Icicle', svg: `<g transform="rotate(35 50 50)"><path d="M50-6l7 24 4 22-2 30H41l-2-30 4-22z" fill="${ice}"/><path d="M50-6l7 24 4 22-2 30h-9z" fill="${iceD}"/>${line('M46 24v26', '#fff', 3)}<path d="M37 64h26v9H37z" fill="${scarf}"/><path d="M42 73h16v20H42z" fill="${scarf}"/><path d="M50 73h8v20h-8zM50 64h13v9H50z" fill="${scarfD}"/></g>` },
    { to: 7, name: 'Broom', svg: `<g transform="rotate(35 50 50)"><path d="M46 34h8v68h-8z" fill="${wood}"/><path d="M50 34h4v68h-4z" fill="${woodD}"/><path d="M40 34L28-8l9 5 6-7 7 6 7-6 6 7 9-5-12 42z" fill="#f2c45a"/><path d="M50 34V-4l7-6 6 7 9-5-12 42z" fill="#cf9630"/>${line('M42 24L38 6M50 24V4M58 24l4-18', '#a87018', 2.5)}<path d="M37 26h26v11H37z" fill="${scarf}"/><path d="M50 26h13v11H50z" fill="${scarfD}"/></g>` },
    { to: 10, name: 'Snow shovel', svg: `<g transform="rotate(32 50 50)"><path d="M46 34h8v60h-8z" fill="${wood}"/><path d="M50 34h4v60h-4z" fill="${woodD}"/><path d="M36 92h28v8H36z" fill="${ink}"/><path d="M22-8q28-6 56 0v36q0 14-20 14H42q-20 0-20-14z" fill="#3f8fe0"/><path d="M50-11q14 0 28 3v36q0 14-20 14h-8z" fill="#2867ad"/><path d="M22-8q28-6 56 0v6q-28-6-56 0z" fill="${steel}"/>${line('M36 8v22M50 6v26M64 8v22', '#ffffff55', 4)}</g>` },
    { to: 12, name: 'Hockey stick', svg: `${line('M82-4L46 74q-2 6-8 7L12 84', woodD, 12)}${line('M81-5L45 73q-2 5-8 6l-25 4', '#e2a85f', 8)}${line('M38 80l-26 4', ink, 12, 'stroke-dasharray="4 3" stroke-linecap="butt"')}${line('M82-4L73 16', ink, 12)}${line('M64 34l-8 18', scarf, 9, 'stroke-linecap="butt"')}<path d="M62 80v6c0 8 30 8 30 0v-6z" fill="#0c141d"/><ellipse cx="77" cy="80" rx="15" ry="5.500" fill="#31475f"/>` },
    { to: 14, name: 'Ice axe', svg: `<g transform="rotate(30 50 50)"><path d="M45 6h10v92H45z" fill="#2f7fd0"/><path d="M50 6h5v92h-5z" fill="#1d5796"/><path d="M52-6C24-8 4 6-4 32 14 18 32 14 52 18z" fill="${steel}"/><path d="M52 6C30 6 10 14-4 32 14 18 32 14 52 18z" fill="${dark}"/><path d="M50-6h22l18-6v36l-18-6H50z" fill="${steel}"/><path d="M50 8h22l18 4v12l-18-6H50z" fill="${dark}"/><circle cx="50" cy="6" r="4" fill="${ink}"/><path d="M43 74h14v18H43z" fill="${ink}"/><path d="M47 98h6l-3 9z" fill="${dark}"/></g>` },
  ];
  // The snowman's own arm, which he starts every dungeon with. It grows from a twig to a birch branch.
  const ARMS = [
    { name: 'Twig arm', svg: line('M26 94L50 48 54 12M50 48L78 26M53 24L38 8M40 68L24 58', '#7a4a5e', 7) + line('M28 92l23-44 4-34', '#a87088', 2.5) },
    { name: 'Branch arm', svg: line('M24 94L48 50 54 8M48 50L80 24M66 36l18 4M53 22L36 4M38 68L18 56', '#6d4430', 10) + line('M27 90l23-42 5-36', '#a8714f', 3.5) + '<path d="M84 40c10-6 14 2 12 10-8 2-12-2-12-10z" fill="#58b368"/><path d="M36 4c-10 0-14-6-12-14 8 0 13 6 12 14z" fill="#58b368"/>' },
    { name: 'Birch arm', svg: line('M22 96L46 56', '#f7f3ea', 17) + line('M46 56L54 34', '#f7f3ea', 14) + line('M30 82l9 5M36 66l8 5M46 50l8 3', ink, 4) + line('M38 70L18 58', '#f7f3ea', 7) + `<path d="M40 36c-8-14-6-34 8-40 16-6 30 2 32 18 0 12-6 22-14 28z" fill="${scarf}"/><path d="M60-6c12 0 19 8 20 20 0 12-6 22-14 28l-12-3c12-10 16-30 6-45z" fill="${scarfD}"/><path d="M42 24c-12 4-20-4-16-12 6-8 14-2 18 2z" fill="${scarf}"/><path d="M36 34l34 10-3 11-34-10z" fill="#fff"/>` },
  ];

  // Weapons you dig up after burying one.
  const POWERS = {
    blood: { name: 'Everfrost', svg: `<g transform="rotate(35 50 50)"><path d="M50-14l12 26 9 4-7 8 2 14 7 6-7 5-3 17H37l-3-17-7-5 7-6 2-14-7-8 9-4z" fill="#8ff0ff"/><path d="M50-14l12 26 9 4-7 8 2 14 7 6-7 5-3 17H50z" fill="#3aa9de"/><path d="M50 0l4 20v40h-8V20z" fill="#fff"/><path d="M22 60q28 10 56 0l-3 12q-25 8-50 0z" fill="#3a55a8"/><circle cx="50" cy="68" r="6" fill="#d9fbff"/><path d="M44 74h12v20H44z" fill="${ink}"/><path d="M50 90l8 8-8 8-8-8z" fill="#8ff0ff"/></g>${flake(18, 24, 12, '#d9fbff')}${flake(82, 78, 9, '#d9fbff')}` },
    cleaver: { name: 'Snow plough', svg: `${line('M36 58L28 98M64 58l8 40M31 84h38', '#5b6b7b', 7)}<path d="M4 6q46-16 92 0-10 26 0 54-46 14-92 0 10-28 0-54z" fill="#ff8a1f"/><path d="M50-6q24 0 46 12-10 26 0 54-22 8-46 9 14-36 0-75z" fill="#d9620c"/><path d="M4 60q46 14 92 0l2 10q-48 16-96 0z" fill="${steel}"/><path d="M10 18q40-14 80 0l-2 10q-38-12-76 0z" fill="#fff4d8"/><path d="M24 13l10-3-4 13-9 2zM46 8h10l-3 13h-9zM70 10l10 3-5 12-9-2z" fill="${ink}"/><g fill="#fff"><circle cx="8" cy="78" r="9"/><circle cx="22" cy="84" r="7"/><circle cx="92" cy="78" r="9"/><circle cx="79" cy="84" r="7"/></g>` },
    scry: { name: 'Weathervane', svg: `<path d="M47 30h6v66h-6z" fill="#5b6b7b"/><path d="M34 92h32v8H34z" fill="${ink}"/>${line('M22 70h56', '#5b6b7b', 5)}<circle cx="22" cy="70" r="6" fill="#ffc531"/><circle cx="78" cy="70" r="6" fill="#ffc531"/><g class="vane">${line('M10 48h74', '#c9862a', 6)}<path d="M80 36l18 12-18 12z" fill="#ffc531"/><path d="M2 38h14l6 10-6 10H2l6-10z" fill="#ffc531"/><path d="M34 44C18 34 18 14 30 4c0 12 8 16 18 14 4-4 6-12 6-18 10 0 18 6 18 14 0 14-8 26-20 30z" fill="#ffd96b"/><path d="M54 0c10 0 18 6 18 14 0 14-8 26-20 30 8-14 8-30 2-44z" fill="#e0a13c"/><path d="M52 0c-2-8 4-8 6-5 2-5 8-3 7 1 5-1 6 4 2 7z" fill="${scarf}"/><path d="M71 10l10 4-10 5z" fill="${scarf}"/>${tall(60, 7, 4, 8)}</g>` },
  };

  Object.assign(POWERS, {
    snowball: { name: 'Giant snowball', svg: `<path d="M-6 84L106 96v10H-6z" fill="#fff"/>${line('M4 30h14M-2 46h12M2 62h10', '#ffffffb0', 5)}<g class="turn"><circle cx="54" cy="50" r="38" fill="#fff"/><path d="M54 12a38 38 0 0 1 0 76c24-16 24-60 0-76z" fill="#c5dff0"/>${line('M30 42q8-18 26-20M38 70q18 10 34-4', '#a9cfe6', 5)}<path d="M66 28l14-8M34 58l-12 8" stroke="#7a4a5e" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="46" r="4" fill="${ink}"/><circle cx="66" cy="56" r="4" fill="${ink}"/></g>` },
    sweeper: { name: 'Street sweeper', svg: `<path d="M20 20h40q6 0 8 6l8 24h14v28H12V28q0-8 8-8z" fill="#ffc531"/><path d="M50 20h10q6 0 8 6l8 24h14v28H50z" fill="#dc9d18"/><path d="M42 28h16l8 22H42z" fill="#bfe6f7"/><path d="M12 56h78v8H12z" fill="#fff"/><path d="M28 10h12v10H28z" fill="${scarf}"/><circle cx="30" cy="80" r="12" fill="${ink}"/><circle cx="30" cy="80" r="5" fill="${steel}"/><circle cx="60" cy="80" r="10" fill="${ink}"/><circle cx="60" cy="80" r="4" fill="${steel}"/><path d="M76 72h20l6 22H70z" fill="#3f8fe0"/><path d="M76 84l-3 10M84 80v14M92 82l4 12" stroke="#1d5796" stroke-width="4" stroke-linecap="round"/><g fill="#fff"><circle class="bub" cx="100" cy="66" r="4"/><circle class="bub b" cx="92" cy="60" r="3"/></g>` },
  });

  // Cards that change when you leave them for the next day.
  const TRAITS = {
    sorbet: { name: 'Slow-set sorbet', svg: `<path d="M20 48h60l-10 30H30z" fill="#e9f6fe"/><path d="M52 48h28l-10 30H52z" fill="#b9d9ee"/><path d="M44 76h12v12H44zM30 88h40v6H30z" fill="#cfe6f5"/><path d="M20 48C18 16 36 4 50 4s32 12 30 44z" fill="#ffb347"/><path d="M50 4c14 0 32 12 30 44H60C66 28 60 12 50 4z" fill="#ee8424"/>${line('M32 38q2-16 14-22', '#ffe2b0', 5)}${flake(64, 30, 13, '#fff')}<path d="M54 4c2-12 14-14 22-10-4 10-14 14-22 10z" fill="#58b368"/>` },
    bonfire: { name: 'Bonfire', svg: `<g transform="translate(9 -2) scale(.82)"><path class="flame" d="M50-10c6 18 34 34 34 62 0 20-14 32-34 32S16 72 16 52c0-14 10-20 14-32 5 5 8 8 10 14 7-12 13-24 10-44z" fill="#ff5a26"/><path class="flame b" d="M50 20c5 12 20 20 20 36 0 15-9 24-20 24s-20-9-20-24c0-14 15-22 20-36z" fill="#ffc531"/>${line('M14 92L40 58M86 92L60 58M34 94l12-34M66 94L54 60', '#5a2f22', 9)}${line('M8 92h84', '#8a4b34', 10)}${line('M32 46l12 5M68 46l-12 5', '#7a1f0c', 5)}${eye(41, 56, 6)}${eye(59, 56, 6)}<path d="M38 68q12 10 24 0-2 12-12 12T38 68z" fill="#7a1f0c"/></g>` },
    hare: { name: 'Hungry hare', svg: `<path d="M34 34C20 10 22-12 32-12s14 22 14 42zM56 30c0-22 8-44 18-40s4 26-8 44z" fill="#b98a5e"/><path d="M36 26C28 10 28-4 32-4s8 14 9 30zM60 26c2-16 6-30 11-28s0 18-6 30z" fill="#ffb9b0"/><ellipse cx="50" cy="76" rx="28" ry="20" fill="#b98a5e"/><path d="M50 56c16 0 28 8 28 20s-12 20-28 20c12-8 12-32 0-40z" fill="#92683f"/><circle cx="50" cy="44" r="23" fill="#cfa377"/><path d="M50 21a23 23 0 0 1 0 46c12-10 12-36 0-46z" fill="#b98a5e"/>${line('M34 32l10 5M66 32l-10 5', ink, 3.5)}${eye(41, 42, 6)}${eye(59, 42, 6)}<path d="M46 52h8l-4 5z" fill="#ff6f8c"/><path d="M45 58h10v9H45z" fill="#fff"/><path d="M50 58v9" stroke="${ink}" stroke-width="1.500"/><path d="M26 74l36-6q8 4 4 10l-38 2q-6-2-2-6z" fill="#ff8a1f"/><path d="M26 74q-12-8-16-2 4 2 2 6-2 6 4 6 6-2 12-4z" fill="#4fbf6b"/>${line('M40 70l2 8M52 68l2 9', '#b84c06', 3)}<circle cx="34" cy="80" r="7" fill="#cfa377"/><circle cx="64" cy="80" r="7" fill="#cfa377"/>` },
  };

  const HAZARDS = [
    { to: 4, name: 'Road salt', svg: `<g fill="#fff"><circle class="bub b" cx="16" cy="70" r="3"/><circle class="bub" cx="88" cy="66" r="3"/></g><path d="M24 24q26-8 52 0c-4 20 8 46 4 66H20c-4-20 8-46 4-66z" fill="#ffd23f"/><path d="M58 21q10 0 18 3c-4 20 8 46 4 66H58c8-20 8-48 0-69z" fill="#dc9d18"/><path d="M26 10h12l12 8 12-8h12l-4 16H30z" fill="#fff0b3"/>${line('M30 26h40', scarf, 6)}<text x="50" y="64" text-anchor="middle" font-family="Nunito, Arial Black, Helvetica Neue, sans-serif" font-weight="900" font-size="19" textLength="42" lengthAdjust="spacingAndGlyphs" fill="${ink}">SALT</text><path d="M2 92q14-18 26-6 10-6 18 6z" fill="#fff"/>` },
    { to: 7, name: 'Campfire', svg: `<path class="flame" d="M50 0c4 18 28 26 28 52 0 18-12 28-28 28S22 70 22 52c0-12 8-18 12-28 4 4 7 7 9 12 5-9 9-20 7-36z" fill="#ff6a2c"/><path class="flame b" d="M50 32c4 10 15 16 15 29 0 12-7 19-15 19s-15-7-15-19c0-12 11-17 15-29z" fill="#ffd04d"/>${line('M16 90l66-18', '#5a2f22', 13)}${line('M18 72l66 18', '#8a4b34', 13)}<circle cx="84" cy="90" r="5" fill="#e2a85f"/><circle cx="16" cy="90" r="5" fill="#e2a85f"/>` },
    { to: 10, name: 'Sauna stove', svg: `${steam(32, 50, 68)}<g fill="#9aa8b5"><circle cx="28" cy="32" r="11"/><circle cx="50" cy="26" r="13"/><circle cx="72" cy="32" r="11"/></g><g fill="#6d7c8a"><circle cx="39" cy="36" r="10"/><circle cx="61" cy="36" r="10"/></g><path d="M16 38h68v46H16z" fill="#2f3b48"/><path d="M54 38h30v46H54z" fill="#1d2732"/><path d="M12 36h76v8H12z" fill="#50606f"/>${line('M24 84v8M76 84v8', '#1d2732', 7)}<path d="M28 52h44v24H28z" fill="#ff5a26"/><path class="flame b" d="M32 76c0-10 6-10 8-18 4 4 6 6 10-2 4 6 6 6 9 2 2 8 9 8 9 18z" fill="#ffd04d"/>${line('M39 52v24M50 52v24M61 52v24', '#1d2732', 3)}` },
    { to: 14, name: 'Heat wave', svg: `<g class="bob">${line('M14 30q8-10 16 0t16 0M58 22q8-10 16 0t16 0M60 62q8-10 14 0t16 0M10 66q8-10 14 0t12 0', '#ffc531', 6)}</g><path d="M38 6a12 12 0 0 1 24 0v48a20 20 0 1 1-24 0z" fill="#fff"/><path d="M50-6a12 12 0 0 1 12 12v48a20 20 0 0 1-12 36z" fill="#d5e3ee"/><circle cx="50" cy="70" r="13" fill="#ef3f24"/><path d="M45 6h10v60H45z" fill="#ef3f24"/>${line('M62 14h-6M62 26h-6M62 38h-6', ink, 3)}` },
  ];

  const SPELLS = {
    fireball: `<path d="M-6 92L40 0l18 30 10-12 40 74z" fill="#7d9cc0"/><path d="M40 0l18 30 10-12 40 74H52C62 60 56 26 40 0z" fill="#587aa3"/><path d="M40 0l18 30-9 8-8-8-9 10-9-6z" fill="#fff"/><path d="M68 18l14 26-8 4-8-6-4 6-4-12z" fill="#fff"/><g class="bob"><circle cx="24" cy="66" r="15" fill="#fff"/><path d="M24 51a15 15 0 0 1 0 30c8-8 8-22 0-30z" fill="#cfe4f3"/><circle cx="56" cy="58" r="11" fill="#fff"/><circle cx="82" cy="72" r="13" fill="#fff"/><path d="M82 59a13 13 0 0 1 0 26c7-7 7-19 0-26z" fill="#cfe4f3"/></g><path d="M-8 96c2-18 20-20 28-12 6-12 24-12 30 0 8-10 24-8 28 2 10-6 26-2 30 10z" fill="#fff"/>`,
    nova: `<g class="turn" stroke-linecap="round" fill="none"><path d="M50 8v84M13.600 29l72.800 42M13.600 71l72.800-42" stroke="#fff" stroke-width="7"/><path d="M38 14l12 10 12-10M38 86l12-10 12 10M14 44l14-8-3-15M86 56l-14 8 3 15M14 56l14 8-3 15M86 44l-14-8 3-15" stroke="#bfe9ff" stroke-width="6"/></g><circle cx="50" cy="50" r="10" fill="#fff"/><circle cx="50" cy="50" r="5" fill="#6cc3f2"/>`,
    teleport: `<path d="M-8 76L108 96v14H-8z" fill="#fff"/><g class="bob">${line('M-2 34h20M-6 50h18M2 66h14', '#ffffffb0', 5)}<g transform="rotate(10 50 60)">${line('M20 76h60q16 0 16-16 0-10-9-10', scarf, 7)}${line('M34 58v16M66 58v16', '#a86a2c', 6)}<path d="M16 46h66v10H16z" fill="#f0b765"/><path d="M16 52h66v5H16z" fill="#c08438"/>${line('M84 50L72 30', '#6b4a8a', 3.5)}</g></g>`,
  };
  Object.assign(SPELLS, {
    whet: `<path d="M8 62L30 44h56L68 62z" fill="#fff"/><path d="M8 62h60v30H8z" fill="${ice}"/><path d="M68 62l18-18v30L68 92z" fill="${iceD}"/>${line('M18 72h22M18 82h12', '#fff', 4)}<g class="bob"><g transform="rotate(58 50 34)"><path d="M50-10l9 14v44H41V4z" fill="${steel}"/><path d="M50-10l9 14v44h-9z" fill="${dark}"/><path d="M36 48h28v7H36z" fill="${scarf}"/><path d="M45 55h10v18H45z" fill="${wood}"/></g></g><path class="eye" d="M76-4l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill="#fff"/>`,
    freeze: `<path d="M18 14h64l8 10v62l-8 8H18l-8-8V24z" fill="#9fdcf7"/><path d="M60 14h22l8 10v62l-8 8H60z" fill="#6cc3f2"/><path class="flame" d="M50 24c3 12 20 18 20 36a20 20 0 0 1-40 0c0-10 8-14 10-22 3 3 5 5 6 8 3-6 6-12 4-22z" fill="#ff6a2c"/>${eye(44, 60, 5)}${eye(58, 60, 5)}<ellipse cx="51" cy="72" rx="4" ry="5" fill="${ink}"/><path d="M18 14h64l8 10v62l-8 8H18l-8-8V24z" fill="#c9efff88"/>${line('M20 34V24h12M22 48v2', '#fff', 5)}${flake(18, 6, 14, '#fff')}${flake(86, 88, 12, '#fff')}`,
    fort: `<path d="M8 40h14v12h12V40h14v12h12V40h14v12h10V40h12v54H8z" fill="#fff"/><path d="M62 52h12V40h0v12h10V40h12v54H62z" fill="#c5dff0"/><path d="M8 66h88M8 80h88M28 52v14M52 52v14M76 52v14M18 66v14M40 66v14M64 66v14M86 66v14M28 80v14M52 80v14M76 80v14" stroke="#93bdd6" stroke-width="3"/>${line('M52 40V2', wood, 5)}<path class="vane" d="M52 2l30 9-30 11z" fill="${scarf}"/><path d="M-4 98q12-14 24-6 14-10 28 0 14-8 28 0 16-8 30 6z" fill="#fff"/>`,
  });
  const CHEST = `<path d="M10 46h80v40q0 6-6 6H16q-6 0-6-6z" fill="#3f9be0"/><path d="M56 46h34v40q0 6-6 6H56z" fill="#2873b8"/><path d="M6 24q0-6 6-6h76q6 0 6 6v18H6z" fill="#fff"/><path d="M56 18h32q6 0 6 6v18H56z" fill="#d5e8f6"/>${line('M26 18V6h48v12', '#fff', 7)}<path d="M42 36h16v16H42z" fill="${ink}"/>${flake(50, 70, 14, '#fff')}<path class="eye" d="M86 0l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff"/>`;

  const TREATS = [
    { to: 5, name: 'Ice lolly', svg: `<path d="M44 62h12v26q0 6-6 6t-6-6z" fill="#f4d7a1"/><path d="M50 62h6v26q0 6-6 6z" fill="#d1a869"/><path d="M28 16a22 22 0 0 1 44 0v46q0 6-6 6H34q-6 0-6-6z" fill="#ff5a8a"/><path d="M28 30h44v18H28z" fill="#ffc531"/><path d="M28 48h44v14q0 6-6 6H34q-6 0-6-6z" fill="#4cc3e8"/><path d="M50-6a22 22 0 0 1 22 22v46q0 6-6 6h-8c6-20 6-54-8-74z" fill="#0000001f"/><path d="M72-2c-10 0-14 6-12 12 6-2 8 4 14 4z" fill="#ffd3df"/>${line('M37 12v44', '#ffffffb0', 5)}` },
    { to: 10, name: 'Ice cream', svg: `<path d="M26 46h48L50 98z" fill="#f0b765"/><path d="M50 46h24L50 98z" fill="#cf8f3a"/>${line('M34 48l22 38M46 48l14 24M66 48L44 86M54 48L38 72', '#a8691f', 2.5)}<circle cx="36" cy="34" r="17" fill="#ffd9e4"/><circle cx="64" cy="34" r="17" fill="#8a5238"/><path d="M64 17a17 17 0 0 1 0 34c8-8 8-26 0-34z" fill="#6b3b26"/><circle cx="50" cy="16" r="18" fill="#fffdf2"/><path d="M50-2a18 18 0 0 1 0 36c10-8 10-28 0-36z" fill="#e3ecf2"/><path d="M20 42h60v5q-6 7-10 1-5 8-10 0-5 6-10 0-5 6-10 0-5 8-10 0-5 5-10-1z" fill="#fffdf2"/>${line('M40 12q2-6 7-8', '#fff', 4)}` },
    { to: 14, name: 'Grand sundae', svg: `<path d="M36 88h28v6H36zM46 74h8v16h-8z" fill="#cfe6f5"/><path d="M74 36l14-42 7 3-12 42z" fill="#e2a85f"/><circle cx="32" cy="32" r="15" fill="#ffb3cb"/><circle cx="68" cy="32" r="15" fill="#a5e3c8"/><circle cx="50" cy="20" r="18" fill="#fffdf2"/><path d="M34 16c0-20 32-20 32 0-2 8-6 2-9 8-3 5-5-3-8 0-4 6-6-2-9-2-3 1-6-2-6-6z" fill="#6b3b26"/><circle cx="50" cy="-2" r="7" fill="#e8283c"/>${line('M51-8q3-4 8-4', '#2f8f4e', 3)}<path d="M12 40h76c-2 24-16 38-38 38S14 64 12 40z" fill="#e9f6fe"/><path d="M18 46h64c-3 18-14 27-32 27S21 64 18 46z" fill="#ff6f9c"/><path d="M54 46h28c-3 18-14 27-32 27 8-7 9-16 4-27z" fill="#d94476"/>${line('M24 50q2 9 8 14', '#fff', 4)}` },
  ];

  const PIPS = {
    H: '<path d="M50 90C-12 46 14 4 50 30 86 4 112 46 50 90Z"/>',
    D: '<path d="M50 4 88 50 50 96 12 50Z"/>',
    S: '<path d="M50 4C102 48 92 86 56 67L64 95H36L44 67C8 86-2 48 50 4Z"/>',
    M: '<path d="M50 4 61 38 97 38 68 59 79 94 50 73 21 94 32 59 3 38 39 38Z"/>',
    T: '<path d="M50 6 92 40 50 96 8 40Z"/>',
    C: '<circle cx="50" cy="26" r="21"/><circle cx="27" cy="58" r="21"/><circle cx="73" cy="58" r="21"/><path d="M46 44h8L64 95H36z"/>',
  };
  const NAMES = { S: 'spades', C: 'clubs', D: 'diamonds', H: 'hearts' };
  const SPELL_NAMES = { fireball: 'Avalanche', nova: 'Cold snap', teleport: 'Sled ride', whet: 'Fresh ice', freeze: 'Flash freeze', fort: 'Snow fort' };
  const rank = v => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[v] || String(v));
  // `sword` marks the arm you start with, whatever its value.
  const look = card => card.boss ? { name: 'Midsummer sun', svg: SUN }
    : card.power ? POWERS[card.power]
    : card.trait ? TRAITS[card.trait]
    : card.frozen ? WEAPONS[0]
    : card.sword ? ARMS[card.sword - 1]
    : card.suit === 'M' ? { name: SPELL_NAMES[card.spell], svg: SPELLS[card.spell] }
    : card.suit === 'T' ? { name: 'Cool box', svg: CHEST }
    : { S: MONSTERS, C: HAZARDS, D: WEAPONS, H: TREATS }[card.suit].find(x => card.v <= x.to);
  const pip = suit => `<svg class="pip" viewBox="0 0 100 100" aria-hidden="true">${PIPS[suit]}</svg>`;

  // ---------- baking ----------
  // A drawing becomes a stack of images: still parts together, and each part that moves on its own, in the
  // same order. The light and the grain are worked out once per image, so moving them costs next to nothing.
  const MOVES = ['flame', 'eye', 'wing', 'turn', 'vane', 'bub', 'bob'], MOVING = MOVES.map(c => `.${c}`).join();
  const VIEW = [-14, -22, 128, 134];
  // Rounds every part like clay: shade away from the light, a shine towards it, and a little tooth.
  const CLAY = (soft = 2.6) => `<filter id="clay" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${soft}" result="b"/><feDiffuseLighting in="b" surfaceScale="${soft * 2.1}" diffuseConstant="1.18" lighting-color="#fff6ea" result="d"><feDistantLight azimuth="235" elevation="50"/></feDiffuseLighting><feComposite in="d" in2="SourceGraphic" operator="arithmetic" k1="1.04" k2="0" k3=".1" k4="0" result="lit"/><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 .9 0 0 0 -.33" result="n"/><feComposite in="lit" in2="n" operator="arithmetic" k1="0" k2="1" k3="-.16" k4=".02" result="t"/><feSpecularLighting in="b" surfaceScale="${soft * 1.7}" specularConstant=".62" specularExponent="26" lighting-color="#ffffff" result="s"><feDistantLight azimuth="235" elevation="42"/></feSpecularLighting><feComposite in="t" in2="s" operator="arithmetic" k2="1" k3=".55" result="u"/><feComposite in="u" in2="SourceAlpha" operator="in" result="f"/><feDropShadow in="f" dx="-1.4" dy="1.8" stdDeviation="1.5" flood-color="#0a081e" flood-opacity=".42"/></filter>`;
  const image = (inner, view = VIEW, soft) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view.join(' ')}" width="${view[2] * 3}" height="${view[3] * 3}"><defs>${CLAY(soft)}</defs><g filter="url(#clay)">${inner}</g></svg>`)}`;
  // Then each image is flattened to pixels, one after the other, and put in place of the drawing.
  const flat = new Map(), queue = [];
  let turning = false;
  async function flatten() {
    if (turning) return;
    turning = true;
    while (queue.length) {
      const { url, key, w, h } = queue.shift(), img = new Image();
      try {
        img.src = url; await img.decode();
        const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
        const blob = await new Promise(ok => c.toBlob(ok)), done = new Image();
        done.src = URL.createObjectURL(blob); await done.decode();
        flat.get(url).src = done.src; flat.get(url).keep = done;
        document.querySelectorAll(`img[data-k="${key}"]`).forEach(x => { x.src = done.src; });
      } catch {} // the drawing itself stays
      await new Promise(ok => setTimeout(ok));
    }
    turning = false;
  }
  const pixels = (url, w, h) => { if (!flat.has(url)) { flat.set(url, { src: url, key: flat.size }); queue.push({ url, key: flat.size - 1, w: Math.round(w * 3), h: Math.round(h * 3) }); flatten(); } const f = flat.get(url); return `data-k="${f.key}" src="${f.src}"`; };
  // Where a drawing is taken apart. Made on first use, so the names in here also work without a page.
  let bench;
  const baked = new Map();
  function layers(svg) {
    if (baked.has(svg)) return baked.get(svg)();
    if (!bench) {
      bench = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      bench.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
      document.body.append(bench);
    }
    bench.innerHTML = svg;
    const out = [], html = (node, wraps) => wraps.reduceRight((inner, g) => { const c = g.cloneNode(false); c.removeAttribute('class'); return c.outerHTML.replace('></', `>${inner}</`); }, node.outerHTML);
    (function walk(nodes, wraps) {
      for (const node of nodes) {
        const move = MOVES.find(c => node.classList.contains(c));
        if (move) {
          // Parts turn around the point the style sheet gives them, or around their own box.
          const b = node.getBBox(), own = { wing: node.classList.contains('r') ? [56, 56] : [44, 56], turn: [50, 50], vane: [50, 48], flame: [b.x + b.width / 2, b.y + b.height] }[move] || [b.x + b.width / 2, b.y + b.height / 2];
          let [x, y] = own;
          if (wraps.length && 'flame eye'.includes(move)) { const m = wraps[wraps.length - 1].getCTM().inverse && node.getCTM(), base = bench.getCTM() || new DOMMatrix(); const q = new DOMPoint(x, y).matrixTransform(new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f])).matrixTransform(new DOMMatrix([base.a, base.b, base.c, base.d, base.e, base.f]).inverse()); [x, y] = [q.x, q.y]; }
          out.push({ cls: node.getAttribute('class'), at: `${((x - VIEW[0]) / VIEW[2]) * 100}% ${((y - VIEW[1]) / VIEW[3]) * 100}%`, svg: html(node, wraps) });
        } else if (node.querySelector(MOVING)) walk(node.children, [...wraps, node]);
        else if (out.length && !out[out.length - 1].cls) out[out.length - 1].svg += html(node, wraps);
        else out.push({ cls: '', svg: html(node, wraps) });
      }
    })([...bench.children], []);
    bench.innerHTML = '';
    out.forEach(l => { l.src = image(l.svg); });
    const result = () => out.map(l => `<img alt="" draggable="false" class="${l.cls}" ${pixels(l.src, VIEW[2], VIEW[3])}${l.at ? ` style="transform-origin:${l.at}"` : ''}>`).join('');
    baked.set(svg, result);
    return result();
  }
  const picture = card => `<div class="art" aria-hidden="true"><i class="ground"></i><div class="${'CM'.includes(card.suit) ? 'stay' : 'bob'}">${layers(look(card).svg)}</div></div>`;

  // ---------- the hero ----------
  // The same snowman as ever, tall eye, carrot to the right and twigs for arms, now in the round.
  const HV = [-34, -20, 168, 128];
  const part = (svg, cls = '', soft = 3.4) => `<img alt="" draggable="false" class="${cls}" ${pixels(image(svg, HV, soft), HV[2] * 1.4, HV[3] * 1.4)}>`;
  const snow = (id, x, y, r) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x - r * 0.35}" cy="${y - r * 0.45}" r="${r * 1.7}"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#eef5fc"/><stop offset="1" stop-color="#8fb0d6"/></radialGradient>`;
  const twig = (d, more = '') => line(d, '#5b3b4c', 5) + line(d, '#8d6078', 2.2) + more;
  const hero = () => `<i class="h-shadow"></i><img alt="" class="h-puddle" src="${image('<ellipse cx="50" cy="96" rx="58" ry="8" fill="#9fdcf7"/><ellipse cx="40" cy="94" rx="26" ry="3" fill="#dff5ff"/>', HV, 1.6)}">
    <div class="h-melt"><div class="h-sway">
      <div class="h-off">${part(twig('M24 62L-6 42M4 49L2 34M4 49L-10 52'), '', 1.4)}</div>
      ${part(`${snow('b', 50, 68, 31)}<path d="M50 38c20 0 33 13 33 30S70 98 50 98 17 85 17 68s13-30 33-30z" fill="url(#b)"/><g fill="#1b2433"><circle cx="58" cy="60" r="3.400"/><circle cx="61" cy="71" r="3.400"/><circle cx="58" cy="82" r="3.400"/></g>`)}
      <div class="h-head">${part(`${snow('h', 50, 23, 23)}<path d="M50-1c14 0 24 10 24 23S64 46 50 46 26 36 26 22 36-1 50-1z" fill="url(#h)"/><ellipse cx="45" cy="29" rx="5" ry="3.200" fill="#ffb3a6" opacity=".55"/>`)}
        ${part(`<path d="M62 20q3-4 8-2l34 13-34 5q-7 0-8-7-1-6 0-9z" fill="#ff8420"/>${line('M75 23l2 6M85 27l1 4', '#d15a08', 1.8)}`, 'h-nose', 1.8)}
        <div class="h-eye">${part('<rect x="52" y="9" width="7.500" height="15" rx="3.750" fill="#141c2b"/><circle cx="57" cy="13" r="1.700" fill="#fff"/>', '', 1)}</div></div>
      <div class="h-tail">${part('<path d="M30 42q-8 8-20 8-8 0-14 6l4 9q8-6 16-5 12 0 20-9z" fill="#c8372a"/><path d="M-2 57l4 8M4 54l3 8" stroke="#f7e9d8" stroke-width="2.200"/>', '', 1.8)}</div>
      ${part('<path d="M27 37q23 12 47-1l3 9q-26 14-53 1z" fill="#e0432f"/><path d="M36 41l-2 8M46 44v8M56 44l1 8M66 41l3 7" stroke="#f7e9d8" stroke-width="2.400"/>', '', 1.8)}
      <div class="h-arm"><div class="h-held"></div>${part(twig('M78 64Q92 66 102 56M102 56l7-9M102 56l11-2M102 56l2-11'), '', 1.4)}</div>
    </div></div>`;

  // Small signs used around the cards.
  const snowman = `<svg class="snowman" viewBox="0 -2 100 104" aria-hidden="true">${SNOWMAN}</svg>`;
  const snowball = on => `<svg viewBox="0 0 100 100" aria-hidden="true">${on ? '<circle cx="50" cy="50" r="42" fill="#fff"/><path d="M50 8a42 42 0 0 1 0 84c24-18 24-66 0-84z" fill="#b9d9ee"/><path d="M26 40q4-12 14-16" stroke="#dff1fb" stroke-width="7" fill="none" stroke-linecap="round"/>' : '<path d="M8 78c0-10 20-8 26-14s24-6 30 2 28 2 28 12-20 12-42 12S8 88 8 78z" fill="#8fd3f5" opacity=".55"/>'}</svg>`;
  const carrot = '<svg class="coin" viewBox="0 0 100 100" aria-hidden="true"><path d="M66 34C60 14 66 6 74 2c0 10 2 12 4 14 4-6 10-8 18-6-2 8-6 12-10 14 6 2 8 6 8 12-8 2-18 2-28-2z" fill="#4fbf6b"/><path d="M42 26C56 16 84 40 74 58 62 76 26 94 4 96 6 74 24 38 42 26z" fill="#ff8a1f"/><path d="M76 44c2 5 1 10-2 14C62 76 26 94 4 96c28-14 58-28 72-52z" fill="#d9620c"/><path d="M34 44l12 8M24 64l10 7M56 34l8 6" stroke="#b84c06" stroke-width="6" stroke-linecap="round"/></svg>';
  const crack = '<svg class="crack" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#e0432f"/><g transform="rotate(40 50 50)"><path d="M41 44V22l9-14 9 14v14l-6 6-5-5z" fill="#fff"/><path d="M41 54l7-4 4 6 7-7v20l-9 18-9-18z" fill="#fff"/></g></svg>';
  // The bare tree of the places where there is nothing to hide behind.
  const BARE = line('M50 94V40M50 62L26 40M26 40L12 38M26 40L24 20M50 50L76 30M76 30l14 2M76 30l-2-20M50 40L42 14M50 40L58 8', '#e9dfd2', 7) + line('M50 78l-6-2M50 70l6-2', ink, 3);
  // Places on the map.
  const PLACES = {
    gate: '<path d="M50 6L2 50h12v42h72V50h12z" fill="#c93a2a"/><path d="M50 6l48 44H86v42H50z" fill="#9c261a"/><path d="M50 2L0 48l7 8 43-40 43 40 7-8z" fill="#fff"/><path d="M40 58h20v34H40z" fill="#fff"/><path d="M45 63h10v29H45z" fill="#4a2a20"/><path d="M20 58h14v14H20zM66 58h14v14H66z" fill="#ffd96b"/>',
    camp: '<path d="M62 78V66h8v12z" fill="#7c4526"/><path d="M66-2l14 24h-7l13 22h-8l14 24H40l14-24h-8l13-22h-7z" fill="#2f8f5c"/><path d="M66-2l14 24h-7l13 22h-8l14 24H66z" fill="#1f6b43"/><path d="M0 92C2 66 26 58 40 70c12-12 34-8 38 4 12-2 20 6 22 18z" fill="#fff"/><path d="M78 74c12-2 20 6 22 18H56c14-2 22-8 22-18z" fill="#c5dff0"/>',
    shrine: '<ellipse cx="50" cy="62" rx="48" ry="30" fill="#e2f6ff"/><path d="M50 32c28 0 48 14 48 30S78 92 50 92c22-14 22-46 0-60z" fill="#b4dbef"/><ellipse cx="48" cy="64" rx="30" ry="17" fill="#17608f"/><path d="M20 62c4-10 52-10 56 0-10-6-46-6-56 0z" fill="#0d3d61"/><path d="M58 8v52M78 8v52M58 20h20M58 34h20M58 48h20" stroke="#a8683c" stroke-width="7" stroke-linecap="round"/>',
    market: '<path d="M18 44h64v44H18z" fill="#7c4526"/><path d="M27 58h46v16H27z" fill="#ffe08a"/><path d="M12 16h76l8 30H4z" fill="#ff8a1f"/><path d="M27 16h15l-3 30H20zM58 16h15l7 30H61z" fill="#fff"/>',
    forge: '<path d="M12 38h76v54H12z" fill="#5b7f9c"/><path d="M50 38h38v54H50z" fill="#446482"/><path d="M50 4L2 42h96z" fill="#31475f"/><path d="M50 4l48 38H50z" fill="#22344a"/><path d="M30 52h40v40H30z" fill="#1a2838"/><path d="M40 92V62M60 92V66" stroke="#e2a85f" stroke-width="5"/><path d="M32 54h16v10H32z" fill="#eef3f6"/><path d="M52 58l8-4 8 4v10H52z" fill="#ff8a1f"/>',
    vault: `<path d="M22 0h56q6 0 6 6v80q0 6-6 6H22q-6 0-6-6V6q0-6 6-6z" fill="#fff"/><path d="M54 0h24q6 0 6 6v80q0 6-6 6H54z" fill="#cfe3f1"/><path d="M16 36h68" stroke="#7fa3bd" stroke-width="5"/>${line('M27 12v14M27 46v20', '#7fa3bd', 6)}${flake(56, 62, 15, '#3f9be0')}<path d="M24 92h12v6H24zM64 92h12v6H64z" fill="#31475f"/>`,
    boss: SUN,
  };
  const sign = svg => `<img alt="" draggable="false" ${pixels(image(svg.replace(/ class="[^"]*"/g, ''), [-8, -10, 116, 116], 1.8), 80, 80)}>`;
  const place = kind => `<i class="spot" aria-hidden="true">${sign(PLACES[kind])}</i>`;
  const EMBLEM = {
    gate: () => [PLACES.gate, 'D'], boss: () => [SUN, 'S'],
    tunnels: () => [look({ suit: 'C', v: 3 }).svg, 'C'], slimes: () => [look({ suit: 'S', v: 2 }).svg, 'S'], scrap: () => [look({ suit: 'D', v: 2 }).svg, 'D'],
    locked: () => [BARE, 'D'], lair: () => [look({ suit: 'S', v: 14 }).svg, 'S'], tomb: () => [look({ suit: 'S', v: 13 }).svg, 'S'],
  };
  // Every road starts at an igloo door.
  const ARCH = `<path d="M4 150V76C4 28 38 4 80 4s76 24 76 72v74h-20V80c0-34-24-56-56-56S24 46 24 80v70z" fill="#eaf6fd"/>${line('M4 70h20M136 70h20M4 110h20M136 110h20M80 3v20M30 26l14 16M130 26l-14 16', '#8fb6d2', 3)}`;
  const door = key => {
    const [svg, suit] = EMBLEM[key]();
    return `<div class="door" data-suit="${suit}" aria-hidden="true"><i></i><img alt="" class="inside" src="${image(svg.replace(/ class="[^"]*"/g, ''), [-10, -14, 120, 122])}"><img alt="" src="${image(ARCH, [0, 0, 160, 154], 3)}"></div>`;
  };

  // A booster pack, as tall as a card.
  const pack = `<svg class="foil" viewBox="0 0 100 140" aria-hidden="true"><path d="M4 12h92v116H4z" fill="#2f7fd0"/><path d="M62 12h34v116H38z" fill="#2467b0"/><path d="M4 85L96 51v20L4 105z" fill="#ffffff2e"/>${flake(50, 50, 28, '#fff')}<g fill="#ffc531"><path d="M4 84h92v22H4z"/></g><path d="M60 84h36v22H54z" fill="#f0a91c"/><text x="50" y="100" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="900" font-size="14" fill="${ink}">BOOSTER</text>${[0, 126].map(y => `<path d="M2 ${y}h96v14H2z" fill="#dfeaf2"/><path d="M${Array.from({ length: 12 }, (_, i) => `${7 + i * 8} ${y + 1}v12`).join('M')}" stroke="#9fb6c6" stroke-width="2.500"/>`).join('')}</svg>`;

  root.Art = { get hero() { return hero(); }, sun: SUN, pack, picture, place, pip, carrot, crack, door, rank, snowman, snowball, name: card => look(card).name, suit: s => NAMES[s] };
})(self);
