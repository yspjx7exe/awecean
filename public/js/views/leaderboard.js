import{api as c}from"../api.js";import{session as d}from"../state.js";import{html as r}from"../utils.js";import{avatar as p,emptyState as o,layout as v,levelPill as m,objectRow as b,pageHead as g,rankRow as $}from"../ui.js";const i=[{key:"diligence",label:"最勤奋"},{key:"objects",label:"形象榜"},{key:"forget",label:"忘敬畏"}];function f(t){const e=[5,4,3,2,1].filter(a=>t.byLevel[a]?.length);return e.length?r`<div>
    ${e.map(a=>{const l=t.byLevel[a];return r`<section class="level-section">
        <div class="level-section__head">
          <h2>L${a}组</h2>
          <span>${l.length} 人</span>
        </div>
        <div class="rank-list">
          ${l.map((n,s)=>$(n,s+1))}
        </div>
      </section>`})}
  </div>`:o({title:"榜单还在等第一个人"})}function u(t){return t.topObjects?.length?r`<div class="rank-list object-rank-list">
    <ul>${t.topObjects.map((e,a)=>b(e,a+1))}</ul>
  </div>`:o({title:"还没有对象被敬畏"})}function k(t){return t.forgotten?.length?r`<div>
    <p class="board-note">按最长连续未敬畏天数排序。</p>
    <div class="rank-list">
      ${t.forgotten.map((e,a)=>r`<div class="forget-row">
          <span class="forget-row__rank">${String(a+1).padStart(2,"0")}</span>
          <a class="forget-row__person" href="/u/${encodeURIComponent(e.username)}">
            ${p(e,38)}
            <span class="rank-row__name">
              <strong>${e.username}</strong>
              <small>${m(e.level)} ${e.currentStreak?`连续 ${e.currentStreak} 天`:`${e.forgetDays} 天未敬畏`}</small>
            </span>
          </a>
          <span class="forget-row__badge">
            <strong>${e.longestForgetDays}</strong>
            <small>最长忘日</small>
          </span>
        </div>`)}
    </div>
  </div>`:o({title:"没有人忘记敬畏"})}export async function leaderboardView({query:t}){const e=i.some(s=>s.key===t.tab)?t.tab:"diligence",a=await c.get("/api/leaderboards"),l=d.me,n=r`<div class="leaderboard">
    ${g({title:"排行榜",description:"同级排名"})}

    <nav class="leader-tabs" aria-label="榜单类型">
      ${i.map(s=>r`<a class="leader-tab ${e===s.key?"is-active":""}" href="/leaderboard?tab=${s.key}">${s.label}</a>`)}
    </nav>

    ${e==="diligence"?f(a):e==="objects"?u(a):k(a)}

  </div>`;return{title:"排行榜 · Awecean",active:"leaderboard",html:v(n,{me:l,active:"leaderboard"})}}
