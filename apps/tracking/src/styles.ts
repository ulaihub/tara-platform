import { CITY_CSS } from './views/city.js';
import { REALMAP_CSS } from './views/realmap.js';

/**
 * Feuille de style de la page (inline : une seule requête). Couleurs et rayons des apps
 * (tara_colors) ; thème sombre selon le téléphone ; police de la marque en deux graisses.
 */
export const CSS =
  `
@font-face{font-family:Jakarta;font-weight:500;font-display:swap;src:url(/static/jakarta-500.woff) format("woff")}
@font-face{font-family:Jakarta;font-weight:800;font-display:swap;src:url(/static/jakarta-800.woff) format("woff")}
:root{color-scheme:light dark;--bg:#F6F2EC;--card:#FFFFFF;--line:rgba(22,18,14,.09);--text:#16120E;--muted:rgba(22,18,14,.68);--faint:rgba(22,18,14,.46);--track:rgba(22,18,14,.1);--accent:#C2410C;--accent-bg:rgba(255,106,0,.08);--accent-line:rgba(255,106,0,.28);--ok:#0E7F57;--ok-bg:rgba(18,128,90,.1);--danger:#C9302C;--danger-bg:rgba(201,48,44,.08);--grad:linear-gradient(100deg,#FFB000,#FF6A00 55%,#FF3D00);--on-brand:#140800;--shadow:0 12px 32px -18px rgba(90,45,0,.35);--sheet:#FFFFFF;--glass:rgba(255,255,255,.84);--glass-line:#FFFFFF;--glass-shadow:0 12px 28px rgba(140,70,10,.08);--soft:rgba(22,18,14,.62);--panel:rgba(255,255,255,.92)}
@media (prefers-color-scheme:dark){:root{--bg:#0A0A0F;--card:#15151C;--line:rgba(255,255,255,.09);--text:#FFFFFF;--muted:rgba(255,255,255,.72);--faint:rgba(255,255,255,.5);--track:rgba(255,255,255,.13);--accent:#FFB15C;--accent-bg:rgba(255,106,0,.12);--accent-line:rgba(255,106,0,.35);--ok:#4ADE9B;--ok-bg:rgba(61,214,140,.12);--danger:#FF7A72;--danger-bg:rgba(255,107,107,.12);--shadow:none;--sheet:#16161E;--glass:rgba(255,255,255,.06);--glass-line:rgba(255,255,255,.1);--glass-shadow:none;--soft:rgba(255,255,255,.62);--panel:rgba(22,22,30,.92)}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--text);font:500 15px/1.45 Jakarta,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:480px;margin:0 auto;padding:14px 16px 28px}
header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:4px 2px 2px}
.brand{display:block;line-height:0}
.brand img{display:block;height:48px;width:auto}
.ref{font-weight:800;font-size:13px;padding:7px 11px;border-radius:999px;background:var(--card);border:1px solid var(--line)}
.card{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:16px;margin-top:12px;box-shadow:var(--shadow)}
.hero{display:flex;gap:14px;align-items:flex-start}
.badge{flex:none;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:var(--grad);color:var(--on-brand)}
.badge.ok{background:var(--ok);color:#fff}.badge.danger{background:var(--danger);color:#fff}.badge.muted{background:var(--track);color:var(--muted)}
.from{color:var(--muted);font-size:13px;margin:0}
h1{font-weight:800;font-size:23px;line-height:1.2;letter-spacing:-.01em;margin:2px 0 4px}
.sub{color:var(--muted);margin:0}
.eta{font-weight:800;color:var(--accent);margin:2px 0 0}
.bar{display:block;width:100%;height:40px;margin-top:12px}
.ends{display:flex;justify-content:space-between;font-size:12px;color:var(--faint);margin-top:2px}
.steps{display:grid;grid-template-columns:repeat(4,1fr);list-style:none;margin:16px 0 0;padding:0}
.steps li{position:relative;text-align:center;font-size:12px;color:var(--faint);font-weight:500}
.steps li::before{content:"";position:absolute;top:6px;left:-50%;width:100%;height:3px;background:var(--track)}
.steps li:first-child::before{display:none}
.steps li.done::before{background:#FF6A00}
.steps .dot{position:relative;display:block;width:15px;height:15px;margin:0 auto 6px;border-radius:50%;background:var(--track)}
.steps li.done{color:var(--text);font-weight:800}.steps li.done .dot{background:var(--grad)}
.steps li.fail{color:var(--danger);font-weight:800}.steps li.fail .dot{background:var(--danger)}
.steps time{display:block;font-weight:500;color:var(--faint);font-variant-numeric:tabular-nums}
.row{display:flex;align-items:center;gap:12px}
.grow{flex:1;min-width:0}
.avatar{flex:none;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:var(--grad);color:var(--on-brand);font-weight:800}
.name{font-weight:800;margin:0}
.small{font-size:13px;color:var(--muted);margin:0}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 18px;border-radius:16px;border:0;font:800 15px/1 Jakarta,system-ui,sans-serif;text-decoration:none;cursor:pointer}
.btn.primary{background:var(--grad);color:var(--on-brand)}
.btn.ghost{background:transparent;color:var(--text);border:1px solid var(--line)}
.btn.block{width:100%}
.label{font-size:13px;color:var(--muted);margin:0}
.amount{font-weight:800;font-size:30px;letter-spacing:-.01em;margin:2px 0 8px;font-variant-numeric:tabular-nums}
.line{display:flex;justify-content:space-between;color:var(--muted);font-size:14px;padding:3px 0;font-variant-numeric:tabular-nums}
.note{margin:12px 0 0;padding:12px 14px;border-radius:16px;background:var(--accent-bg);border:1px solid var(--accent-line);font-size:14px}
.note.ok{background:var(--ok-bg);border-color:transparent;color:var(--ok);font-weight:800}
.tile{flex:none;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:var(--accent-bg);color:var(--accent)}
form{margin:0}
textarea{display:block;width:100%;min-height:64px;margin:12px 0;padding:10px 12px;border-radius:14px;border:1px solid var(--line);background:transparent;color:var(--text);font:inherit;resize:vertical}
.choices{display:grid;gap:8px}
h2{font-weight:800;font-size:17px;margin:0}
.num{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--accent-bg);color:var(--accent);font-weight:800;font-size:14px}
.step{margin:8px 0 12px}
.field{display:block;font-size:13px;font-weight:800;color:var(--muted);margin-top:12px}
.field+textarea{margin-top:6px}
input[type=text],input[type=tel],input[type=number],input[type=password]{display:block;width:100%;min-height:48px;margin:6px 0 0;padding:10px 12px;border-radius:14px;border:1px solid var(--line);background:transparent;color:var(--text);font:inherit}
.status{margin:10px 0 0;font-size:14px;color:var(--muted)}.status:empty{display:none}
.status.ok{color:var(--ok);font-weight:800}.status.warn{color:var(--accent);font-weight:800}.status.err{color:var(--danger);font-weight:800}
.note.error{background:var(--danger-bg);border-color:transparent;color:var(--danger);font-weight:800}
.btn[disabled]{opacity:.45;cursor:not-allowed}
.center{text-align:center}
[hidden]{display:none!important}
footer{margin-top:22px;text-align:center;color:var(--faint);font-size:12px}
footer p{margin:4px 0}footer a{color:inherit}
:focus-visible{outline:3px solid #FF8A3D;outline-offset:2px}
.wrap.map{padding:0}
.top{position:relative}
header.over{position:absolute;left:0;right:0;top:0;padding:16px 20px 0;display:flex;align-items:center;gap:10px}
.tile-logo{flex:none;padding:6px 8px;border-radius:12px;background:#16120E;display:flex}
.tile-logo img{display:block;width:40px;height:28px;object-fit:contain}
.brandline{display:flex;flex-direction:column;line-height:1.3}
.brandline b{font-size:14px;font-weight:800}.brandline span{font-size:11px;color:var(--soft)}
.secure{flex:none;padding:5px 9px;border-radius:999px;background:var(--glass);border:1px solid var(--glass-line);font-size:11px;font-weight:800;display:flex;align-items:center;gap:5px}
.secure svg{fill:none;stroke:var(--ok);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.sheet{position:relative;margin-top:-50px;padding:16px 20px 20px;border-radius:28px 28px 0 0;background:var(--sheet);box-shadow:0 -16px 40px rgba(0,0,0,.2);min-height:calc(100vh - 330px)}
.sheet main{display:flex;flex-direction:column;gap:12px}
.sheet .card{margin-top:0;padding:12px 14px;background:var(--glass);border-color:var(--glass-line);box-shadow:var(--glass-shadow);-webkit-backdrop-filter:blur(18px) saturate(140%);backdrop-filter:blur(18px) saturate(140%)}
.lead{display:flex;flex-direction:column;gap:12px}
.lead p{margin:0}
.kicker{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--accent)}
.headline{display:flex;align-items:center;gap:12px}
.headline h1{flex:1;margin:0;font-size:21px}
.chip{flex:none;padding:8px 10px;border-radius:12px;background:rgba(255,177,92,.14);font-size:14px;font-weight:800;color:var(--accent);font-variant-numeric:tabular-nums}
.lead .sub,.lead .small{margin-top:-6px}
.progress{display:flex;flex-direction:column;gap:6px}
.rail{display:block;height:6px;border-radius:3px;background:var(--track);overflow:hidden}
@keyframes flow{from{background-position:0 0}to{background-position:-200% 0}}
.flow{display:block;height:6px;border-radius:3px;background:linear-gradient(90deg,#FFB000,#FF6A00,#FF3D00,#FF6A00,#FFB000);background-size:200% 100%;animation:flow 2.6s linear infinite}
.flow.k0{width:12%}.flow.k1{width:38%}.flow.k2{width:72%}.flow.k3{width:100%}
.progress.fail .flow{background:var(--danger);animation:none}
.progress ol{display:flex;justify-content:space-between;list-style:none;margin:0;padding:0}
.progress li{font-size:11px;font-weight:800;color:var(--faint)}
.progress li.on{color:var(--accent)}
.progress.fail li.on:last-child{color:var(--danger)}
.note-card{font-size:13px;line-height:1.45;color:var(--muted)}
.pay .row{gap:10px}
.pay .name{font-size:13px}.pay .small{font-size:12px;color:var(--soft)}
.op{flex:none;width:26px;height:26px;border-radius:7px;background:#FFF;box-shadow:0 0 0 1px rgba(22,18,14,.08)}
.pay .amount{font-size:18px;margin:0 0 0 6px;white-space:nowrap}
.split{margin-top:8px;padding-top:6px;border-top:1px solid var(--line)}
.pay .fee{margin-top:6px}
.actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:4px}
.actions.one{grid-template-columns:1fr}
.actions .btn{min-height:50px;font-size:14px}
.btn.call{background:rgba(74,222,155,.14);color:var(--ok)}
.btn.glass{background:var(--glass);border:1px solid var(--glass-line);box-shadow:var(--glass-shadow);color:var(--text)}
.btn.glass svg{color:var(--accent)}
.normal-call{margin:2px 0 0;text-align:center;font-size:13px}
.normal-call a{color:var(--muted);font-weight:700}
.call-screen{position:fixed;inset:0;z-index:50;overflow:hidden;display:flex;flex-direction:column;align-items:center;padding:96px 24px 40px;background:var(--sheet);color:var(--text);text-align:center}
.call-screen[hidden]{display:none}
.call-glow{position:absolute;left:50%;top:110px;width:520px;height:520px;margin-left:-260px;border-radius:50%;background:radial-gradient(circle,rgba(255,106,0,.30) 0%,rgba(255,61,0,.10) 38%,transparent 70%);filter:blur(10px);pointer-events:none}
.call-head{position:relative;display:flex;flex-direction:column;align-items:center}
.call-avatar{position:relative;width:112px;height:112px;margin-top:34px}
.call-avatar .ring{position:absolute;border-radius:50%;border:1.5px solid rgba(255,138,0,.45)}
.call-avatar .r1{inset:-16px}.call-avatar .r2{inset:-34px;border-color:rgba(255,138,0,.22)}.call-avatar .r3{inset:-54px;border-color:rgba(255,138,0,.10)}
.call-avatar .face{position:absolute;inset:0;border-radius:50%;background:var(--grad);box-shadow:0 20px 60px rgba(255,90,0,.55),inset 0 2px 0 rgba(255,255,255,.45);display:flex;align-items:center;justify-content:center;font:800 40px/1 Jakarta,system-ui,sans-serif;color:#16120E}
.call-screen[data-phase=incoming] .face,.call-screen[data-phase=calling] .face{animation:call-pulse 1.6s ease-in-out infinite}
@keyframes call-pulse{50%{transform:scale(1.06)}}
.call-name{margin:64px 0 0;font:800 30px/1.15 Jakarta,system-ui,sans-serif;letter-spacing:-.01em}
.call-sub{margin:6px 0 0;font-size:15px;color:var(--muted)}
.call-badge{display:inline-flex;align-items:center;gap:6px;margin:18px 0 0;padding:7px 14px;border-radius:999px;background:var(--glass);border:1px solid var(--glass-line);font-size:13px;font-weight:700}
.call-badge svg{fill:none;stroke:#16A34A;stroke-width:2.4;stroke-linecap:round}.call-badge circle{fill:#16A34A}
.call-state{margin:22px 0 0;min-height:1.4em;font-size:18px;font-weight:700;color:var(--muted)}
.call-screen[data-phase=talk] .call-state{font-size:34px;letter-spacing:.04em;color:var(--text)}
.call-buttons{position:relative;display:none;justify-content:center;gap:12px;margin-top:auto}
.call-screen[data-phase=incoming] [data-for=incoming]{display:flex;gap:96px}
.call-screen[data-phase=calling] [data-for=talk],.call-screen[data-phase=connecting] [data-for=talk],.call-screen[data-phase=talk] [data-for=talk],.call-screen[data-phase=over] [data-for=over]{display:flex}
.call-btn{display:flex;flex-direction:column;align-items:center;gap:8px;width:96px;padding:0;border:0;background:none;color:var(--muted);font:600 13px/1.2 Jakarta,system-ui,sans-serif;cursor:pointer}
.call-btn .disc{width:72px;height:72px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.95);box-shadow:0 10px 30px rgba(0,0,0,.18),inset 0 1px 0 rgba(255,255,255,.25)}
.call-btn svg{fill:none;stroke:#FFF;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.call-btn.red .disc{background:linear-gradient(160deg,#FF6B75,#E5252F)}.call-btn.red svg{transform:rotate(135deg)}
.call-btn.green .disc{background:linear-gradient(160deg,#4ADE80,#16A34A)}
.call-btn.glassy .disc{background:var(--glass)}.call-btn.glassy svg{stroke:var(--text)}
.call-btn.glassy[aria-pressed=true] .disc{background:var(--text)}.call-btn.glassy[aria-pressed=true] svg{stroke:var(--sheet)}
.call-normal{position:relative;margin:28px 0 0;font-size:13px;color:var(--muted)}
.call-normal a{color:var(--accent);font-weight:700}
@media (prefers-reduced-motion:reduce){.call-avatar .face{animation:none!important}}
.sheet .note{margin:0}
.sheet footer{margin-top:18px}
@media (prefers-reduced-motion:reduce){.flow{animation:none}}
.bubble{position:absolute;left:20px;right:20px;top:80px;margin:0;padding:10px 12px;border-radius:14px;background:var(--panel);font-size:13px;line-height:1.45}
.locate{position:absolute;right:20px;top:330px;min-height:44px;padding:0 12px;border-radius:14px;border:0;background:var(--sheet);color:var(--text);font:800 12px/1 Jakarta,system-ui,sans-serif;display:flex;align-items:center;gap:6px;box-shadow:0 8px 20px rgba(0,0,0,.15);cursor:pointer}
.locate svg{fill:none;stroke:var(--accent);stroke-width:2;stroke-linecap:round}
.locate[disabled]{opacity:.6}
#place{display:flex;flex-direction:column;gap:10px}
.pt{font-size:15px;margin:0}
#place .status{margin:-4px 0 0;font-size:13px}
.boxed{display:flex;flex-direction:column;justify-content:center;min-height:56px;padding:8px 14px;border-radius:16px;background:var(--glass);border:1px solid rgba(var(--fg-rgb),.14)}
.boxed span{font-size:11px;font-weight:800;color:var(--soft)}
.boxed textarea{margin:2px 0 0;padding:0;min-height:0;border:0;border-radius:0;background:transparent;font-weight:800;font-size:16px;resize:none}
.boxed textarea:focus{outline:none}.boxed:focus-within{outline:3px solid #FF8A3D;outline-offset:2px}
.more{border-radius:16px;border:1.5px dashed rgba(255,177,92,.6);padding:12px 14px}
.more summary{font-size:12px;font-weight:800;cursor:pointer}
.btn.big{height:56px;border-radius:20px;font-size:16px}
#place .small.center{margin:0}
.done{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 0;text-align:center;animation:rise .4s ease-out both}
@keyframes rise{0%{transform:translateY(14px);opacity:0}100%{transform:none;opacity:1}}
.done h1{font-size:17px;margin:0}.done p{margin:0;font-size:13px;color:var(--muted)}
.orb{position:relative;width:70px;height:70px;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:rgba(74,222,155,.14);color:#FFF}
.done.muted .orb{background:var(--track);color:var(--text)}
.orb .fill{position:absolute;left:-35px;top:28px;width:140px;height:140px;border-radius:42%;background:linear-gradient(180deg,#7CF0B8,#2CC28A 55%,#0E7F57);animation:swirl 6s linear infinite}
.done.muted .fill{display:none}
@keyframes swirl{to{transform:rotate(360deg)}}
.orb svg{position:relative;stroke-width:3}
@media (prefers-reduced-motion:reduce){.done,.orb .fill{animation:none}}
.wrap.aura{position:relative;min-height:100vh;padding:0 20px 20px;overflow:hidden}
.blobs{position:absolute;inset:0;pointer-events:none;z-index:0}
.blobs i{position:absolute;display:block;border-radius:42% 58% 70% 30%/45% 45% 55% 55%;filter:blur(46px);animation:morph 14s ease-in-out infinite alternate}
.blobs i:nth-child(1){left:-110px;top:-60px;width:320px;height:320px;background:radial-gradient(circle at 30% 30%,#FFD27A,#FF8A00);opacity:.45}
.blobs i:nth-child(2){left:200px;top:260px;width:280px;height:280px;background:radial-gradient(circle at 30% 30%,#FF8A00,#FF3D00);opacity:.22;animation-delay:-5s}
.blobs i:nth-child(3){left:-60px;top:620px;width:260px;height:260px;background:radial-gradient(circle at 30% 30%,#FFD27A,#FF8A00);opacity:.3;animation-delay:-10s}
@keyframes morph{0%{border-radius:42% 58% 70% 30%/45% 45% 55% 55%;transform:translate(0,0)}100%{border-radius:70% 30% 46% 54%/30% 39% 61% 70%;transform:translate(28px,-22px)}}
.wrap.aura>header.over{position:relative;padding:16px 0 0;z-index:1}
.wrap.aura main,.wrap.aura footer{position:relative;z-index:1}
.verify{display:flex;flex-direction:column;gap:14px;padding-top:34px}
.seal{display:flex;flex-direction:column;align-items:center;gap:8px;padding-top:10px;text-align:center}
.seal h1{font-size:23px;margin:0}.seal p{margin:0;font-size:13px;line-height:1.5;color:var(--muted)}
.shield{position:relative;width:96px;height:96px;display:grid;place-items:center}
.halo{position:absolute;inset:0;border-radius:50%;animation:radar 2.6s ease-out infinite}
@keyframes radar{0%{transform:scale(.3);opacity:.75}100%{transform:scale(1.6);opacity:0}}
.disc{position:relative;width:84px;height:84px;border-radius:50%;display:grid;place-items:center}
.disc svg{fill:none;stroke:#FFF;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.seal.ok .halo{background:rgba(44,194,138,.35)}.seal.ok .disc{background:linear-gradient(135deg,#2CC28A,#0E7F57);box-shadow:0 14px 30px rgba(14,127,87,.4)}
.seal.bad .halo{background:rgba(255,77,90,.35)}.seal.bad .disc{background:linear-gradient(135deg,#FF4D5A,#E5101F);box-shadow:0 14px 30px rgba(179,18,31,.4)}
.facts{display:flex;flex-direction:column;gap:8px;margin:0;padding:14px;background:var(--glass);border-color:var(--glass-line);box-shadow:var(--glass-shadow);-webkit-backdrop-filter:blur(18px) saturate(140%);backdrop-filter:blur(18px) saturate(140%);font-size:13px}
.facts div{display:flex;justify-content:space-between;gap:10px}
.facts dt{color:var(--soft)}.facts dd{margin:0;font-weight:800;text-align:right;font-variant-numeric:tabular-nums}
.hint{margin:0;padding:12px 14px;border-radius:16px;background:rgba(255,177,92,.1);font-size:12px;line-height:1.5}
@media (prefers-reduced-motion:reduce){.blobs i,.halo{animation:none}}
` +
  CITY_CSS +
  REALMAP_CSS;

