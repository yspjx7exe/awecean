import{avatarUrl as w,esc as z,firstChar as y,html as s,localDayKey as L,objectPath as k,objectTone as v,prettyNumber as f,raw as j,roleName as x,userPath as m}from"./utils.js";import{icon as i}from"./icons.js";function h(e,a){if(!e||!String(e).startsWith("/api/media/"))return e;const t=String(e).includes("?")?"&":"?";return`${e}${t}w=${a}&q=82&v=5`}export const NAV_ITEMS=[{key:"home",href:"/cover",label:"首页",icon:"home"},{key:"explore",href:"/explore",label:"发现",icon:"compass"},{key:"leaderboard",href:"/leaderboard",label:"排行榜",icon:"trophy"},{key:"people",href:"/people",label:"寻人",icon:"users"},{key:"galaxy",href:"/galaxy",label:"根号12星系",icon:"sparkles"},{key:"help",href:"/help",label:"帮助",icon:"book"}];export function brandMark(e="normal"){return s`<span class="brand-mark brand-mark--${e}" aria-hidden="true">
    <img src="/assets/logo.png?v=3.0" alt="" loading="eager" decoding="async" />
  </span>`}export function brand(){return s`<a class="brand" href="/cover" aria-label="Awecean · 返回封面">
    ${brandMark()}
    <span class="brand-text"><span class="brand-cn">Awecean</span></span>
  </a>`}export function avatar(e,a=40,t=""){const n=typeof e=="string"?e:e?.username||"用户",l=typeof e=="string"?"/assets/default-avatar.jpg":w(e),r=typeof e=="object"&&a>=34?e?.avatarFrame:null,d=typeof e=="object"&&a>=42?(e?.pendants||[]).slice(0,2):[];return s`<span class="avatar ${t} ${r?"has-frame":""}" style="--avatar-size:${a}px;--frame-x:${typeof e=="object"&&e?.avatarFrameX||0}%;--frame-y:${typeof e=="object"&&e?.avatarFrameY||0}%">
    <img data-avatar-image="1" src="${h(l,Math.max(48,Math.min(256,Math.round(a*2))))}" alt="${n}的头像" width="${a}" height="${a}" loading="${a<=96?"eager":"lazy"}" decoding="async" />
    ${r?s`<img class="avatar__frame ${typeof e=="object"&&e?.avatarFrameBehind?"avatar__frame--behind":""}" src="${h(r,256)}" alt="" aria-hidden="true" loading="eager" />`:""}
    ${d.length?s`<span class="avatar__pendants">${d.map(c=>s`<img class="avatar__pendant" src="${h(c.url,96)}" alt="" aria-hidden="true" loading="eager" style="transform:scale(${c.scale||1})" />`)}</span>`:""}
  </span>`}export function levelPill(e){return s`<span class="level-pill level-pill--${e}">
    <span class="level-pill__dot"></span>L${e}
  </span>`}export function roleBadge(e){return e?e.role==="owner"?s`<span class="role-badge role-badge--owner">${i("crown",{size:12})}帝企鹅</span>`:e.role==="pelican"?s`<span class="role-badge role-badge--pelican">${i("shield",{size:12})}鹈鹕</span>`:e.role==="sparrow"?s`<span class="role-badge role-badge--sparrow">${i("feather",{size:12})}麻雀</span>`:"":""}export function fxTags(e){return!e?.showFxTags||!Array.isArray(e.fxTags)||!e.fxTags.length?"":s`${e.fxTags.map(a=>s`<span class="fx-tag fx-tag--${a.level}" title="${a.label}">${a.label}</span>`)}`}export function identityLine(e,{compact:a=!1}={}){return e?s`<span class="identity-line">
    ${levelPill(e.level||1,{showName:!a})} ${roleBadge(e)}
  </span>`:""}export function layout(e,{me:a,active:t="home"}={}){const n=a?.user,l=a?.permissions?.isAdmin,r=n?.role==="guest",d=[...NAV_ITEMS.slice(0,2),...r?[]:[{key:"create",href:"/create",label:"创建",icon:"plus"}],...NAV_ITEMS.slice(2),...n&&!r?[{key:"fx",href:"/fx",label:"A 币 · FX",icon:"chart"}]:[],...n&&!r?[{key:"progress",href:"/progress",label:"进步",icon:"crown"}]:[],...n&&!r?[{key:"profile",href:m(n),label:"我的",icon:"user"}]:[],...r?[]:[{key:"settings",href:"/settings",label:"设置",icon:"settings"}],...l&&!r?[{key:"admin",href:"/admin",label:"管理台",icon:"shield"}]:[]].map(o=>s`<a class="sidebar__link ${t===o.key?"is-active":""}" href="${o.href}">
      <span class="sidebar__icon">${i(o.icon,{size:18})}</span>
      <span>${o.label}</span>
    </a>`),c=(r?[NAV_ITEMS[0],NAV_ITEMS[1],NAV_ITEMS[3],NAV_ITEMS[4],{key:"profile",href:"/auth?mode=login",label:"我的",icon:"user"}]:[NAV_ITEMS[0],NAV_ITEMS[1],{key:"create",href:"/create",label:"创建",icon:"plus",center:!0},NAV_ITEMS[2],{key:"profile",href:n?m(n):"/cover",label:"我的",icon:"user"}]).map(o=>s`<a class="dock__item ${o.center?"dock__item--create":""} ${t===o.key||o.key==="profile"&&t==="profile"?"is-active":""}" href="${o.href}">
      <span class="dock__icon">${i(o.icon,{size:o.center?24:21})}</span>
      <span class="dock__label">${o.label}</span>
    </a>`);return s`<div class="app-shell">
    <aside class="sidebar" aria-label="主要导航">
      <div class="sidebar__brand">${brand()}</div>
      <nav class="sidebar__nav">${d}</nav>
      ${n?s`<div class="sidebar__foot">
            ${r?s`<span class="sidebar__account">
                  ${avatar(n,38)}
                  <span class="sidebar__account-text"><strong>游客</strong><small>游客模式</small></span>
                </span>`:s`<a class="sidebar__account" href="${m(n)}">
                  ${avatar(n,38)}
                  <span class="sidebar__account-text">
                    <strong>${n.username}</strong>
                    <small>${x(n.role)}</small>
                  </span>
                </a>`}
            <button class="sidebar__logout" type="button" data-logout aria-label="${r?"退出游客模式":"退出登录"}">
              ${i("logout",{size:16})}
            </button>
          </div>`:""}
    </aside>

    <div class="workbench">
      <header class="topbar">
        <div class="topbar__inner">
          <div class="topbar__left">${brand()}</div>
          <form class="topbar__search-form" action="/people" method="get" role="search">
            ${i("search",{size:17})}
            <input name="q" type="search" placeholder="搜索用户" aria-label="搜索用户" autocomplete="off" />
          </form>
          <a class="icon-btn topbar__search-mobile" href="/people" aria-label="搜索">${i("search",{size:19})}</a>
          <div class="topbar__actions">
            ${r?s`<span class="guest-badge">游客 · 只读</span>`:s`<a class="topbar__create" href="/create">${i("plus",{size:15})}<span>创建</span></a>
                  <a class="icon-btn icon-btn--badge topbar__mail" href="/mail" aria-label="信箱">
                    ${i("mail",{size:19})}
                    ${a?.mailUnread?s`<span class="icon-btn__dot">${a.mailUnread>9?"9+":a.mailUnread}</span>`:""}
                  </a>
                  <a class="icon-btn topbar__fx" href="/fx" aria-label="A 币">${i("chart",{size:18})}</a>
                  <a class="icon-btn topbar__settings" href="/settings" aria-label="设置">${i("settings",{size:18})}</a>
                  ${n?s`<a class="topbar__avatar" href="${m(n)}" aria-label="我的主页">${avatar(n,34)}</a>`:""}`}
            ${l&&!r?s`<a class="icon-btn icon-btn--badge topbar__bell" href="/admin?tab=reports" aria-label="管理台通知">
                  ${i("bell",{size:19})}
                  ${a?.inboxCount?s`<span class="icon-btn__dot">${a.inboxCount>9?"9+":a.inboxCount}</span>`:""}
                </a>`:""}
          </div>
        </div>
      </header>

      <main class="page" id="page">${e}</main>
    </div>

    <nav class="mobile-dock" aria-label="移动端导航">${c}</nav>
  </div>`}function q(e){return{home:"首页",explore:"探索",leaderboard:"排行榜",people:"寻人",settings:"设置",profile:"个人主页",admin:"管理台",object:"敬畏对象",create:"创建"}[e]||"Awecean"}export function pageHead({eyebrow:e="",title:a,description:t="",actions:n="",className:l="",center:r=!1}){return s`<header class="page-head ${r?"page-head--center":""} ${l}">
    <div class="page-head__text">
      ${e?s`<p class="eyebrow">${e}</p>`:""}
      <h1>${a}</h1>
      ${t?s`<p class="page-head__desc">${t}</p>`:""}
    </div>
    ${n?s`<div class="page-head__actions">${n}</div>`:""}
  </header>`}export function sectionHead({title:e,sub:a="",link:t="",linkLabel:n="查看全部",className:l=""}){return s`<div class="section-head ${l}">
    <div><h2>${e}</h2>${a?s`<p>${a}</p>`:""}</div>
    ${t?s`<a class="text-link" href="${t}">${n}${i("arrow-right",{size:15})}</a>`:""}
  </div>`}export function objectCard(e,{variant:a="default",showOwner:t=!0}={}){const n=!!e.mainImage,[l,r]=v(e.name);return s`<a class="object-card object-card--${a} ${n?"":"is-text"}" href="${k(e)}" data-object-card>
    <div class="object-card__media" style="--tone-a:${l};--tone-b:${r}">
      ${n?s`<img src="${h(e.mainImage,640)}" alt="${e.name}" loading="lazy" decoding="async" />`:s`<div class="object-card__texture"><span>${y(e.name)}</span><i></i></div>`}
      <span class="object-card__badge">${e.weekRespects?s`本周 ${e.weekRespects}`:s`新近`}</span>
      ${e.visibility==="private"?s`<span class="object-card__private">${i("lock",{size:11})} 私有</span>`:""}
    </div>
    <div class="object-card__body">
      <div class="object-card__heading">
        <h3>${e.name}</h3>
        <span class="object-card__hearts">${i("heart",{size:12})} ${f(e.respects)}</span>
      </div>
      <div class="object-card__tags">
        <span class="kind-tag kind-tag--${e.kind||"real"}">${e.kind==="fun"?"fun":"real"}</span>
        ${(e.tags||[]).slice(0,3).map(d=>s`<span class="object-tag">#${d}</span>`)}${(e.tags||[]).length>3?s`<span class="object-tag">…</span>`:""}
      </div>
      <div class="object-card__meta">
        ${t&&e.owner?s`<span class="object-card__owner" data-owner-username="${e.owner.username}">${avatar(e.owner,24)} ${e.owner.username}</span>`:s`<span>${i("feather",{size:12})} 值得被记住</span>`}
        <span class="object-card__week">${e.weekRespects?`本周 +${e.weekRespects}`:"刚刚出现"}</span>
      </div>
    </div>
  </a>`}export function objectRow(e,a){return s`<li class="object-row">
    <span class="object-row__rank">${String(a).padStart(2,"0")}</span>
    <a class="object-row__link" href="${k(e)}">
      <span class="object-row__thumb" style="--tone-a:${v(e.name)[0]};--tone-b:${v(e.name)[1]}">
        ${e.mainImage?s`<img src="${e.mainImage}" alt="" loading="lazy" />`:y(e.name)}
      </span>
      <span class="object-row__text"><strong>${e.name}</strong><small>${e.weekRespects?`本周 +${e.weekRespects}`:"公开对象"}</small></span>
      <span class="object-row__count"><strong>${f(e.respects)}</strong><small>次</small></span>
      ${i("chevron-right",{size:16})}
    </a>
  </li>`}export function userCard(e,{viewerId:a=null}={}){const t=e.isFollowing;return s`<article class="user-card">
    <a class="user-card__link" href="${m(e)}" aria-label="查看 ${e.username} 的主页">
      ${avatar(e,58,"user-card__avatar")}
      <div class="user-card__head">
        <h3>${e.username}</h3>
        ${identityLine(e,{compact:!0})}
        ${fxTags(e)}
      </div>
      <p class="user-card__bio">${e.signature||"这个人还没有写下签名。"}</p>
      <div class="user-card__stats">
        <span><strong>${f(e.totalRespects)}</strong>累计</span>
        <span><strong>${e.currentStreak}</strong>连续</span>
        <span><strong>${f(e.followerCount)}</strong>粉丝</span>
      </div>
    </a>
    ${a&&a!=="guest"&&a!==e.id?s`<button class="follow-btn ${t?"is-following":""}" type="button" data-follow="${e.id}">
          ${i(t?"user-check":"user-plus",{size:14})}<span>${t?"已关注":"关注"}</span>
        </button>`:""}
  </article>`}export function rankRow(e,a,{metric:t="total"}={}){const n=t==="forget"?`${e.longestForgetDays}`:t==="level"?`L${e.level}`:`${f(e.totalRespects)}`;return s`<li class="rank-row">
    <span class="rank-row__no ${a<=3?`is-top rank-${a}`:""}">${String(a).padStart(2,"0")}</span>
    <a class="rank-row__person" href="${m(e)}">
      ${avatar(e,38)}
      <span class="rank-row__name"><strong>${e.username}</strong><small>${levelPill(e.level)} ${e.currentStreak?`连续 ${e.currentStreak} 天`:"未连续"}</small></span>
    </a>
    <span class="rank-row__metric"><strong>${n}</strong><small>${t==="forget"?"最长忘日":t==="level"?"等级":"次敬畏"}</small></span>
  </li>`}export function statBlock(e,a,{accent:t=!1,iconName:n=""}={}){return s`<div class="stat-block ${t?"is-accent":""}">
    ${n?s`<span class="stat-block__icon">${i(n,{size:15})}</span>`:""}
    <strong>${e}</strong><span>${a}</span>
  </div>`}export function emptyState({title:e="这里什么都没有呀",action:a=""}){return s`<div class="empty-state">
    <img class="empty-state__image" src="/assets/empty-state.webp" alt="${e}" loading="lazy" decoding="async" />
    ${a||""}
  </div>`}export function loadingState(e="正在抵达"){return s`<div class="loading-state"><span class="loader-ring"></span><span>${e}</span></div>`}export function skeletonGrid(e=6){return s`<div class="skeleton-grid">${Array.from({length:e},()=>s`<div class="skeleton-card"><div class="skeleton-block"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div></div>`)}</div>`}export function toast(e,a="info"){const t=document.getElementById("toasts");if(!t)return;const n=document.createElement("div");n.className=`toast toast--${a}`;const l=a==="success"?"check":a==="error"?"alert":"info";for(n.innerHTML=`<span class="toast__icon">${i(l,{size:16}).value}</span><span>${z(e)}</span>`,t.appendChild(n),requestAnimationFrame(()=>n.classList.add("is-visible"));t.children.length>3;)t.firstElementChild.remove();setTimeout(()=>{n.classList.remove("is-visible"),setTimeout(()=>n.remove(),300)},a==="error"?4200:3200)}export function followButton(e,{small:a=!1}={}){return e?s`<button class="follow-btn ${a?"follow-btn--small":""} ${e.isFollowing?"is-following":""}" type="button" data-follow="${e.id}">
    ${i(e.isFollowing?"user-check":"user-plus",{size:14})}<span>${e.isFollowing?"已关注":"关注"}</span>
  </button>`:""}export function quotePanel(e,a="",{source:t="",compact:n=!1}={}){return s`<figure class="quote-panel ${n?"quote-panel--compact":""}">
    <span class="quote-panel__mark">“</span>
    <blockquote>${e}</blockquote>
    <figcaption><span></span>${a}${t?s` · ${t}`:""}</figcaption>
  </figure>`}export function progressRing(e,a,{size:t=86,label:n=""}={}){const l=a>0?Math.min(1,e/a):0,r=38,d=2*Math.PI*r,c=d*(1-l);return s`<div class="progress-ring" style="--ring-size:${t}px">
    <svg viewBox="0 0 92 92" aria-hidden="true">
      <circle cx="46" cy="46" r="${r}" class="progress-ring__track"/>
      <circle cx="46" cy="46" r="${r}" class="progress-ring__fill" stroke-dasharray="${d}" stroke-dashoffset="${c}"/>
    </svg>
    <span class="progress-ring__center"><strong>${e}</strong><small>${n||`/ ${a}`}</small></span>
  </div>`}export function respectCalendar(e=[],{weeks:a=10,compact:t=!1}={}){const n=new Set(e),l=L(),[r,d,c]=l.split("-").map(Number),o=new Date(Date.UTC(r,d-1,c)),p=[];for(let $=a*7-1;$>=0;$-=1){const b=new Date(o.getTime()-$*864e5).toISOString().slice(0,10);p.push({key:b,active:n.has(b),future:!1})}return s`<div class="respect-calendar ${t?"is-compact":""}" aria-label="敬畏日历">
    ${p.map($=>s`<span class="respect-calendar__cell ${$.active?"is-active":""} ${$.future?"is-future":""}" title="${$.key}${$.active?" · 已敬畏":""}"></span>`)}
  </div>`}export function infoLine(e,a,t=""){return s`<div class="info-line">
    <span class="info-line__label">${t?i(t,{size:15}):""}${e}</span>
    <span class="info-line__value">${a||"—"}</span>
  </div>`}export function tag(e,a=""){return s`<span class="tag ${a?`tag--${a}`:""}">${e}</span>`}export function modalShell({title:e="",body:a,footer:t="",wide:n=!1,className:l=""}){return s`<div class="modal-backdrop" data-modal-backdrop>
    <section class="modal ${n?"modal--wide":""} ${l}" role="dialog" aria-modal="true" aria-label="${e||"对话框"}">
      <header class="modal__head">
        <h2>${e}</h2>
        <button class="icon-btn modal__close" type="button" data-modal-close aria-label="关闭">${i("x",{size:18})}</button>
      </header>
      <div class="modal__body">${a}</div>
      ${t?s`<footer class="modal__foot">${t}</footer>`:""}
    </section>
  </div>`}let _=null;export function openModal({title:e="",body:a,footer:t="",wide:n=!1,onMount:l,onClose:r,dismissible:d=!0}){_&&_.close(!0);const c=document.getElementById("modal-root");c.innerHTML=modalShell({title:e,body:a,footer:t,wide:n}).value;const o=c.firstElementChild,p=o.querySelector(".modal");let $=!1;const b=(u=!1)=>{if(!$){if($=!0,_=null,document.body.classList.remove("modal-open"),u){c.innerHTML="",r&&r();return}o.classList.add("is-closing"),setTimeout(()=>{c.innerHTML="",r&&r()},180)}};_={close:b},requestAnimationFrame(()=>o.classList.add("is-open")),document.body.classList.add("modal-open"),d?(o.addEventListener("click",u=>{u.target===o&&b()}),p.querySelectorAll("[data-modal-close]").forEach(u=>{u.addEventListener("click",()=>b())})):p.querySelectorAll("[data-modal-close]").forEach(u=>u.remove());const g=u=>{u.key==="Escape"&&(b(),document.removeEventListener("keydown",g))};return document.addEventListener("keydown",g),l?.(p,b),setTimeout(()=>{p.querySelector("input:not([type=hidden]), textarea, select, button")?.focus({preventScroll:!0})},120),{close:b,panel:p}}export function confirmDialog({title:e="确认操作",message:a="",confirmText:t="确认",cancelText:n="取消",danger:l=!1}={}){return new Promise(r=>{let d=!1;const c=o=>{d||(d=!0,r(o))};openModal({title:e,body:s`<p class="confirm-text">${a}</p>`,footer:s`<button class="btn btn--ghost" type="button" data-cancel>${n}</button>
        <button class="btn ${l?"btn--danger":"btn--primary"}" type="button" data-confirm>${t}</button>`,onMount(o,p){o.querySelector("[data-cancel]")?.addEventListener("click",()=>{c(!1),p()}),o.querySelector("[data-confirm]")?.addEventListener("click",()=>{c(!0),p()})},onClose:()=>c(!1)})})}export function openLightbox(e,a=0){const t=e.filter(Boolean);if(!t.length)return;let n=Math.max(0,Math.min(a,t.length-1));const l=document.getElementById("modal-root");l.innerHTML=`<div class="lightbox" role="dialog" aria-modal="true" aria-label="查看图片">
    <button class="lightbox__close" type="button" aria-label="关闭">${i("x",{size:22}).value}</button>
    ${t.length>1?`<button class="lightbox__prev" type="button" aria-label="上一张">${i("chevron-left",{size:26}).value}</button>`:""}
    <figure class="lightbox__figure"><img alt="敬畏图片" /><figcaption></figcaption></figure>
    ${t.length>1?`<button class="lightbox__next" type="button" aria-label="下一张">${i("chevron-right",{size:26}).value}</button>`:""}
  </div>`;const r=l.firstElementChild,d=r.querySelector("img"),c=r.querySelector("figcaption"),o=()=>{d.src=t[n],c.textContent=t.length>1?`${n+1} / ${t.length}`:""},p=()=>{r.remove(),document.body.classList.remove("modal-open"),document.removeEventListener("keydown",g)},$=()=>{n=(n+1)%t.length,o()},b=()=>{n=(n-1+t.length)%t.length,o()},g=u=>{u.key==="Escape"&&p(),u.key==="ArrowRight"&&$(),u.key==="ArrowLeft"&&b()};r.querySelector(".lightbox__close").addEventListener("click",p),r.querySelector(".lightbox__next")?.addEventListener("click",$),r.querySelector(".lightbox__prev")?.addEventListener("click",b),r.addEventListener("click",u=>{u.target===r&&p()}),document.addEventListener("keydown",g),document.body.classList.add("modal-open"),o(),requestAnimationFrame(()=>r.classList.add("is-open"))}export function shimmerLine(e="100%"){return s`<span class="shimmer-line" style="width:${e}"></span>`}export function chip(e,{active:a=!1,href:t="",count:n="",iconName:l=""}={}){const r=s`${l?i(l,{size:14}):""}<span>${e}</span>${n?s`<em>${n}</em>`:""}`;return t?s`<a class="chip ${a?"is-active":""}" href="${t}">${r}</a>`:s`<button class="chip ${a?"is-active":""}" type="button">${r}</button>`}export{j as raw,x as roleName};
