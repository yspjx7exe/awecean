import{api as v,errorMessage as g}from"../api.js";import{session as w}from"../state.js";import{debounce as k,html as l}from"../utils.js";import{icon as $}from"../icons.js";import{emptyState as C,layout as I,pageHead as R,toast as S,userCard as U}from"../ui.js";const y=[{key:"respects",label:"虔诚"},{key:"level",label:"等级"},{key:"followers",label:"被关注"},{key:"newest",label:"新来"},{key:"forget",label:"忘记"}];function h(s,t){return s.length?l`<div class="people-grid">${s.map(o=>U(o,{viewerId:t}))}</div>`:C({title:"没有找到这个人",description:"试试完整的用户名，或者换一种排序。",iconName:"users"})}export async function peopleView({query:s}){const t=s.q||"",o=y.some(e=>e.key===s.sort)?s.sort:"respects",p=await v.get(`/api/users?q=${encodeURIComponent(t)}&sort=${encodeURIComponent(o)}`),c=w.me,i=c?.user?.id,f=l`<div class="people">
    ${R({title:"寻人",description:"按用户名找到人。"})}

    <div class="toolbar">
      <form class="search-box" data-people-search>
        ${$("search",{size:17})}
        <input class="input" type="search" name="q" value="${t}" placeholder="输入用户名 / 用户 ID…" autocomplete="off" aria-label="搜索用户" />
      </form>
      <div class="toolbar__right">
        <span class="toolbar__count" data-people-count>${p.total} 位成员</span>
        <div class="chips">
          ${y.map(e=>l`<a class="chip ${o===e.key?"is-active":""}" href="/people?sort=${e.key}${t?`&q=${encodeURIComponent(t)}`:""}">${e.label}</a>`)}
        </div>
      </div>
    </div>

    ${t?l`<p class="results-note">${$("search",{size:12})} 正在寻找 <strong>「${t}」</strong></p>`:""}
    <div data-people-results>${h(p.users,i)}</div>

  </div>`;return{title:"寻人 · Awecean",active:"people",html:I(f,{me:c,active:"people"}),mount(e){const d=e.querySelector("[data-people-search]"),u=d.querySelector("input"),b=e.querySelector("[data-people-results]"),q=e.querySelector("[data-people-count]");let m=o;const n=k(async()=>{const a=u.value.trim();window.history.replaceState({},"",`/people?sort=${m}${a?`&q=${encodeURIComponent(a)}`:""}`);try{const r=await v.get(`/api/users?q=${encodeURIComponent(a)}&sort=${encodeURIComponent(m)}`);b.innerHTML=h(r.users,i).value,q.textContent=`${r.total} 位成员`}catch(r){S(g(r),"error")}},320);u.addEventListener("input",n),d.addEventListener("submit",a=>{a.preventDefault(),n.cancel(),n()})}}}
