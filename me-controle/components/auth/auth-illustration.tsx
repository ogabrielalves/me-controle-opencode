"use client"

const TREE = "M0-130L24-88H13L36-50H20L44 0H-44L-20-50H-36L-13-88H-24Z"

/** Cena noturna da tela de acesso (desktop): cabana iluminada, montanhas e moedas subindo. */
export function AuthScene() {
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 900 900"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 block"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="auth-blob">
          <path d="M300 0H900V900H0C40 860 90 820 120 760C170 660 90 600 130 500C175 395 250 380 230 270C212 170 150 110 210 50C240 20 270 8 300 0Z" />
        </clipPath>
        <linearGradient id="auth-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0B0C0B" />
          <stop offset=".7" stopColor="#1A1D19" />
        </linearGradient>
        <linearGradient id="auth-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#CCFF00" stopOpacity=".35" />
          <stop offset="1" stopColor="#CCFF00" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="auth-room" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F1FFC2" />
          <stop offset="1" stopColor="#CCFF00" />
        </linearGradient>
      </defs>
      <g clipPath="url(#auth-blob)">
        <rect width="900" height="900" fill="url(#auth-sky)" />

        <g fill="#F2F2EC">
          {[
            [360, 70, 1.6, 0],
            [430, 140, 1.2, 0.8],
            [520, 60, 2, 1.6],
            [600, 170, 1.3, 0.4],
            [660, 90, 1.6, 2.1],
            [300, 200, 1.2, 1.2],
            [480, 230, 1.5, 2.6],
            [850, 260, 1.4, 0.2],
            [560, 300, 1.1, 1.9],
            [390, 300, 1.3, 0.6],
            [720, 230, 1.2, 1.4],
            [250, 120, 1.4, 2.3],
          ].map(([cx, cy, r, d]) => (
            <circle key={`${cx}-${cy}`} className="ill-tw" cx={cx} cy={cy} r={r} style={{ animationDelay: `${d}s` }} />
          ))}
          <path className="ill-tw" d="M450 100l2.5 6.5 6.5 2.5-6.5 2.5-2.5 6.5-2.5-6.5-6.5-2.5 6.5-2.5z" style={{ animationDelay: "1s" }} />
          <path className="ill-tw" d="M820 140l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" style={{ animationDelay: "2s" }} />
        </g>

        <circle className="ill-halo" cx="760" cy="140" r="110" fill="#CCFF00" />
        <circle cx="760" cy="140" r="70" fill="#CCFF00" opacity=".12" />
        <circle cx="760" cy="140" r="44" fill="#CCFF00" />
        <circle cx="746" cy="128" r="7" fill="#B8EB00" />
        <circle cx="772" cy="154" r="5" fill="#B8EB00" />
        <circle cx="768" cy="124" r="3.5" fill="#B8EB00" />

        <path d="M120 560L300 360L410 470L560 300L700 450L800 370L900 430V900H120Z" fill="#1F221E" />
        <path d="M560 300L600 345L585 350L620 390L560 360Z" fill="#2A2D28" />
        <path d="M100 650L260 500L380 590L520 470L700 610L900 520V900H100Z" fill="#262A24" />

        <g fill="#1A2B1F">
          <g transform="translate(250 640)"><path d={TREE} /></g>
          <g transform="translate(320 650) scale(.8)"><path d={TREE} /></g>
          <g transform="translate(190 690) scale(1.1)"><path d={TREE} /></g>
          <g transform="translate(770 620) scale(.9)"><path d={TREE} /></g>
          <g transform="translate(840 640) scale(1.15)"><path d={TREE} /></g>
          <g transform="translate(720 650) scale(.7)"><path d={TREE} /></g>
        </g>

        <path d="M370 720L440 560H520L590 720Z" fill="url(#auth-beam)" />

        <rect x="400" y="470" width="300" height="250" fill="#2E322B" />
        <rect x="380" y="452" width="340" height="20" rx="3" fill="#F2F2EC" />
        <rect x="380" y="468" width="340" height="6" fill="#C8C8BE" />

        <g className="ill-flicker">
          <rect x="430" y="510" width="120" height="190" fill="url(#auth-room)" />
          <path d="M450 510v190M470 510v190M490 510v190M510 510v190M530 510v190" stroke="#B8EB00" strokeWidth="3" />
          <rect x="430" y="510" width="120" height="16" fill="#111311" opacity=".15" />
        </g>
        <rect x="424" y="504" width="132" height="6" fill="#3A3D37" />

        <g className="ill-swing">
          <path d="M550 510L608 494V716L550 700Z" fill="#3A3D37" />
          <path d="M550 510L608 494V716L550 700Z" fill="none" stroke="#5D6159" strokeWidth="2" />
          <circle cx="580" cy="604" r="17" fill="#2A2D28" stroke="#CCFF00" strokeWidth="3" />
          <g className="ill-spin">
            <path d="M580 588V620M564 604H596M569 593L591 615M591 593L569 615" stroke="#CCFF00" strokeWidth="2.4" strokeLinecap="round" />
          </g>
          <circle cx="580" cy="604" r="4" fill="#CCFF00" />
        </g>

        <g fill="#F1FFC2" stroke="#111311" strokeWidth="2">
          <rect x="626" y="520" width="52" height="44" rx="3" />
          <rect x="626" y="592" width="52" height="44" rx="3" />
        </g>
        <path d="M652 520v44M626 542h52M652 592v44M626 614h52" stroke="#111311" strokeWidth="2" />
        <rect x="626" y="650" width="52" height="70" rx="26" fill="#CCFF00" opacity=".85" />

        <g>
          <rect x="420" y="700" width="140" height="18" fill="#F1FFC2" />
          <rect x="400" y="718" width="180" height="20" fill="#DDF56A" />
          <rect x="380" y="738" width="220" height="22" fill="#CCFF00" />
          <rect x="420" y="700" width="140" height="4" fill="#fff" opacity=".6" />
        </g>

        <g className="ill-up">
          <circle cx="480" cy="640" r="11" fill="#CCFF00" stroke="#111311" strokeWidth="2" />
          <text x="480" y="644" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="8" fontWeight="700" fill="#111311">R$</text>
        </g>
        <g className="ill-up" style={{ animationDelay: "2s" }}>
          <circle cx="510" cy="660" r="8" fill="#fff" stroke="#111311" strokeWidth="2" />
        </g>
        <g className="ill-up" style={{ animationDelay: "4s" }}>
          <circle cx="455" cy="670" r="9" fill="#DDF56A" stroke="#111311" strokeWidth="2" />
        </g>

        <rect x="0" y="760" width="900" height="140" fill="#141613" />
        <path d="M300 760H900V900H200C260 860 250 800 300 760Z" fill="#1B1E1A" />
        <g className="ill-shim" stroke="#CCFF00" strokeLinecap="round">
          <path d="M410 790H570" strokeWidth="5" opacity=".6" />
          <path d="M440 815H540" strokeWidth="4" opacity=".45" />
          <path d="M465 838H515" strokeWidth="3" opacity=".3" />
          <path d="M720 800H800" strokeWidth="3" opacity=".35" />
        </g>
        <path d="M740 790a24 24 0 0 0 40 0" fill="none" stroke="#CCFF00" strokeWidth="2" opacity=".35" />

        <g className="ill-sway">
          <path d="M170 800C150 740 120 710 90 700C130 700 165 730 180 790Z" fill="#1F3A2A" />
          <path d="M185 800C190 730 220 690 260 680C235 705 210 740 198 800Z" fill="#2B4A35" />
          <path d="M178 800C175 720 165 670 140 640C175 660 192 720 192 800Z" fill="#244131" />
          <path d="M170 800C150 740 120 710 90 700M185 800C190 730 220 690 260 680M178 800C175 720 165 670 140 640" fill="none" stroke="#CCFF00" strokeWidth="1.2" opacity=".5" />
        </g>
        <g className="ill-sway" style={{ animationDelay: "1.2s" }}>
          <path d="M330 790C320 740 300 720 280 715C310 715 330 740 340 785Z" fill="#244131" />
          <path d="M342 790C348 745 370 725 395 720C378 738 360 760 352 790Z" fill="#1F3A2A" />
        </g>
        <circle cx="230" cy="790" r="26" fill="#1A2B1F" />
        <circle cx="262" cy="796" r="18" fill="#203426" />
        <circle cx="640" cy="760" r="18" fill="#1A2B1F" />
        <circle cx="664" cy="764" r="12" fill="#203426" />
      </g>
    </svg>
  )
}

