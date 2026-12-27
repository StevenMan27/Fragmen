// Ilustrasi kastil di atas bukit; langit dan warna mengikuti musim lewat CSS.
const CRENELS = [124, 138, 152, 166, 180];
const FLAKES = [[28, 22, 2.2], [62, 44, 1.8], [96, 18, 2], [130, 34, 1.6], [232, 20, 2], [262, 48, 1.8], [292, 26, 2.2], [188, 14, 1.6]];

export function CastleScene({ winter }: { winter: boolean }) {
  return (
    <div className="kerajaan-scene" aria-hidden="true">
      <svg className="kerajaan-castle" viewBox="0 0 320 130" preserveAspectRatio="xMidYMax meet" focusable="false">
        <path className="kerajaan-hill-back" d="M0 98 Q48 70 98 94 T196 88 T320 96 V130 H0 Z" />
        <path className="kerajaan-hill" d="M0 113 Q60 94 124 109 T238 105 T320 111 V130 H0 Z" />
        <rect className="kerajaan-wall" x="94" y="64" width="30" height="48" />
        <polygon className="kerajaan-roof" points="91,64 109,40 127,64" />
        <rect className="kerajaan-window" x="105" y="78" width="8" height="12" rx="4" />
        <rect className="kerajaan-wall" x="196" y="60" width="30" height="52" />
        <polygon className="kerajaan-roof" points="193,60 211,32 229,60" />
        <rect className="kerajaan-window" x="207" y="74" width="8" height="12" rx="4" />
        <rect className="kerajaan-tower" x="124" y="52" width="72" height="60" />
        {CRENELS.map((x) => <rect key={x} className="kerajaan-tower" x={x} y="46" width="10" height="8" />)}
        <rect className="kerajaan-window" x="136" y="68" width="6" height="10" rx="3" />
        <rect className="kerajaan-window" x="178" y="68" width="6" height="10" rx="3" />
        <circle className="kerajaan-window" cx="160" cy="64" r="4" />
        <path className="kerajaan-gate" d="M150 112 V88 a10 10 0 0 1 20 0 V112 Z" />
        <rect className="kerajaan-flagpole" x="159" y="24" width="2" height="24" />
        <polygon className="kerajaan-flag" points="161,25 178,30 161,36" />
        <path className="kerajaan-road" d="M152 112 H168 L182 130 H138 Z" />
        {winter ? (
          <g className="kerajaan-flakes">
            {FLAKES.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} className="kerajaan-flake" cx={cx} cy={cy} r={r} />)}
          </g>
        ) : null}
      </svg>
    </div>
  );
}
