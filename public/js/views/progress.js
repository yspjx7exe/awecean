import{session as i}from"../state.js";import{html as s}from"../utils.js";import{icon as c}from"../icons.js";import{layout as n,pageHead as l}from"../ui.js";const g=[["下士","1 个月","7 元","一个月不长，够你摸清阵地的底细。先干着，组织看你表现。"],["上尉","3 个月","16 元","一个季度，刚好够养成习惯。能走到这一步，说明你对这儿是认真的。"],["少校","6 个月","28 元","半年时间，足够咱们一起扛过点风雨。这档的人，都是经得起考验的骨干。"],["上校","1 年","53 元","整整一年。这是把后背交给组织的交情，有你坐镇，我踏实。"]];export async function progressView(){const r=i.me,e=s`<div class="progress-page">
    ${l({title:"想进步了",description:"按实际支付金额折算时长；到账后从当前剩余的终点继续叠加。"})}
    <section class="progress-hero">
      <div class="progress-hero__copy">
        <p class="eyebrow">AWECEAN / PROGRESS</p>
        <p>7 元 = 30 天，16 元 = 90 天，28 元 = 180 天，53 元 = 365 天。多充会自动升档，零头按比例折算。</p>
        <p><a class="text-link" href="https://afdian.com/a/qwq000111" target="_blank" rel="noopener">通过爱发电支持 Awecean →</a></p>
      </div>
      <img class="progress-hero__figure" src="/assets/progress-salute.webp" alt="" />
    </section>
    <div class="progress-grid">
      ${g.map(([a,o,p,t])=>s`<article class="progress-card">
          <div class="progress-card__top"><span>${a}</span><strong>${o}</strong></div>
          <div class="progress-card__price">${p}</div>
          <p>${t}</p>
          <a class="btn btn--primary btn--wide" href="https://afdian.com/a/qwq000111" target="_blank" rel="noopener">前往爱发电</a>
        </article>`)}
    </div>
    <p class="progress-note">${c("clock",{size:14})} 7 元=30 天，16 元=90 天，28 元=180 天，53 元=365 天。多充会先兑换最高档位，零头再按比例折算；订阅时请在爱发电备注填写 Awecean 用户名。</p>
  </div>`;return{title:"进步 · Awecean",active:"progress",html:n(e,{me:r,active:"progress"})}}