/** Faixa de ilustração do topo da tela de acesso no celular. */
export function AuthSceneMobile() {
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 900 900"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 block"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="auth-m-wave">
          <path d="M0 0H900V740C760 830 610 700 450 770S150 870 0 790Z" />
        </clipPath>
        <linearGradient id="auth-m-room" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F1FFC2" />
          <stop offset="1" stopColor="#CCFF00" />
        </linearGradient>
      </defs>
      <g clipPath="url(#auth-m-wave)">
        <rect width="900" height="900" fill="#111311" />
        <g fill="#F2F2EC">
          <circle className="ill-tw" cx="160" cy="140" r="3" />
          <circle className="ill-tw" cx="300" cy="90" r="2.5" style={{ animationDelay: ".8s" }} />
          <circle className="ill-tw" cx="430" cy="180" r="3" style={{ animationDelay: "1.6s" }} />
          <circle className="ill-tw" cx="560" cy="110" r="2.4" style={{ animationDelay: ".4s" }} />
          <circle className="ill-tw" cx="80" cy="260" r="2.6" style={{ animationDelay: "2.1s" }} />
          <circle className="ill-tw" cx="620" cy="240" r="2.2" style={{ animationDelay: "1.2s" }} />
        </g>
        <circle className="ill-halo" cx="740" cy="190" r="120" fill="#CCFF00" />
        <circle cx="740" cy="190" r="56" fill="#CCFF00" />
        <path d="M0 520L180 360L320 470L480 330L640 460L780 380L900 440V900H0Z" fill="#1F221E" />
        <path d="M0 620L160 500L300 590L460 480L660 610L900 520V900H0Z" fill="#262A24" />
        <g fill="#1A2B1F">
          <g transform="translate(150 650) scale(1.3)"><path d={TREE} /></g>
          <g transform="translate(250 660)"><path d={TREE} /></g>
          <g transform="translate(790 640) scale(1.2)"><path d={TREE} /></g>
        </g>
        <rect x="340" y="470" width="300" height="250" fill="#2E322B" />
        <rect x="320" y="452" width="340" height="20" rx="3" fill="#F2F2EC" />
        <rect x="370" y="510" width="120" height="190" fill="url(#auth-m-room)" />
        <path d="M390 510v190M410 510v190M430 510v190M450 510v190M470 510v190" stroke="#B8EB00" strokeWidth="3" />
        <path d="M490 510L548 494V716L490 700Z" fill="#3A3D37" stroke="#5D6159" strokeWidth="2" />
        <circle cx="520" cy="604" r="17" fill="#2A2D28" stroke="#CCFF00" strokeWidth="3" />
        <g className="ill-spin">
          <path d="M520 588V620M504 604H536" stroke="#CCFF00" strokeWidth="2.4" strokeLinecap="round" />
        </g>
        <rect x="566" y="520" width="52" height="44" rx="3" fill="#F1FFC2" stroke="#111311" strokeWidth="2" />
        <rect x="566" y="592" width="52" height="44" rx="3" fill="#F1FFC2" stroke="#111311" strokeWidth="2" />
        <rect x="360" y="700" width="140" height="18" fill="#F1FFC2" />
        <rect x="340" y="718" width="180" height="20" fill="#DDF56A" />
        <rect x="320" y="738" width="220" height="22" fill="#CCFF00" />
        <g className="ill-up">
          <circle cx="420" cy="640" r="13" fill="#CCFF00" stroke="#111311" strokeWidth="2" />
          <text x="420" y="645" textAnchor="middle" fontFamily="Geist Mono, monospace" fontSize="10" fontWeight="700" fill="#111311">R$</text>
        </g>
        <g className="ill-up" style={{ animationDelay: "3s" }}>
          <circle cx="450" cy="660" r="9" fill="#fff" stroke="#111311" strokeWidth="2" />
        </g>
        <rect x="0" y="760" width="900" height="140" fill="#141613" />
      </g>
    </svg>
  )
}

export function AuthLogo({ size = 44, bordered = false }: { size?: number; bordered?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true" className="shrink-0">
      <rect width="34" height="34" rx="10" fill="#111311" stroke={bordered ? "#3A3D37" : undefined} />
      <path
        className="ill-drawl"
        d="M8 23V12l5.5 6.5L17 14l3.5 4.5L26 12v11"
        fill="none"
        stroke="#CCFF00"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