/** Page « Devenir agence partenaire » (H11-1b) : ajoutée à cette page seulement. */
export const AGENCY_CSS = `
.agency{display:flex;flex-direction:column;gap:12px;padding-top:24px}
.agency h2{font-size:16px;font-weight:800;margin:0 0 8px}
.agency .gap{margin-top:16px}
.agency input[type=file],.agency input[type=date],.agency select{display:block;width:100%;min-height:48px;margin:6px 0 0;padding:10px 12px;border-radius:14px;border:1px solid var(--line);background:transparent;color:var(--text);font:inherit}
.agency input[type=file]{padding:6px;font-size:13px;color:var(--muted);border-style:dashed;cursor:pointer}
.agency input[type=file]::file-selector-button{margin-right:10px;min-height:36px;padding:0 14px;border:0;border-radius:12px;background:var(--accent-bg);color:var(--accent);font:800 14px Jakarta,system-ui,sans-serif;cursor:pointer}
.agency input[type=file]:hover::file-selector-button{filter:brightness(.96)}
.agency .soft{font-weight:500;color:var(--soft)}
.agency .notice{font-size:12px;line-height:1.5;margin-top:16px}
.agency .check{display:flex;gap:10px;align-items:flex-start;margin-top:12px;font-size:14px;font-weight:700}
.agency .check input{width:22px;height:22px;margin:0;accent-color:#FF8A3D}
.agency .pill{align-self:flex-start;margin:0;padding:4px 10px;border-radius:999px;font-size:13px;font-weight:800;background:var(--accent-bg);color:var(--accent)}
.agency .s-verified{background:var(--ok-bg);color:var(--ok)}.agency .s-suspended{background:var(--danger-bg);color:var(--danger)}
.codebox{display:flex;flex-direction:column;align-items:center;gap:4px}
.codebox b{font-size:30px;letter-spacing:.12em;font-family:ui-monospace,monospace}
.level ul{list-style:none;margin:0;padding:0}
.level li{padding:12px 0;border-top:1px solid var(--line)}.level li:first-child{border-top:0;padding-top:0}
.req{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;font-size:14px}
.tag{padding:2px 8px;border-radius:999px;font-size:12px;font-weight:800;background:var(--line);color:var(--muted)}
.t-approved{background:var(--ok-bg);color:var(--ok)}.t-pending{background:var(--accent-bg);color:var(--accent)}
.t-rejected,.t-expired{background:var(--danger-bg);color:var(--danger)}
.t-waiting{background:var(--accent-bg);color:var(--accent)}
.rider-list{list-style:none;margin:8px 0 0;padding:0}
.rider-list>li{padding:12px 0;border-top:1px solid var(--line)}.rider-list>li:first-child{border-top:0}
.rider-list .who{display:flex;align-items:flex-start;gap:12px}
.rider-list .state{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:6px}
.rider-list .face{flex-shrink:0;width:48px;height:48px;border-radius:50%;object-fit:cover;display:flex;align-items:center;justify-content:center;background:var(--accent-bg);color:var(--accent);font-weight:800}
.rider-list .id{display:flex;flex-direction:column;flex:1;min-width:0;font-size:14px}
.rider-list .decide{display:flex;flex-direction:column;gap:8px;margin-top:10px}
.rider-list .decide .btn{margin-top:8px;min-height:44px}
.rider-list details{margin-top:8px}.rider-list summary{cursor:pointer;font-size:13px;font-weight:700;color:var(--muted)}
.rider-list details .btn{margin-top:8px;min-height:44px}
.why{display:block;margin-top:4px;font-size:13px;font-weight:700;color:var(--danger)}
.upload .btn{margin-top:10px;min-height:44px}
.account h3{font-size:15px;font-weight:800;margin:18px 0 4px}
.account .sub .btn{margin-top:12px}
.account select{display:block;width:100%;min-height:48px;margin:6px 0 0}
.account details{margin-top:12px}.account summary{cursor:pointer;font-weight:800;font-size:14px;color:var(--accent)}
.balance{display:flex;flex-direction:column;gap:2px}.balance b{font-size:30px;font-weight:800}
.figures,.lines{list-style:none;margin:8px 0;padding:0}
.figures li,.lines li{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--line);font-size:14px}
.figures li:first-child,.lines li:first-child{border-top:0}
.lines .plus{color:var(--ok)}.lines .minus{color:var(--text)}
.figures b,.lines b{white-space:nowrap;flex-shrink:0}
.activity h3{font-size:15px;font-weight:800;margin:18px 0 6px}
.activity .bars{display:block;width:100%;height:120px;border-bottom:1px solid var(--line)}
.activity .bars .own,.activity .dot.own{fill:var(--accent);background:var(--accent)}
.activity .bars .tara,.activity .dot.tara{fill:var(--track);background:var(--track)}
.activity .months{display:flex;list-style:none;margin:4px 0 0;padding:0}
.activity .months li{flex:1;text-align:center;font-size:12px;color:var(--faint)}
.activity .legend{list-style:none;margin:8px 0 0;padding:0}.activity .legend li{display:flex;align-items:baseline;gap:6px;padding:2px 0}
.activity .dot{flex-shrink:0;display:inline-block;width:10px;height:10px;border-radius:50%}
.activity details{margin-top:12px}.activity summary{cursor:pointer;font-weight:800;font-size:14px;color:var(--accent)}
.months-table{width:100%;border-collapse:collapse;margin-top:8px;font-size:13px}
.months-table th{text-align:right;font-size:11px;color:var(--faint);font-weight:700;padding:4px 0}
.months-table td{text-align:right;padding:6px 0;border-top:1px solid var(--line);font-variant-numeric:tabular-nums}
.months-table th:first-child,.months-table td:first-child{text-align:left}
.activity .top{margin:6px 0 0;padding-left:20px}
.activity .top li{padding:6px 0;font-size:14px}.activity .top .small{display:block}
`;
