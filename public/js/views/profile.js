import{api as k}from"../api.js";import{session as C}from"../state.js";import{fmtDate as x,html as s,joinDuration as u,prettyNumber as m}from"../utils.js";import{icon as a}from"../icons.js";import{avatar as A,emptyState as $,fxTags as S,identityLine as L,layout as N,levelPill as D,objectCard as B,respectCalendar as E,roleBadge as R,roleName as g,statBlock as v,userCard as T}from"../ui.js";function I(o){return o.length?s`<div class="record-list">
    ${o.map(i=>{const n=i.date?i.date.slice(5).replace("-","."):"—";return s`<div class="record-item">
        <span class="record-item__date"><strong>${n}</strong>${i.date?.slice(0,4)||""}</span>
        <a class="record-item__body" href="${i.object?`/o/${i.object.id}`:"#"}">
          <span class="record-item__thumb">
            ${i.object?.mainImage?s`<img src="${i.object.mainImage}" alt="" loading="lazy" />`:""}
          </span>
          <span class="record-item__text">
            <strong>${i.object?.name||"已下架的对象"}</strong>
            <small>${i.object?.owner?.username?`由 ${i.object.owner.username} 创建`:"敬畏记录"}</small>
          </span>
          <span class="record-item__action">${i.createdAt?new Date(i.createdAt).toLocaleTimeString("zh-CN",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit"}):""} ${a("chevron-right",{size:13})}</span>
        </a>
      </div>`})}
  </div>`:$({title:"还没有敬畏记录",description:"今天的第一次敬畏，会从这里开始。",iconName:"heart"})}function _(o,i,n,e){return o.length?s`<div class="people-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
    ${o.map(f=>T(f,{viewerId:i}))}
  </div>`:$({title:n,description:e,iconName:"users"})}export async function profileView({params:o,query:i}){const n=await k.get(`/api/users/${encodeURIComponent(o.username)}`),e=n.user,f=C.me,c=f.user,r=e.id===c.id,b=e.recordsVisible,t=["records","objects","following","followers"].includes(i.tab)?i.tab:"records",[w,y,q]=e.createdAt?new Date(e.createdAt).toLocaleDateString("en-CA",{timeZone:"Asia/Shanghai"}).split("-"):["","",""],z=s`<div class="profile-page">
    ${e.banned?s`<div class="removed-banner">${a("ban",{size:16})}<span>该账号当前处于封禁状态，部分互动已被限制。</span></div>`:""}
    <section class="profile-hero ${e.profileCover?"has-cover":""}">
      ${e.profileCover?s`<div class="profile-cover">${e.profileCover.type==="video"?s`<video src="${e.profileCover.url}" ${e.profileCover.poster?`poster="${e.profileCover.poster}"`:""} muted loop autoplay playsinline></video>`:s`<img src="${e.profileCover.url}" alt="" />`}</div>`:""}
      <div class="profile-hero__top">
        <span class="profile-avatar">${A(e,96)}</span>
        <div class="profile-hero__main">
          <div class="profile-hero__name-row">
            <h1>${e.username}</h1>
            ${e.role!=="user"?R(e):""}
            ${e.membership?.active?s`<span class="member-badge"><span class="level-pill__dot"></span>${e.membership.label}</span>`:""}
            ${S(e)}
            ${D(e.level,{showName:!0})}
          </div>
          <p class="profile-hero__signature">${e.signature||"这个人还没有写下签名。"}</p>
          <div class="profile-hero__meta">
            <span>${a("calendar",{size:12})} ${w} 年 ${Number(y)} 月加入 · 已加入 ${u(e.createdAt)}</span>
            ${e.invitedBy?s`<span>${a("user-check",{size:12})} 邀请人 ${e.invitedBy}</span>`:""}
            ${e.membership?.active?s`<span>${a("clock",{size:12})} ${e.membership.permanent?"终身":e.membership.expired?"已到期":`剩余 ${e.membership.daysLeft} 天`}</span>`:""}
          </div>
        </div>
        <div class="profile-hero__actions">
          ${r?s`<a class="btn btn--ghost" href="/settings">${a("settings",{size:14})} 编辑资料</a>
                ${r&&(e.membership?.active||c.role!=="user")?s`<a class="btn btn--ghost" href="/galaxy">${a("sparkles",{size:14})} 签名处</a>`:""}
                <a class="btn btn--ghost" href="/progress">${a("crown",{size:14})} 进步</a>
                <a class="btn btn--ghost" href="/help">${a("book",{size:14})} 帮助</a>`:c.role==="guest"?s`<span class="guest-badge">游客 · 只读</span><a class="btn btn--ghost btn--tiny" href="/galaxy">${a("sparkles",{size:13})} 根号12星系</a>`:s`<button class="follow-btn ${e.isFollowing?"is-following":""}" type="button" data-follow="${e.id}">
                  ${a(e.isFollowing?"user-check":"user-plus",{size:15})}<span>${e.isFollowing?"已关注":"关注"}</span>
                </button>
                <a class="btn btn--ghost btn--tiny" href="/galaxy">${a("sparkles",{size:13})} 根号12星系</a>`}
        </div>
      </div>
      <div class="profile-stats">
        ${v(m(e.totalRespects),"累计敬畏")}
        ${v(e.currentStreak,"连续天数")}
        ${v(e.longestStreak,"最长连续")}
        ${v(m(e.followerCount),"粉丝")}
        ${v(m(e.followingCount),"关注")}
      </div>
    </section>

    <div class="profile-body">
      <div>
        <nav class="profile-tabs" aria-label="个人主页内容">
          <button class="profile-tab ${t==="records"?"is-active":""}" type="button" data-profile-tab="records">敬畏记录 <em>${e.recordsVisible?e.recentRecords.length:"·"}</em></button>
          <button class="profile-tab ${t==="objects"?"is-active":""}" type="button" data-profile-tab="objects">创建的对象 <em>${n.user.createdObjects.length}</em></button>
          <button class="profile-tab ${t==="following"?"is-active":""}" type="button" data-profile-tab="following">关注 <em>${e.followingCount}</em></button>
          <button class="profile-tab ${t==="followers"?"is-active":""}" type="button" data-profile-tab="followers">粉丝 <em>${e.followerCount}</em></button>
        </nav>

        <div data-profile-panel="records" ${t!=="records"?"hidden":""}>
          ${b?I(e.recentRecords):s`<div class="private-records">
                ${a("lock",{size:22})}
                <div>${r?"你把敬畏记录设为了私密。":"这个人的敬畏记录是私密的。"}</div>
                ${r?s`<a class="text-link" href="/settings#privacy" style="margin-top:8px">去设置中公开记录 ${a("arrow-right",{size:13})}</a>`:""}
              </div>`}
        </div>

        <div data-profile-panel="objects" ${t!=="objects"?"hidden":""}>
          ${e.createdObjects.length?s`<div class="object-grid object-grid--two">${e.createdObjects.map(p=>B(p))}</div>`:$({title:"还没有创建过敬畏对象",description:r?"去为你在意的人或象征留一个位置。":"这个人还没有把谁放到这里。",iconName:"plus"})}
        </div>

        <div data-profile-panel="following" ${t!=="following"?"hidden":""}>
          ${_(e.followingList,c.id,"还没有关注任何人",r?"去寻人页找到你想记住的名字。":"这个人的关注列表还是空的。")}
        </div>

        <div data-profile-panel="followers" ${t!=="followers"?"hidden":""}>
          ${_(e.followersList,c.id,"还没有粉丝","被看见需要一点时间。")}
        </div>
      </div>

      <aside class="profile-side">
        <div class="side-panel">
          <h3>军衔</h3>
          ${L(e)}
          <div style="margin-top:12px">
            ${g(e.role)!=="成员"?s`<div class="info-line"><span class="info-line__label">${a("shield",{size:14})} 角色</span><span class="info-line__value">${g(e.role)}</span></div>`:""}
            <div class="info-line"><span class="info-line__label">${a("flame",{size:14})} 连续敬畏</span><span class="info-line__value">${e.currentStreak} 天</span></div>
            <div class="info-line"><span class="info-line__label">${a("clock",{size:14})} 连续未敬畏</span><span class="info-line__value">${e.forgetDays} 天</span></div>
            <div class="info-line"><span class="info-line__label">${a("heart",{size:14})} 累计敬畏</span><span class="info-line__value">${e.totalRespects} 次</span></div>
            <div class="info-line"><span class="info-line__label">${a("user-check",{size:14})} 邀请人</span><span class="info-line__value">${e.invitedBy||"—"}</span></div>
            ${e.membership?.active?s`<div class="info-line"><span class="info-line__label">${a("clock",{size:14})} 军衔时长</span><span class="info-line__value">${e.membership.permanent?"终身":e.membership.expired?"已到期":`${e.membership.daysLeft} 天`}</span></div>`:""}
            <div class="info-line"><span class="info-line__label">${a("calendar",{size:14})} 加入</span><span class="info-line__value">${x(e.createdAt,{year:"numeric",month:"2-digit",day:"2-digit"})} · ${u(e.createdAt)}</span></div>
          </div>
        </div>

        ${b?s`<div class="side-panel">
              <h3>敬畏日历</h3>
              ${E(e.calendar,{weeks:8})}
              <div class="calendar-legend" style="margin-top:10px">
                <span><i class="is-on"></i> 已敬畏</span>
                <span>近 56 天</span>
              </div>
            </div>`:s`<div class="side-panel">
              <h3>敬畏日历</h3>
              <p class="field-help">该用户选择不公开自己的记录。</p>
            </div>`}

      </aside>
    </div>

  </div>`;return{title:`${e.username} · Awecean`,active:"profile",html:N(z,{me:f,active:"profile"}),mount(p){const h=p.querySelectorAll("[data-profile-tab]"),j=p.querySelectorAll("[data-profile-panel]");h.forEach(l=>{l.addEventListener("click",()=>{h.forEach(d=>d.classList.toggle("is-active",d===l)),j.forEach(d=>{d.hidden=d.dataset.profilePanel!==l.dataset.profileTab}),window.history.replaceState({},"",`${window.location.pathname}?tab=${l.dataset.profileTab}`)})}),p.querySelector("[data-share-profile]")?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(window.location.href),import("../ui.js").then(({toast:l})=>l("主页链接已复制","success"))}catch{import("../ui.js").then(({toast:l})=>l("复制失败，请手动复制地址栏","error"))}})}}}
