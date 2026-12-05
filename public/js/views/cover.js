import{session as q,applyMe as y}from"../state.js";import{api as m}from"../api.js";import{html as r}from"../utils.js";import{brand as $}from"../ui.js";import{icon as h}from"../icons.js";import{COVER_QUOTES as x}from"../quotes.js";export async function coverView(){const a=q.me,i=a?.user?.role==="guest",g=!!a?.cover?.hasRespectedToday,w=!!(a&&!i&&!g),f=a?"/explore":"/auth?mode=login";let t=x;try{const e=await m.get("/api/cover");Array.isArray(e.quotes)&&e.quotes.length&&(t=e.quotes)}catch{}const n=t[0];return{title:"Awecean",bare:!0,html:r`<div class="cover-page cover-page--wallpaper">
      <header class="cover-nav">
        ${$()}
        <div class="cover-nav__right">
          ${i?r`<span class="cover-nav__status">游客 · 只读</span>`:""}
          ${a?"":r`<a class="cover-nav__link" href="/auth?mode=register">注册</a><a class="cover-nav__link" href="/auth?mode=login">登录 ${h("arrow-right",{size:14})}</a>`}
        </div>
      </header>

      <main class="cover-wallpaper">
        <picture class="cover-wallpaper__media">
          <source media="(max-width: 760px)" srcset="/assets/covers/cover-new2-mobile.jpg" />
          <img src="/assets/covers/cover-new2-desktop.jpg" alt="" />
        </picture>
        <div class="cover-wallpaper__veil" aria-hidden="true"></div>

        <section class="cover-wallpaper__content">
          <p class="cover-wallpaper__label">敬畏档案</p>
          <h1>Awecean</h1>
          ${w?r`<p class="cover-wallpaper__reminder">你今天忘敬畏了</p>`:""}
          <div class="cover-actions">
            <a class="cover-cta" href="${f}">
              <span>${a?"进入站内":"进入 Awecean"}</span>
              ${h("arrow-right",{size:18})}
            </a>
            ${a?"":r`<button class="cover-guest" type="button" data-guest>游客模式</button>`}
          </div>
          <figure class="cover-wallpaper__quote" data-cover-quote>
            <blockquote data-cover-quote-text>${n.text}</blockquote>
            <figcaption data-cover-quote-source>${n.source}</figcaption>
          </figure>
        </section>
      </main>

      <footer class="cover-foot">
        <span>AWECEAN</span>
      </footer>
    </div>`,mount(e){const _=e.querySelector("[data-cover-quote]"),c=e.querySelector("[data-cover-quote-text]"),p=e.querySelector("[data-cover-quote-source]");let o=0;const u=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;let s=null;const v=l=>{!c||!p||(o=(l+t.length)%t.length,c.textContent=t[o].text,p.textContent=t[o].source,u||c.animate([{opacity:.35},{opacity:1}],{duration:240,easing:"ease-out"}))},d=()=>{u||(clearInterval(s),s=setInterval(()=>v(o+1),9e3))};return _?.addEventListener("click",()=>{v(o+1),d()}),e.querySelectorAll("[data-guest]").forEach(l=>{l.addEventListener("click",async()=>{try{y(await m.post("/api/auth/guest")),window.location.href="/people"}catch{window.location.href="/auth?mode=login"}})}),d(),()=>clearInterval(s)}}}
