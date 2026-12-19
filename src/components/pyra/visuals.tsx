import type { ReactNode } from "react";

export type IconName = "grid" | "flame" | "map" | "clock" | "spark" | "info" | "arrow" | "chevron" | "layers" | "calendar" | "wind" | "droplet" | "thermo" | "eye" | "menu";

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: Record<IconName, ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></>,
    flame: <><path d="M12 21c4.2 0 7-2.7 7-6.5 0-3.3-2.2-5.1-4.5-7.7-.8 2.2-2.1 3.3-3 3.7.2-3.1-.9-5.7-3.1-7.5C8.7 6.9 5 9.6 5 14.5 5 18.3 7.8 21 12 21Z" /><path d="M12 21c-1.6-1-2.2-2.4-2.1-3.9.1-1.3.9-2.4 2.1-3.5.5 1.1 1.2 1.8 1.8 2.3.2 1.4-.2 2.8-1.8 5.1Z" /></>,
    map: <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" /><path d="M9 3v15M15 6v15" /></>,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></>,
    spark: <><path d="m12 2 1.2 6.8L20 10l-6.8 1.2L12 18l-1.2-6.8L4 10l6.8-1.2L12 2Z" /><path d="m19 16 .5 2.5L22 19l-2.5.5L19 22l-.5-2.5L16 19l2.5-.5L19 16Z" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
    arrow: <><path d="M5 12h13M13 6l6 6-6 6" /></>,
    chevron: <path d="m9 18 6-6-6-6" />,
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    calendar: <><rect x="3" y="4.5" width="18" height="16" rx="1" /><path d="M16 2.5v4M8 2.5v4M3 9.5h18" /></>,
    wind: <><path d="M3 8h12a3 3 0 1 0-3-3M3 12h16a2 2 0 1 1-2 2M3 16h10a3 3 0 1 1-3 3" /></>,
    droplet: <path d="M12 3s6 6.2 6 11a6 6 0 0 1-12 0c0-4.8 6-11 6-11Z" />,
    thermo: <><path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0Z" /><path d="M12 12V6" /></>,
    eye: <><path d="M2.5 12s3.3-5 9.5-5 9.5 5 9.5 5-3.3 5-9.5 5-9.5-5-9.5-5Z" /><circle cx="12" cy="12" r="2" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  };
  return <svg {...common} aria-hidden="true">{paths[name]}</svg>;
}

export const navItems = [
  ["overview", "Overview", "grid"], ["risk", "Fire risk", "flame"], ["geography", "Geographical intelligence", "map"], ["history", "Historical data", "clock"], ["prediction", "Prediction center", "spark"], ["model", "About the model", "info"],
] as const;
export type View = typeof navItems[number][0];

const topography = ["M-30 86 C 58 28 109 38 165 92 S 278 176 361 120 S 470 22 570 77 S 701 173 788 112 S 894 22 1005 80 S 1124 187 1235 112 S 1398 24 1634 94", "M-30 121 C 48 64 116 72 179 124 S 285 208 372 153 S 480 58 583 111 S 710 207 801 145 S 903 58 1018 116 S 1132 221 1248 148 S 1412 56 1634 128", "M-30 158 C 43 102 122 108 191 161 S 294 246 384 190 S 491 96 595 148 S 720 244 814 180 S 913 96 1030 153 S 1140 258 1260 185 S 1426 94 1634 166", "M-30 198 C 42 143 126 148 202 203 S 302 286 394 231 S 504 135 608 187 S 730 283 827 221 S 928 136 1044 194 S 1153 298 1274 224 S 1440 135 1634 204", "M-30 240 C 35 184 130 190 212 244 S 311 327 405 272 S 516 177 620 230 S 744 324 840 263 S 938 177 1059 236 S 1168 339 1288 266 S 1454 178 1634 248", "M-30 285 C 30 228 133 236 221 289 S 319 372 414 317 S 528 222 633 276 S 758 370 851 308 S 953 222 1071 282 S 1178 384 1302 311 S 1465 222 1634 293", "M-30 332 C 25 275 138 280 228 334 S 325 419 423 362 S 536 268 646 322 S 767 416 863 355 S 963 269 1084 328 S 1188 431 1315 358 S 1474 269 1634 340", "M-30 381 C 21 325 142 328 236 383 S 334 467 432 411 S 549 315 657 370 S 781 464 876 402 S 974 316 1097 376 S 1200 478 1328 406 S 1485 318 1634 389", "M-30 432 C 16 375 149 378 245 433 S 342 516 442 461 S 558 366 670 421 S 792 514 889 452 S 985 366 1110 426 S 1215 528 1340 456 S 1495 367 1634 438", "M-30 486 C 13 429 153 432 253 488 S 350 570 454 515 S 570 419 682 475 S 803 568 900 506 S 1000 420 1125 480 S 1226 582 1355 510 S 1504 422 1634 492", "M-30 542 C 7 484 157 487 260 543 S 358 626 464 570 S 581 475 694 530 S 816 624 914 561 S 1015 475 1138 535 S 1240 638 1368 566 S 1513 479 1634 548", "M-30 598 C 4 540 163 543 267 599 S 364 682 474 625 S 589 530 705 586 S 826 680 926 617 S 1025 531 1152 591 S 1252 694 1380 622 S 1522 535 1634 604", "M-30 655 C 2 596 169 600 275 656 S 372 738 482 682 S 600 587 716 643 S 838 737 938 674 S 1038 588 1166 648 S 1263 751 1392 679 S 1530 593 1634 661", "M-30 712 C -4 653 174 657 284 713 S 380 795 493 739 S 610 644 729 700 S 849 794 950 731 S 1050 645 1180 705 S 1275 808 1404 736 S 1538 650 1634 718", "M-30 770 C -6 710 180 715 292 771 S 389 852 503 797 S 621 701 741 758 S 862 851 963 789 S 1063 703 1192 763 S 1288 865 1418 794 S 1548 708 1634 776"];

export function TopoField({ small = false }: { small?: boolean }) { return <svg className={small ? "topo topo-small" : "topo"} viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="topoFade" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#9dba9b" stopOpacity=".58" /><stop offset=".48" stopColor="#b9f34a" stopOpacity=".74" /><stop offset="1" stopColor="#d28a67" stopOpacity=".4" /></linearGradient></defs>{topography.map((d, i) => <path key={d} d={d} style={{ animationDelay: `${i * -1.3}s` }} />)}<path className="topo-highlight" d={topography[5]} /></svg>; }
export function Brand({ compact = false }: { compact?: boolean }) { return <div className={`brand ${compact ? "brand-compact" : ""}`}><span className="brand-mark"><span /><span /><span /></span><span>PYRA</span>{!compact && <small>FOREST INTELLIGENCE</small>}</div>; }
