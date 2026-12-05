import{api as u,errorMessage as g}from"../api.js";import{session as k}from"../state.js";import{debounce as w,html as s}from"../utils.js";import{icon as l}from"../icons.js";import{emptyState as C,layout as I,objectCard as R,pageHead as S,toast as U}from"../ui.js";const $=[{key:"hot",label:"最热"},{key:"newest",label:"最新"},{key:"week",label:"本周"},{key:"name",label:"名称"}];function v(o){return o.length?s`<div class="object-grid">${o.map(t=>R(t))}</div>`:C({title:"这里还没有回音",description:"换一个关键词，或者成为第一个留下敬畏的人。",action:s`<a class="btn btn--primary" href="/create">创建 ${l("plus",{size:15})}</a>`,iconName:"compass"})}export async function exploreView({query:o}){const t=o.q||"",n=$.some(e=>e.key===o.sort)?o.sort:"hot",i=await u.get(`/api/objects?q=${encodeURIComponent(t)}&sort=${encodeURIComponent(n)}`),b=k.me,y=$.map(e=>s`<a class="chip ${n===e.key?"is-active":""}" href="/explore?sort=${e.key}${t?`&q=${encodeURIComponent(t)}`:""}">${e.label}</a>`),h=s`<div class="explore">
    ${S({title:"发现",description:"想敬畏的人、事、物。"})}

    <div class="toolbar toolbar--discover">
      <form class="search-box" data-search-form>
        ${l("search",{size:17})}
        <input class="input" type="search" name="q" value="${t}" placeholder="搜索你想敬畏的…" autocomplete="off" aria-label="搜索敬畏对象" />
      </form>
      <div class="toolbar__right">
        <span class="toolbar__count" data-result-count>${i.total} 个</span>
        <div class="chips">${y}</div>
      </div>
    </div>

    ${t?s`<p class="results-note">${l("search",{size:12})} 关于 <strong>「${t}」</strong> 的搜索结果</p>`:""}
    <div data-explore-results>${v(i.objects)}</div>

  </div>`;return{title:"发现 · Awecean",active:"explore",html:I(h,{me:b,active:"explore"}),mount(e){const p=e.querySelector("[data-search-form]"),d=p.querySelector("input"),f=e.querySelector("[data-explore-results]"),q=e.querySelector("[data-result-count]");let m=n;const c=w(async()=>{const a=d.value.trim(),x=`/explore?sort=${m}${a?`&q=${encodeURIComponent(a)}`:""}`;window.history.replaceState({},"",x);try{const r=await u.get(`/api/objects?q=${encodeURIComponent(a)}&sort=${encodeURIComponent(m)}`);f.innerHTML=v(r.objects).value,q.textContent=`${r.total} 个对象`}catch(r){U(g(r),"error")}},320);d.addEventListener("input",c),p.addEventListener("submit",a=>{a.preventDefault(),c.cancel(),c()})}}}
