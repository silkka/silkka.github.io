// Card pictures, drawn as small SVGs. Colours come from the suit: --c body, --d shade, --l light.
(function (root) {
  const eye = (x, y, r, p = r * 0.5) => `<g class="eye"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y + r * 0.15}" r="${p}" fill="#22101f"/></g>`;
  const glow = (x, y, r) => `<g class="eye"><circle cx="${x}" cy="${y}" r="${r}" fill="#ffd36b"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="#ff5a3c"/></g>`;
  const c = 'fill="var(--c)"', d = 'fill="var(--d)"', l = 'fill="var(--l)"', ink = '#22101f';
  const floor = '<ellipse class="shadow" cx="50" cy="91" rx="30" ry="5" fill="#0004"/>';

  const MONSTERS = [
    { to: 3, name: 'Slime', svg: `<path d="M12 86C6 48 28 28 50 28s44 20 38 58q-6 7-13 0-6 7-12 0-7 7-13 0-7 7-13 0-6 7-12 0-7 7-13 0z" ${c}/><path d="M50 28c22 0 44 20 38 58q-6 7-13 0C82 60 74 38 50 28z" ${d}/><ellipse cx="34" cy="42" rx="8" ry="5" transform="rotate(-35 34 42)" ${l}/>${eye(39, 58, 8)}${eye(61, 58, 8)}<path d="M42 72q8 7 16 0" stroke="${ink}" stroke-width="3" fill="none" stroke-linecap="round"/>` },
    { to: 5, name: 'Bat', svg: `<g class="wing"><path d="M42 50C30 26 12 26 3 34c7 4 8 12 7 22 7-4 11-1 13 7 5-6 12-6 19 1z" ${d}/></g><g class="wing r"><path d="M58 50C70 26 88 26 97 34c-7 4-8 12-7 22-7-4-11-1-13 7-5-6-12-6-19 1z" ${d}/></g><path d="M34 34l4-18 11 12h2l11-12 4 18c6 24-2 44-16 44S28 58 34 34z" ${c}/><path d="M50 28h1l11-12 4 18c6 24-2 44-16 44 14-12 14-36 0-50z" ${d}/>${eye(42, 44, 6.5)}${eye(58, 44, 6.5)}<path d="M41 58h18l-4 8-4-6h-2l-4 6z" fill="#fff"/>` },
    { to: 7, name: 'Skull', svg: `<path d="M50 12c26 0 38 17 36 38-1 11-8 13-10 19v13H24V69c-2-6-9-8-10-19-2-21 10-38 36-38z" fill="#f6ead2"/><path d="M50 12c26 0 38 17 36 38-1 11-8 13-10 19v13H64c4-22 14-52-14-70z" fill="#d3bd9d"/><ellipse cx="34" cy="50" rx="11" ry="12" fill="${ink}"/><ellipse cx="66" cy="50" rx="11" ry="12" fill="${ink}"/>${glow(34, 52, 5)}${glow(66, 52, 5)}<path d="M50 60l5 9H45z" fill="${ink}"/><path d="M36 74v14M45 74v14M55 74v14M64 74v14" stroke="${ink}" stroke-width="3"/><path d="M24 82h52v6H24z" ${d}/>` },
    { to: 9, name: 'Ghost', svg: `<path d="M20 88V46C20 24 33 12 50 12s30 12 30 34v42l-10-9-10 9-10-9-10 9-10-9z" fill="#f3ecff"/><path d="M50 12c17 0 30 12 30 34v42l-10-9-6 5C68 60 70 28 50 12z" ${l}/><path d="M20 58c-8 0-12 6-11 13 5-4 8-3 11 0zM80 58c8 0 12 6 11 13-5-4-8-3-11 0z" ${l}/><ellipse cx="40" cy="42" rx="6" ry="9" fill="${ink}" class="eye"/><ellipse cx="60" cy="42" rx="6" ry="9" fill="${ink}" class="eye"/><ellipse cx="50" cy="63" rx="7" ry="10" ${d}/>` },
    { to: 10, name: 'Spider', svg: `<g fill="none" stroke="var(--d)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="M34 52L18 34 6 46M32 58L12 54 4 70M34 64L16 70 12 88M40 70L30 82 30 92M66 52L82 34 94 46M68 58L88 54 96 70M66 64L84 70 88 88M60 70L70 82 70 92"/></g><path d="M50 0V24" stroke="#fff8" stroke-width="2"/><ellipse cx="50" cy="38" rx="21" ry="20" ${c}/><path d="M50 18c12 0 21 9 21 20s-9 20-21 20c12-10 12-30 0-40z" ${d}/><path d="M50 26l5 8-5 8-5-8z" fill="#ff5a3c"/><circle cx="50" cy="64" r="17" ${c}/>${eye(43, 62, 5.5)}${eye(57, 62, 5.5)}${eye(50, 53, 3.5)}<path d="M45 73l2 8 3-6 3 6 2-8z" fill="#fff"/>` },
    { to: 11, name: 'Rogue', svg: `<path d="M14 92C14 64 28 56 50 56s36 8 36 36z" ${d}/><path d="M50 8C28 16 20 38 24 62c8 10 44 10 52 0 4-24-4-46-26-54z" ${c}/><path d="M50 8c22 8 30 30 26 54-4 5-14 8-26 8 18-14 18-42 0-62z" ${d}/><ellipse cx="50" cy="46" rx="17" ry="19" fill="${ink}"/>${glow(43, 45, 4.5)}${glow(57, 45, 4.5)}<path d="M34 54h32v8q-16 8-32 0z" fill="#ff5a3c"/><path d="M74 92l4-34 6-12 4 13-7 33z" fill="#e8edf2"/><path d="M70 80h20v5H70z" fill="#e0a13c"/>` },
    { to: 12, name: 'Witch', svg: `<path d="M20 92c0-20 12-28 30-28s30 8 30 28z" ${d}/><path d="M26 42c-4 20-4 32 0 40h48c4-8 4-20 0-40z" fill="#e0a13c"/><path d="M32 44h36v16c0 12-9 20-18 20s-18-8-18-20z" fill="#b9d99a"/><path d="M50 44h18v16c0 12-9 20-18 20 8-10 8-26 0-36z" fill="#95bb78"/><path d="M6 44c20-8 68-8 88 0-6 8-82 8-88 0z" ${d}/><path d="M28 42C36 26 40 12 60 4c-4 8 2 12 4 18s4 12 8 20z" ${c}/><path d="M29 38h42v6H29z" fill="#ff5a3c"/>${eye(42, 56, 5)}${eye(58, 56, 5)}<path d="M50 58l5 9h-7z" fill="#7da062"/><path d="M42 72q8 5 16-1" stroke="${ink}" stroke-width="2.5" fill="none"/>` },
    { to: 13, name: 'Undead king', svg: `<path d="M10 92c0-22 14-32 40-32s40 10 40 32z" ${c}/><path d="M50 60c26 0 40 10 40 32H60z" ${d}/><path d="M50 26c20 0 27 10 26 24-1 9-7 11-9 16v10H33V66c-2-5-8-7-9-16-1-14 6-24 26-24z" fill="#f6ead2"/><path d="M50 26c20 0 27 10 26 24-1 9-7 11-9 16v10H56c6-20 8-38-6-50z" fill="#d3bd9d"/><path d="M22 34L16 6l18 14L50 2l16 18L84 6l-6 28z" fill="#f2b63f"/><path d="M50 2l16 18L84 6l-6 28H50z" fill="#d18e27"/><circle cx="50" cy="24" r="5" fill="#ff5a3c"/><ellipse cx="39" cy="51" rx="8" ry="9" fill="${ink}"/><ellipse cx="61" cy="51" rx="8" ry="9" fill="${ink}"/>${glow(39, 52, 4.5)}${glow(61, 52, 4.5)}<path d="M41 68v8M50 68v8M59 68v8" stroke="${ink}" stroke-width="3"/>` },
    { to: 14, name: 'Watcher', svg: `<g fill="none" stroke="var(--d)" stroke-width="7" stroke-linecap="round"><path d="M30 26C22 18 26 10 18 6M50 18C50 10 44 8 48 1M70 26c8-8 4-16 12-20M16 48C8 46 8 38 2 36M84 48c8-2 8-10 14-12"/></g>${glow(18, 7, 5)}${glow(48, 5, 5)}${glow(82, 7, 5)}<circle cx="50" cy="54" r="36" ${c}/><path d="M50 18a36 36 0 0 1 0 72c26-14 26-58 0-72z" ${d}/><g class="eye"><ellipse cx="50" cy="46" rx="21" ry="18" fill="#fff"/><circle cx="50" cy="47" r="11" fill="#ff5a3c"/><ellipse cx="50" cy="47" rx="4" ry="10" fill="${ink}"/></g><path d="M26 68q24 18 48 0-4 16-24 16T26 68z" fill="${ink}"/><path d="M31 71l5 8 4-5 5 8 5-7 5 7 5-8 4 5 5-8z" fill="#fff"/>` },
  ];

  const DRAGON = `<path d="M20 2C14 20 18 34 32 42l10-14C32 24 24 14 20 2zM80 2c6 18 2 32-12 40L58 28c10-4 18-14 22-26z" fill="#f6ead2"/><path d="M80 2c6 18 2 32-12 40l-5-7c10-7 16-18 17-33z" fill="#d3bd9d"/><path d="M24 46L4 38l12 15-11 8 20 3zM76 46l20-8-12 15 11 8-20 3z" fill="#a82a22"/><path d="M50 22c16 0 28 10 28 28 0 8-4 14-8 18l-4 18c-4 8-28 8-32 0l-4-18c-4-4-8-10-8-18 0-18 12-28 28-28z" fill="#e8503a"/><path d="M50 22c16 0 28 10 28 28 0 8-4 14-8 18l-4 18c-2 4-9 6-16 6 8-20 8-50 0-70z" fill="#b8302a"/><path d="M50 12l6 14-6 12-6-12zM36 18l5 9-4 9-6-7zM64 18l-5 9 4 9 6-7z" fill="#ffc24d"/><g class="eye"><path d="M28 47l19 8c-2 9-17 7-19-8zM72 47l-19 8c2 9 17 7 19-8z" fill="#ffd36b"/><ellipse cx="39" cy="54" rx="2" ry="4.500" fill="${ink}"/><ellipse cx="61" cy="54" rx="2" ry="4.500" fill="${ink}"/></g><ellipse cx="43" cy="71" rx="3.500" ry="2.500" fill="${ink}"/><ellipse cx="57" cy="71" rx="3.500" ry="2.500" fill="${ink}"/><path d="M35 78q15 7 30 0l-2 10q-13 7-26 0z" fill="${ink}"/><path d="M37 79l3 8 3-6 3.500 7 3.500-7 3.500 7 3.500-7 3 6 3-8z" fill="#fff"/>`;

  const steel = '#eef3f6', dark = '#a9bac7', grip = '#7a3e2c', gold = '#ffe08a', goldD = '#c9862a';
  const WEAPONS = [
    { to: 4, name: 'Dagger', svg: `<g transform="rotate(35 50 50)"><path d="M43 58V26l7-14 7 14v32z" fill="${steel}"/><path d="M50 12l7 14v32h-7z" fill="${dark}"/><path d="M34 56h32v7H34z" fill="${gold}"/><path d="M45 63h10v20H45z" fill="${grip}"/><circle cx="50" cy="86" r="6" fill="${goldD}"/></g>` },
    { to: 7, name: 'Sword', svg: `<g transform="rotate(35 50 50)"><path d="M43 66V10l7-12 7 12v56z" fill="${steel}"/><path d="M50-2l7 12v56h-7z" fill="${dark}"/><path d="M28 64h44v7H28z" fill="${gold}"/><path d="M28 64h7v7h-7zM65 64h7v7h-7z" fill="${goldD}"/><path d="M45 71h10v20H45z" fill="${grip}"/><circle cx="50" cy="95" r="6" fill="${goldD}"/></g>` },
    { to: 10, name: 'Axe', svg: `<g transform="rotate(30 50 50)"><path d="M46 4h9v92h-9z" fill="${grip}"/><path d="M50 4h5v92h-5z" fill="#5c2c20"/><path d="M55 14c14-2 24-10 28-12 6 18 6 36 0 52-6-6-16-10-28-10z" fill="${steel}"/><path d="M83 2c6 18 6 36 0 52-3-3-6-5-9-6 5-14 5-28 0-40z" fill="${dark}"/><path d="M46 18L30 28v6l16 8z" fill="${dark}"/></g>` },
    { to: 12, name: 'War hammer', svg: `<g transform="rotate(30 50 50)"><path d="M45 20h10v78H45z" fill="${grip}"/><path d="M50 20h5v78h-5z" fill="#5c2c20"/><path d="M18 6h64v32H18z" fill="${steel}"/><path d="M18 24h64v14H18z" fill="${dark}"/><path d="M12 2h12v40H12zM76 2h12v40H76z" fill="${gold}"/><path d="M12 24h12v18H12zM76 24h12v18H76z" fill="${goldD}"/></g>` },
    { to: 14, name: 'Greatsword', svg: `<g transform="rotate(35 50 50)"><path d="M39 64V6L50-10 61 6v58z" fill="${steel}"/><path d="M50-10L61 6v58H50z" fill="${dark}"/><path d="M48 6h4v52h-4z" fill="#ff5a3c"/><path d="M22 58c8 8 48 8 56 0l-2 14H24z" fill="${gold}"/><path d="M50 64c14 0 24-2 28-6l-2 14H50z" fill="${goldD}"/><circle cx="50" cy="67" r="5" fill="#ff5a3c"/><path d="M44 72h12v24H44z" fill="${grip}"/><circle cx="50" cy="100" r="7" fill="${gold}"/></g>` },
  ];

  // Weapons won by sacrifice.
  const POWERS = {
    blood: { name: 'Bloodthirster', svg: `<g transform="rotate(35 50 50)"><path d="M40 64V20l-7-6 8-4 9-22 9 22 8 4-7 6v10l6 5-6 5v24z" fill="#ff4d5e"/><path d="M50-12l9 22 8 4-7 6v10l6 5-6 5v24H50z" fill="#b3202f"/><path d="M48 4h4v54h-4z" fill="#ffd0c4"/><path d="M20 54c6 12 54 12 60 0l2 12q-32 14-64 0z" fill="#c9862a"/><circle cx="50" cy="66" r="6" fill="#ffd36b"/><path d="M45 72h10v20H45z" fill="${grip}"/><path d="M50 90l8 8-8 8-8-8z" fill="#ff4d5e"/></g><path class="bub" d="M24 60c5 7 7 10 7 14a7 7 0 0 1-14 0c0-4 2-7 7-14z" fill="#ff4d5e"/>` },
    cleaver: { name: 'Cleaver', svg: `<g transform="rotate(28 50 50)"><path d="M44 58h12v42H44z" fill="${grip}"/><path d="M50 58h6v42h-6z" fill="#5c2c20"/><circle cx="50" cy="92" r="3" fill="${gold}"/><path d="M22-6h52q10 0 10 12v48q-32 12-62 4z" fill="${steel}"/><path d="M22-6h12v66q-6 0-12-2z" fill="${dark}"/><path d="M84 40v14q-32 12-62 4V46q30 8 62-6z" fill="#fff"/><circle cx="72" cy="8" r="6" fill="#2a1026"/><path d="M40 58h20v7H40z" fill="${gold}"/></g>` },
    scry: { name: 'Staff of scrying', svg: `<g transform="rotate(18 50 50)"><path d="M46 40h8v64h-8z" fill="${grip}"/><path d="M50 40h4v64h-4z" fill="#5c2c20"/><path d="M50 48C20 46 18 14 34-2c-6 22 0 32 16 34 16-2 22-12 16-34 16 16 14 48-16 50z" fill="${gold}"/><path d="M50 48V32c16-2 22-12 16-34 16 16 14 48-16 50z" fill="${goldD}"/></g><g class="bob"><circle cx="61" cy="14" r="17" fill="#7fe3e0"/><path d="M61-3a17 17 0 0 1 0 34c10-10 10-24 0-34z" fill="#3aa6b8"/><g class="eye"><ellipse cx="61" cy="14" rx="12" ry="8" fill="#fff"/><circle cx="61" cy="14" r="5" fill="#6345b5"/><circle cx="61" cy="14" r="2" fill="${ink}"/></g></g>` },
  };

  const TRAPS = [
    { to: 4, name: 'Spikes', svg: `<path d="M8 74h84v18H8z" ${d}/><path d="M8 74h84v6H8z" ${c}/><path d="M12 74l9-40 9 40zM32 74l9-52 9 52zM52 74l9-52 9 52zM72 74l9-40 9 40z" fill="#eef3f6"/><path d="M21 34l9 40h-9zM41 22l9 52h-9zM61 22l9 52h-9zM81 34l9 40h-9z" fill="#a9bac7"/>` },
    { to: 7, name: 'Jaw trap', svg: `<path d="M10 78q40 22 80 0v8q-40 20-80 0z" ${d}/><g class="jaw"><path d="M8 76C10 44 26 30 48 28v10C32 40 22 52 20 78z" ${c}/><path d="M22 50l14 5-17 6zM32 38l11 10-16 2zM18 64l14 3-13 7z" fill="#eef3f6"/></g><g class="jaw r"><path d="M92 76C90 44 74 30 52 28v10c16 2 26 14 28 40z" ${d}/><path d="M78 50l-14 5 17 6zM68 38L57 48l16 2zM82 64l-14 3 13 7z" fill="#a9bac7"/></g><ellipse cx="50" cy="78" rx="16" ry="6" fill="#ff5a3c"/>` },
    { to: 10, name: 'Pendulum', svg: `<g class="swing"><path d="M47-12h6v66h-6z" fill="#7a3e2c"/><path d="M38 46h24v10H38z" ${c}/><path d="M10 54h80c-4 24-20 36-40 36S14 78 10 54z" fill="#eef3f6"/><path d="M50 54h40c-4 24-20 36-40 36 14-8 18-22 0-36z" fill="#a9bac7"/><path d="M10 54h80l-1 6H11z" ${d}/></g>` },
    { to: 14, name: 'Crusher', svg: `<g class="drop"><path d="M40-12h20v32H40z" fill="#7a3e2c"/><path d="M12 14h76v44H12z" ${c}/><path d="M50 14h38v44H50z" ${d}/><path d="M12 58l10 18 9-18 9 18 10-18 10 18 9-18 9 18 10-18z" fill="#eef3f6"/><path d="M24 26l14 8M76 26l-14 8" stroke="${ink}" stroke-width="5"/>${glow(34, 42, 6)}${glow(66, 42, 6)}</g>` },
  ];
  const SPELLS = {
    fireball: `<g class="bob"><path d="M50-2c6 18 32 26 32 56a32 32 0 0 1-64 0c0-14 8-20 12-30 4 6 8 8 10 14 6-10 12-22 10-40z" fill="#ff5a3c"/><path d="M50-2c6 18 32 26 32 56a32 32 0 0 1-32 32c18-20 20-56 0-88z" fill="#e03a2c"/><path class="flame" d="M50 34c4 10 18 16 18 32a18 18 0 0 1-36 0c0-10 8-14 10-20 4 2 6 2 8-12z" fill="#ffc24d"/><path class="flame b" d="M50 56c2 6 9 8 9 16a9 9 0 0 1-18 0c0-6 6-8 9-16z" fill="#fff3c9"/></g>`,
    nova: `<g class="turn" stroke-linecap="round" fill="none"><path d="M50 8v84M13.600 29l72.800 42M13.600 71l72.800-42" stroke="#fff" stroke-width="7"/><path d="M38 14l12 10 12-10M38 86l12-10 12 10M14 44l14-8-3-15M86 56l-14 8 3 15M14 56l14 8-3 15M86 44l-14-8 3-15" stroke="#bfe9ff" stroke-width="6"/></g><circle cx="50" cy="50" r="10" fill="#fff"/><circle cx="50" cy="50" r="5" fill="#6cc3f2"/>`,
    teleport: `<ellipse cx="50" cy="50" rx="34" ry="44" fill="#f7b6ff"/><ellipse cx="50" cy="50" rx="27" ry="37" fill="#b04fd0"/><g class="turn"><path d="M50 22c22 0 26 30 10 42S24 62 32 44s26-10 24 6-16 8-12 0" fill="none" stroke="#ffe3ff" stroke-width="6" stroke-linecap="round"/></g><circle class="bub" cx="22" cy="80" r="4" fill="#ffe3ff"/><circle class="bub b" cx="80" cy="76" r="3" fill="#ffe3ff"/>`,
  };
  const CHEST = `<path d="M10 48C10 24 24 16 50 16s40 8 40 32z" fill="#b5663a"/><path d="M50 16c26 0 40 8 40 32H62c4-14 0-26-12-32z" fill="#8c4728"/><path d="M10 52h80v36H10z" fill="#a4572f"/><path d="M58 52h32v36H58z" fill="#7a3a20"/><path d="M8 46h84v9H8z" fill="#ffe08a"/><path d="M20 20h10v68H20zM70 20h10v68H70z" fill="#e0a13c"/><path d="M40 42h20v24H40z" fill="#ffe08a"/><circle cx="50" cy="51" r="4" fill="#2a1026"/><path d="M48 52h4v9h-4z" fill="#2a1026"/><path class="eye" d="M84 6l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff"/>`;

  const bubbles = '<g fill="#fff9"><circle class="bub" cx="42" cy="76" r="3"/><circle class="bub b" cx="56" cy="78" r="4"/><circle class="bub c" cx="50" cy="72" r="2.5"/></g>';
  const cork = (y, w) => `<path d="M${50 - w} ${y}h${w * 2}v11h-${w * 2}z" fill="#a8643c"/><path d="M50 ${y}h${w}v11H50z" fill="#824727"/>`;
  const POTIONS = [
    { to: 5, name: 'Small potion', svg: `${cork(18, 8)}<path d="M40 28h20v14l8 10v32q0 6-6 6H38q-6 0-6-6V52l8-10z" fill="#ffe9e4"/><path d="M35 64h30v19q0 4-4 4H39q-4 0-4-4z" fill="#ff4d5e"/><path d="M50 64h15v19q0 4-4 4H50z" fill="#cf2f47"/><path d="M38 50v28" stroke="#fff" stroke-width="3" stroke-linecap="round"/>${bubbles}` },
    { to: 10, name: 'Potion', svg: `${cork(8, 10)}<path d="M38 19h24v16c16 5 26 17 26 30 0 16-16 27-38 27S12 81 12 65c0-13 10-25 26-30z" fill="#ffe9e4"/><path d="M16 58q17 7 34 0t34 0c3 18-12 30-34 30S13 76 16 58z" fill="#ff4d5e"/><path d="M50 58q17-7 34 0c3 18-12 30-34 30 14-6 14-20 0-30z" fill="#cf2f47"/><path d="M24 54q3-7 11-11" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>${bubbles}` },
    { to: 14, name: 'Grand elixir', svg: `<path d="M50-2l9 9-9 9-9-9z" fill="${gold}"/>${cork(14, 11)}<path d="M36 25h28v10h-28z" fill="${goldD}"/><path d="M50 92C-2 60 10 30 38 36q12 4 12 8 0-4 12-8c28-6 40 24-12 56z" fill="#ffe9e4"/><path d="M50 87C12 64 13 46 21 47q14 6 29 0 15-6 29 0c8-1 9 17-29 40z" fill="#ff4d5e"/><path d="M50 47q15-6 29 0c8-1 9 17-29 40 12-12 12-28 0-40z" fill="#cf2f47"/><path d="M36 25h28v5H36z" fill="${gold}"/>${bubbles}` },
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
  const SPELL_NAMES = { fireball: 'Fireball', nova: 'Frost nova', teleport: 'Teleport' };
  const rank = v => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[v] || String(v));
  const SWORDS = ['Rusty sword', 'Iron sword', 'Steel sword'];
  // `sword` marks the one you start with, so it always looks like a sword.
  const look = card => card.boss ? { name: 'Dragon', svg: DRAGON }
    : card.power ? POWERS[card.power]
    : card.sword ? { name: SWORDS[card.sword - 1], svg: WEAPONS[[1, 1, 4][card.sword - 1]].svg }
    : card.suit === 'M' ? { name: SPELL_NAMES[card.spell], svg: SPELLS[card.spell] }
    : card.suit === 'T' ? { name: 'Treasure', svg: CHEST }
    : { S: MONSTERS, C: TRAPS, D: WEAPONS, H: POTIONS }[card.suit].find(x => card.v <= x.to);
  const pip = suit => `<svg class="pip" viewBox="0 0 100 100" aria-hidden="true">${PIPS[suit]}</svg>`;
  const picture = card => `<svg class="art" viewBox="-6 -12 112 116" aria-hidden="true">${floor}<g class="${'CM'.includes(card.suit) ? '' : 'bob'}">${look(card).svg}</g></svg>`;

  // Small signs used around the cards.
  const coin = '<svg class="coin" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="54" r="44" fill="#c9862a"/><circle cx="50" cy="48" r="44" fill="#ffd35c"/><circle cx="50" cy="48" r="31" fill="none" stroke="#e0a13c" stroke-width="7"/><path d="M44 32h12v32H44z" fill="#c9862a"/></svg>';
  const crack = '<svg class="crack" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#ff7a5c"/><g transform="rotate(40 50 50)"><path d="M42 44V20l8-12 8 12v16l-6 6-4-4z" fill="#fff"/><path d="M42 54l6-4 4 5 6-6v18H42z" fill="#fff"/><path d="M30 66h40v8H30zM45 74h10v16H45z" fill="#2a1026"/></g></svg>';
  const lock = '<path d="M30 46V32a20 20 0 0 1 40 0v14" fill="none" stroke="#a9bac7" stroke-width="10"/><path d="M20 44h60v44H20z" fill="#ffe08a"/><path d="M50 44h30v44H50z" fill="#e0a13c"/><circle cx="50" cy="62" r="7" fill="#2a1026"/><path d="M47 64h6v14h-6z" fill="#2a1026"/>';
  // Places on the map.
  const PLACES = {
    gate: '<path d="M14 92V46C14 8 86 8 86 46v46z" fill="#a9bac7"/><path d="M50 18c18 0 36 9 36 28v46H50z" fill="#8497a6"/><path d="M27 92V48c0-24 46-24 46 0v44z" fill="#1f0c1d"/><path d="M39 33v59M50 30v62M61 33v59M27 54h46M27 73h46" stroke="#e0a13c" stroke-width="4"/>',
    camp: '<path d="M50 14L10 84h80z" fill="#e0a13c"/><path d="M50 14l40 70H50z" fill="#b5663a"/><path d="M50 44L34 84h32z" fill="#2a1026"/><path d="M44 6l6 12 6-12" stroke="#7a3e2c" stroke-width="5" fill="none"/>',
    shrine: '<path d="M18 80h64v10H18z" fill="#8497a6"/><path d="M28 80V42c0-32 44-32 44 0v38z" fill="#a9bac7"/><path d="M50 18c13 1 22 9 22 24v38H50z" fill="#8497a6"/><path d="M50 32c11 13 14 19 14 27a14 14 0 0 1-28 0c0-8 3-14 14-27z" fill="#9df0c9"/><path d="M50 50c5 6 6 9 6 12a6 6 0 0 1-12 0c0-3 1-6 6-12z" fill="#fff"/>',
    market: '<path d="M18 44h64v44H18z" fill="#7a3e2c"/><path d="M27 58h46v16H27z" fill="#ffe08a"/><path d="M12 16h76l8 30H4z" fill="#ff7a5c"/><path d="M27 16h15l-3 30H20zM58 16h15l7 30H61z" fill="#f8edd8"/>',
    forge: '<path d="M6 36h24v-6h62v11c-16 0-24 8-26 18v7h12v18H26V66h12v-7C34 50 18 50 6 36z" fill="#c9d4dc"/><path d="M58 30h34v11c-16 0-24 8-26 18v7h12v18H58z" fill="#8fa1ae"/><path d="M50 4l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#ffc24d"/>',
    vault: CHEST,
    boss: DRAGON,
  };
  const place = kind => `<svg class="spot" viewBox="-4 -6 108 108" aria-hidden="true">${PLACES[kind]}</svg>`;
  const EMBLEM = {
    gate: () => [PLACES.gate, 'D'], boss: () => [DRAGON, 'S'],
    tunnels: () => [look({ suit: 'C', v: 3 }).svg, 'C'], slimes: () => [look({ suit: 'S', v: 2 }).svg, 'S'], scrap: () => [look({ suit: 'D', v: 2 }).svg, 'D'],
    locked: () => [lock, 'D'], lair: () => [look({ suit: 'S', v: 14 }).svg, 'S'], tomb: () => [look({ suit: 'S', v: 13 }).svg, 'S'],
  };
  const door = key => {
    const [svg, suit] = EMBLEM[key]();
    return `<svg class="door" data-suit="${suit}" viewBox="0 0 160 150" aria-hidden="true"><path d="M10 150V70C10 26 40 4 80 4s70 22 70 66v80z" fill="#844a73"/><path d="M80 4c40 0 70 22 70 66v80h-14V72C136 38 112 18 80 18z" fill="#6d3a60"/><path d="M24 150V72c0-34 24-54 56-54s56 20 56 54v78z" fill="#1f0c1d"/><path d="M10 70h14M136 70h14M10 110h14M136 110h14M80 4v14M34 24l10 12M126 24l-10 12" stroke="#4d2344" stroke-width="4"/><svg x="38" y="42" width="84" height="96" viewBox="-6 -12 112 116"><g class="bob">${svg}</g></svg></svg>`;
  };

  root.Art = { picture, place, pip, coin, crack, door, rank, name: card => look(card).name, suit: s => NAMES[s] };
})(self);
