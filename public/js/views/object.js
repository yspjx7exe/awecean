import{api as l,errorMessage as p}from"../api.js";import{session as I,applyMe as U}from"../state.js";import{fmtDate as M,html as t,objectTone as N,prettyNumber as b,timeAgo as R}from"../utils.js";import{icon as n}from"../icons.js";import{avatar as D,confirmDialog as w,emptyState as O,layout as j,openLightbox as k,openModal as B,statBlock as g,toast as o}from"../ui.js";export async function objectDetailView({params:_}){const r=I.me;let e;try{e=await l.get(`/api/objects/${encodeURIComponent(_.id)}`)}catch(a){if(a.status===404||a.status===410)return{title:"对象不存在 · Awecean",active:"explore",html:j(t`<div style="padding-top:40px">
            ${O({title:"这个人或象征已经不在海面上了",description:a.message,action:t`<a class="btn btn--primary" href="/explore">回到探索</a>`,iconName:"compass"})}
          </div>`,{me:r,active:"explore"})};throw a}const m=r.stats,$=m.remaining<=0,x=!r.permissions.isGuest&&!e.removedAt&&!e.respectedToday&&!$,d=[e.mainImage,...e.gallery||[]].filter(Boolean),[q,L]=N(e.name),y=r.permissions.isAdmin,S=r.permissions.isGuest?"游客只读":e.respectedToday?"今日已敬畏":$?"今日限额已满":"敬畏",A=t`<div class="object-detail-page">
    <a class="object-detail__back" href="/explore">${n("arrow-left",{size:14})} 回到探索</a>
    ${e.removedAt?t`<div class="removed-banner">${n("alert",{size:16})}<span>此内容已于 ${R(e.removedAt)}下架。${e.isOwner||y?"仅创建者与管理员仍可看到此页。":""}</span></div>`:""}

    <div class="object-detail">
      <div class="object-detail__visual">
        <div class="object-detail__image ${e.mainImage?"":"is-text"}" style="--tone-a:${q};--tone-b:${L}">
          ${e.mainImage?t`<img src="${e.mainImage}" alt="${e.name}" data-main-image />`:t`<span class="object-detail__glyph">${Array.from(e.name)[0]||"敬"}</span>`}
          <span class="object-detail__image-tag">${e.mainImage?"主图":"文字"}</span>
        </div>
        ${d.length>1?t`<div class="object-gallery" aria-label="次要图片">
              ${d.map((a,i)=>t`<button type="button" data-gallery-index="${i}" class="${i===0?"is-active":""}" aria-label="查看第 ${i+1} 张图片">
                  <img src="${a}" alt="" loading="lazy" />
                </button>`)}
            </div>`:""}
        ${e.gallery?.length?t`<p class="field-help" style="margin-top:7px">${n("image",{size:11})} 点击图片放大浏览 · 可左右滑动</p>`:""}
      </div>

      <div class="object-detail__info">
        <div class="object-detail__topline">
          <span class="tag">
            ${n(e.visibility==="public"?"lock-open":"lock",{size:11})}
            ${e.visibility==="public"?"公开":"私有"}
          </span>
          ${e.weekRespects?t`<span class="tag">本周 ${e.weekRespects} 次</span>`:""}
          ${e.removedAt?t`<span class="tag tag--seal">已下架</span>`:""}
        </div>
        <h1 class="object-detail__title">${e.name}</h1>
        ${e.aliases?.length?t`<p class="object-aliases">别名 · ${e.aliases.join(" / ")}</p>`:""}
        <div class="object-tags">
          <span class="kind-tag kind-tag--${e.kind||"real"}">${e.kind==="fun"?"fun":"real"}</span>
          ${(e.tags||[]).map(a=>t`<span class="object-tag">#${a}</span>`)}
          ${e.tagLocked?t`<span class="object-tag">${n("lock",{size:9})} 标签已锁定</span>`:""}
        </div>
        ${y&&e.canChangeKind?t`<div class="member-admin" style="margin-top:10px">
              <select data-admin-kind aria-label="设置对象标签">
                <option value="fun" ${e.kind==="fun"?"selected":""}>fun</option>
                <option value="real" ${e.kind==="real"?"selected":""}>real</option>
              </select>
              <button class="btn btn--ghost btn--tiny" type="button" data-admin-kind-save>${n("check",{size:12})} 保存标签</button>
              <small class="field-help">管理员修改后锁定，创建者不能再次修改。</small>
            </div>`:""}

        <div class="object-detail__quote">
          <blockquote>“${e.quote}”</blockquote>
          <cite>${e.quoteSource?`— ${e.quoteSource}`:"— 无出处"}</cite>
        </div>

        ${e.intro?t`<p class="object-detail__intro">${e.intro}</p>`:""}

        <div class="object-detail__stats">
          ${g(b(e.respects),"累计敬畏",{accent:!0,iconName:"heart"})}
          ${g(b(e.weekRespects),"本周",{iconName:"flame"})}
          ${g(M(e.createdAt,{year:"numeric",month:"2-digit",day:"2-digit"}),"创建于",{iconName:"calendar"})}
        </div>

        ${e.removedAt?t`<div class="notice" style="margin-top:22px">${n("info",{size:15})} 该内容已下架，不能再表达敬畏。</div>`:t`<div class="respect-panel">
              <button class="respect-btn ${e.respectedToday?"is-respected":""}" type="button" data-respect ${x?"":"disabled"}>
                ${n("heart",{size:18})}
                <span data-respect-label>${S}</span>
                <span class="respect-btn__count" data-respect-count>${b(e.respects)}</span>
              </button>
              <p class="respect-note" data-respect-note>
                ${e.respectedToday?"你已经在今天敬畏过 TA。明天再来。":$?`今天已敬畏 ${m.todayCount} 位，达到 L${m.level} 的每日限额。`:t`今日剩余 <strong>${m.remaining}</strong> 位 · 每次敬畏获得 1 个根号数`}
              </p>
            </div>`}

        ${e.ownerUser?t`<div class="object-owner">
              ${D(e.ownerUser,38)}
              <div class="object-owner__copy">
                <small>创建者</small>
                <strong>${e.ownerUser.username}</strong>
                <small>${e.ownerUser.signature||"这个人还没有留下签名"}</small>
              </div>
              <a class="follow-btn ${e.ownerUser.isFollowing?"is-following":""}" href="/u/${encodeURIComponent(e.ownerUser.username)}">
                ${n("arrow-up-right",{size:13})} 主页
              </a>
            </div>`:""}

        <div class="object-actions">
          <button class="btn btn--ghost btn--tiny" type="button" data-share>${n("link",{size:13})} 复制链接</button>
          ${e.canEdit?t`<a class="btn btn--ghost btn--tiny" href="/o/${e.id}/edit">${n("edit",{size:13})} 编辑</a>`:""}
          ${!e.isOwner&&!e.removedAt&&r.permissions.canReport?t`<button class="btn btn--ghost btn--tiny" type="button" data-report>${n("alert",{size:13})} 举报</button>`:""}
          <span class="object-actions__spacer"></span>
          ${r.permissions.canUnpublish&&!e.removedAt&&!e.isOwner?t`<button class="btn btn--ghost btn--tiny" type="button" data-remove>${n("ban",{size:13})} 下架</button>`:""}
          ${e.isOwner&&!e.removedAt?t`<button class="btn btn--ghost btn--tiny" type="button" data-delete>${n("trash",{size:13})} 删除</button>`:""}
        </div>
        <p class="object-last-editor">修改用户：${e.lastEditor||e.ownerUser?.username||"未知"}</p>
        <p class="field-help" style="margin-top:14px">
          ${e.visibility==="public"?"这个对象是公开的：任何成员都可以修改主图、次要图、简介与名言；只有创建者可以改为私有。":"这个对象是私有的：只有创建者可以修改。创建者可以随时将其改回公开。"}
        </p>
      </div>
    </div>

  </div>`;return{title:`${e.name} · Awecean`,active:"explore",html:j(A,{me:r,active:"explore"}),mount(a){const i=a.querySelector("[data-respect]"),h=a.querySelector("[data-respect-label]"),E=a.querySelector("[data-respect-count]"),z=a.querySelector("[data-respect-note]");i?.addEventListener("click",async()=>{if(!(i.disabled||i.classList.contains("is-loading"))){i.classList.add("is-loading");try{const s=await l.post(`/api/objects/${e.id}/respect`);U(s.me),e.respects=s.object.respects,e.respectedToday=!0,E.textContent=b(s.object.respects);const c=a.querySelector(".object-detail__stats .stat-block strong");c&&(c.textContent=b(s.object.respects)),h.textContent="今日已敬畏",i.classList.remove("is-loading"),i.classList.add("is-respected"),i.disabled=!0,z.innerHTML="你已经在今天敬畏过 TA。明天再来。",o(`+1 根号数 · 已向「${e.name}」表达敬畏`,"success"),i.animate([{transform:"scale(1)"},{transform:"scale(0.97)"},{transform:"scale(1)"}],{duration:320,easing:"cubic-bezier(.2,.8,.2,1)"})}catch(s){i.classList.remove("is-loading"),o(p(s),"error"),s.code==="DAILY_LIMIT"&&(i.disabled=!0,h.textContent="今日限额已满")}}}),a.querySelector("[data-admin-kind-save]")?.addEventListener("click",async()=>{const s=a.querySelector("[data-admin-kind]")?.value;try{const c=await l.post(`/api/objects/${e.id}/tag`,{kind:s});o(c.message,"success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(c){o(p(c),"error")}}),d.length&&(a.querySelectorAll("[data-gallery-index]").forEach(s=>{s.addEventListener("click",()=>{k(d,Number(s.dataset.galleryIndex))})}),a.querySelector("[data-main-image]")?.addEventListener("click",()=>k(d,0))),a.querySelector("[data-share]")?.addEventListener("click",async()=>{const s=window.location.href;try{await navigator.clipboard.writeText(s),o("链接已复制","success")}catch{o("复制失败，请手动复制地址栏","error")}}),a.querySelector("[data-report]")?.addEventListener("click",()=>{B({title:"向管理员举报",body:t`<form class="form-stack" data-report-form>
            <p class="field-help">举报会单独送达鹈鹕管理员与帝企鹅管理员。若内容被处理，举报记录会一并删除。</p>
            <div class="field">
              <label for="report-reason">举报说明 <span>至少 5 个字</span></label>
              <textarea id="report-reason" name="reason" placeholder="请说明你认为不适、敏感或需要核实的地方…" required></textarea>
            </div>
            <div class="auth__error" data-report-error></div>
          </form>`,footer:t`<button class="btn btn--ghost" type="button" data-modal-close>取消</button>
            <button class="btn btn--seal" type="button" data-report-submit>提交举报</button>`,onMount(s,c){s.querySelector("[data-report-submit]").addEventListener("click",async T=>{const u=T.currentTarget,f=s.querySelector("[data-report-form]").querySelector("textarea").value.trim(),v=s.querySelector("[data-report-error]");if(f.length<5){v.textContent="请填写至少 5 个字的举报说明",v.classList.add("is-visible");return}u.classList.add("is-loading"),u.disabled=!0;try{await l.post(`/api/objects/${e.id}/report`,{reason:f}),c(),o("举报已送达，感谢你帮助维护这里","success")}catch(C){v.textContent=p(C),v.classList.add("is-visible")}finally{u.classList.remove("is-loading"),u.disabled=!1}})}})}),a.querySelector("[data-remove]")?.addEventListener("click",async()=>{if(await w({title:"下架这个对象？",message:"下架后，普通用户将无法再看到或敬畏它，相关举报也会一并清除。",confirmText:"确认下架",danger:!0}))try{await l.post(`/api/objects/${e.id}/remove`,{reason:"管理员下架"}),o("内容已下架","success"),window.dispatchEvent(new CustomEvent("jw:refresh"))}catch(s){o(p(s),"error")}}),a.querySelector("[data-delete]")?.addEventListener("click",async()=>{if(await w({title:"删除这个敬畏对象？",message:"删除后不可恢复，相关的敬畏记录仍会保留在你的历史里。",confirmText:"确认删除",danger:!0}))try{await l.delete(`/api/objects/${e.id}`),o("已删除","success"),window.history.pushState({},"","/explore"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(s){o(p(s),"error")}})}}}
