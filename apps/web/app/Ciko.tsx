export default function Ciko({ event = 0 }: { event?: number }) {
  return (
    <svg
      key={event}
      id="ciko"
      role="img"
      aria-label="Ciko, celengan ayam Catet"
      className={event ? "cheer" : ""}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 300 265"
    >
      <ellipse
        cx="151"
        cy="248"
        rx="104"
        ry="12"
        fill="#2d2238"
        opacity=".10"
      />
      <path
        fill="#fa9630"
        d="M87 223q-23 16-11 24 21 11 45-14m89-10q23 16 11 24-21 11-45-14"
      />
      <path
        className="flap"
        fill="#ffa82a"
        d="M70 148C15 114-6 119 10 154Q24 186 68 192M230 148C285 114 306 119 290 154Q276 186 232 192"
      />
      <path
        fill="#ff6046"
        d="M103 72C70 46 93 17 122 35 118-3 167-6 170 34 205 10 219 54 187 72Z"
      />
      <path
        fill="#ffbe38"
        d="M33 162C33 71 76 52 147 52S267 78 267 161Q267 241 150 243T33 162Z"
      />
      <path
        fill="#ffdc76"
        d="M41 140Q49 58 149 58 231 58 249 115 213 77 155 79T41 140"
      />
      <path
        fill="#fff3ce"
        d="M68 187Q78 138 148 137 217 137 233 191 240 232 150 237 76 235 68 187"
      />
      <g fill="#322638">
        <rect x="112" y="69" width="76" height="10" rx="5" />
        <path d="M48 115Q48 104 87 101T143 110H158Q169 98 213 101T252 115L248 126C245 167 220 176 186 166Q159 159 157 123H143Q141 159 114 166C81 176 55 167 52 126Z" />
      </g>
      <g className="blink">
        <g fill="#fff">
          <circle cx="100" cy="132" r="12" />
          <circle cx="200" cy="132" r="12" />
        </g>
        <g fill="#43354b">
          <circle cx="104" cy="134" r="7" />
          <circle cx="204" cy="134" r="7" />
        </g>
      </g>
      <path
        d="M68 121l7-7m-5 18 17-18m134 8 6-6"
        stroke="#72677d"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M129 165q21 47 42 0" fill="#c54b39" />
      <path d="M124 163q26-30 52 0-26 24-52 0" fill="#ff842b" />
      <g fill="#ff9573">
        <ellipse cx="81" cy="181" rx="15" ry="7" />
        <ellipse cx="219" cy="181" rx="15" ry="7" />
      </g>
      <path
        className="glint"
        fill="#fff"
        d="M248 71q3 26 24 26-21 3-24 27-3-24-24-27 21-3 24-26"
      />
      {event > 0 && (
        <g className="gift">
          <circle
            cx="150"
            cy="72"
            r="21"
            fill="#ffda68"
            stroke="#ff8c21"
            strokeWidth="5"
          />
          <text
            x="150"
            y="79"
            fontWeight="900"
            textAnchor="middle"
            fontSize="19"
          >
            Rp
          </text>
        </g>
      )}
    </svg>
  );
}
