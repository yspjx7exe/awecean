import{api as u,errorMessage as v}from"../api.js";import{session as R}from"../state.js";import{copyText as U,fmtDate as z,fmtDateTime as L,html as s,prettyNumber as x,roleName as j,timeAgo as B}from"../utils.js";import{icon as A}from"../icons.js";import{avatar as H,confirmDialog as k,emptyState as T,layout as F,levelPill as Q,openModal as P,pageHead as V,toast as o}from"../ui.js";import{uploadImage as C}from"../media.js";const D=[{key:"overview",label:"概览"},{key:"members",label:"成员"},{key:"reports",label:"举报信箱"},{key:"appearance",label:"外观"},{key:"invites",label:"邀请码"}];function G(r){const t=r.reports.slice(0,3);return s`<div>
    <div class="admin-stats">
      <div class="admin-stat"><strong>${x(r.stats.users)}</strong><span>注册成员</span></div>
      <div class="admin-stat"><strong>${x(r.stats.objects)}</strong><span>在线对象</span></div>
      <div class="admin-stat"><strong>${x(r.stats.respects)}</strong><span>累计敬畏</span></div>
      <div class="admin-stat"><strong>${x(r.stats.reports)}</strong><span>待处理举报</span></div>
    </div>

    <div class="admin-overview-grid">
      <div>
        <div class="section-head"><div><h2>最近举报</h2><p>鹈鹕与帝企鹅管理员会收到这些信息</p></div><a class="text-link" href="/admin?tab=reports">查看全部 ${A("arrow-right",{size:13})}</a></div>
        ${t.length?t.map(l=>s`<div class="report-card">
              <div class="report-card__head">
                <div class="report-card__object">
                  <span class="report-card__thumb">${l.object?.mainImage?s`<img src="${l.object.mainImage}" alt="" />`:""}</span>
                  <div><strong>${l.object?.name||"已删除对象"}</strong><small>${l.reporter} 举报 · ${B(l.createdAt)}</small></div>
                </div>
                <span class="tag tag--seal">待处理</span>
              </div>
              <div class="report-card__reason">${l.reason}</div>
            </div>`):s`<div class="empty-mini">信箱是空的。这里暂时没有需要处理的内容。</div>`}
      </div>
      <div class="rail-card">
        <div class="rail-card__head"><h3>权限</h3></div>
        <div class="info-line"><span class="info-line__label">帝企鹅</span><span class="info-line__value">全站所有权限</span></div>
        <div class="info-line"><span class="info-line__label">鹈鹕</span><span class="info-line__value">发码 · 下架</span></div>
        <div class="info-line"><span class="info-line__label">麻雀</span><span class="info-line__value">发码 · 举报</span></div>
        <div class="info-line"><span class="info-line__label">L4+</span><span class="info-line__value">发码（4 根号数）</span></div>
        <p class="field-help" style="margin-top:13px">封禁可由站长按天数或截止时间执行。封禁期间账号无法登录，现有会话会立即失效。</p>
      </div>
    </div>
  </div>`}function J(r,t){const l=r.permissions.canManageRoles,d=r.permissions.canBan;return s`<div class="admin-table-wrap">
    <table class="admin-table">
      <thead><tr><th>成员</th><th>角色 / 等级</th><th>敬畏</th><th>根号数</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>
        ${r.users.map(n=>{const $=!!(n.bannedUntil&&new Date(n.bannedUntil)>new Date),w=n.id===t.user.id;return s`<tr>
            <td><div class="admin-table__person">${H(n,30)}<div><strong>${n.username}${w?s`<span class="text-muted" style="font-size:9px"> · 你</span>`:""}</strong></div></div></td>
            <td>
              ${l&&n.role!=="owner"?s`<select class="input" data-role-select="${n.id}" data-previous="${n.role}" style="min-height:30px;padding:4px 8px;font-size:10px;width:auto">
                    <option value="user" ${n.role==="user"?"selected":""}>成员</option>
                    <option value="sparrow" ${n.role==="sparrow"?"selected":""}>麻雀管理员</option>
                    <option value="pelican" ${n.role==="pelican"?"selected":""}>鹈鹕管理员</option>
                  </select>`:s`<span class="tag">${j(n.role)}</span>`}
              <span style="margin-left:5px">${Q(n.level)}</span>
              ${n.membership?.active?s`<span class="member-badge" style="margin-left:4px">${n.membership.label}</span>`:""}
            </td>
            <td>${n.totalRespects}</td>
            <td>${n.rootPoints}</td>
            <td>${$?s`<span class="status-dot is-banned">封禁至 ${z(n.bannedUntil,{month:"2-digit",day:"2-digit"})}</span>`:s`<span class="status-dot">正常</span>`}</td>
            <td><div class="admin-table__actions">
              ${d&&!w&&n.role!=="owner"?$?s`<button class="btn btn--ghost btn--tiny" data-unban="${n.id}">解除封禁</button>`:s`<button class="btn btn--ghost btn--tiny" data-ban="${n.id}">封禁</button>`:""}
              ${r.permissions.isOwner&&!w?s`<button class="btn btn--ghost btn--tiny" type="button" data-manage-member="${n.id}">军衔 / 挂件</button>`:""}
              <a class="btn btn--ghost btn--tiny" href="/u/${encodeURIComponent(n.username)}">主页</a>
            </div></td>
          </tr>`})}
      </tbody>
    </table>
  </div>`}function K(r){const t=r?.cover||{quotes:[],variant:"v1"},l=r?.mascots||[];return s`<div class="admin-appearance">
    <section class="settings-card">
      <div class="settings-card__head"><div><h2>封面名言</h2></div></div>
      <div class="settings-card__body">
        <div class="admin-quote-list">
          ${t.quotes.map(d=>s`<div class="admin-quote">
              <span>${d.text}<small>${d.source||""}</small></span>
              <button class="btn btn--ghost btn--tiny" type="button" data-delete-quote="${d.id}">删除</button>
            </div>`)}
        </div>
        <form class="form-stack" data-quote-form>
          <div class="field"><label>名言</label><textarea name="text" maxlength="160" placeholder="写入一句会在封面轮播的话" required></textarea></div>
          <div class="field"><label>出处</label><input name="source" maxlength="80" placeholder="作者 / 书名 / Awecean" /></div>
          <button class="btn btn--primary btn--tiny" type="submit">添加名言</button>
        </form>
      </div>
    </section>

    <section class="settings-card">
      <div class="settings-card__head">
        <div><h2>登录插画</h2></div>
        <label class="btn btn--ghost btn--tiny">上传<input type="file" accept="image/png,image/gif,image/webp" hidden data-mascot-file /></label>
      </div>
      <div class="settings-card__body">
        <div class="auth-shot" data-auth-shot>
          <div class="auth-shot__art">
            <div class="auth-shot__copy"><span>Awecean</span><strong>敬畏<br />档案</strong></div>
            <img data-auth-shot-img src="${l[0]?.url||"/assets/auth-1.png"}" alt="" style="--mx:${l[0]?.x||54}%;--my:${l[0]?.y||72}%;--mscale:${l[0]?.scale||1}" />
          </div>
          <div class="auth-shot__form"><span>登录</span><i></i><i></i><b>登录</b></div>
        </div>
        <div class="mascot-admin-grid">
          ${l.map(d=>s`<div class="mascot-admin" data-mascot="${d.id}">
              <div class="mascot-admin__preview"><img src="${d.url}" alt="" /></div>
              <div class="mascot-admin__fields">
                <label>左右 <input type="range" min="10" max="90" value="${d.x}" data-mascot-x="${d.id}" /></label>
                <label>上下 <input type="range" min="20" max="90" value="${d.y}" data-mascot-y="${d.id}" /></label>
                <label>缩放 <input type="range" min="0.5" max="1.6" step="0.05" value="${d.scale}" data-mascot-scale="${d.id}" /></label>
              </div>
              <button class="btn btn--ghost btn--tiny" type="button" data-delete-mascot="${d.id}">删除</button>
            </div>`)}
        </div>
        ${l.length?"":s`<p class="field-help">还没有插画，登录页会使用内置四张。</p>`}
      </div>
    </section>
  </div>`}function W(r){return r.reports.length?s`<div>
    ${r.reports.map(t=>s`<div class="report-card">
        <div class="report-card__head">
          <div class="report-card__object">
            <span class="report-card__thumb">${t.object?.mainImage?s`<img src="${t.object.mainImage}" alt="" />`:""}</span>
            <div>
              <strong>${t.object?.name||"已删除对象"}</strong>
              <small>${t.reporter} 举报 · ${L(t.createdAt)}</small>
            </div>
          </div>
          <span class="tag tag--seal">待处理</span>
        </div>
        <div class="report-card__reason">${t.reason}</div>
        <div class="report-card__foot">
          <span class="report-card__meta">举报编号 ${t.id.slice(-6)} · 对象 ${t.object?"仍在线":"已不存在"}</span>
          <div class="report-card__actions">
            <a class="btn btn--ghost btn--tiny" href="${t.object?`/o/${t.object.id}`:"/explore"}">查看对象</a>
            ${r.permissions.canUnpublish||r.permissions.isOwner?s`<button class="btn btn--ghost btn--tiny" data-dismiss-report="${t.id}">忽略并删除</button>
                  <button class="btn btn--seal btn--tiny" data-remove-report="${t.id}">核实并下架</button>`:""}
          </div>
        </div>
      </div>`)}
  </div>`:T({title:"举报信箱是空的",description:"没有待处理的内容。继续保持这里的秩序。",iconName:"mail"})}function X(r){return r.invites.length?s`<div class="admin-table-wrap">
    <table class="admin-table">
      <thead><tr><th>邀请码</th><th>发放者</th><th>创建时间</th><th>状态</th><th>使用者</th><th></th></tr></thead>
      <tbody>
        ${r.invites.map(t=>s`<tr>
            <td><span class="invite-item__code">${t.code}</span></td>
            <td>${t.createdBy}</td>
            <td>${L(t.createdAt)}</td>
            <td><span class="invite-item__status is-${t.status}">${t.status==="active"?"有效":t.status==="used"?"已使用":"已失效"}</span></td>
            <td>${t.usedBy||"—"}</td>
            <td>${t.status==="active"?s`<button class="copy-btn" type="button" data-admin-copy="${t.code}">${A("copy",{size:13})}</button>`:""}</td>
          </tr>`)}
      </tbody>
    </table>
  </div>`:T({title:"还没有邀请码",description:"邀请码过期后会继续保留记录。",iconName:"key"})}export async function adminView({query:r}){const t=await u.get("/api/admin/overview"),l=R.me;let d=null;if(t.permissions.isOwner){const[i,_]=await Promise.all([u.get("/api/cover").catch(()=>({quotes:[],variant:"v1"})),u.get("/api/auth-mascots").catch(()=>({mascots:[]}))]);d={cover:i,mascots:_.mascots||[]}}const n=D.some(i=>i.key===r.tab)&&(r.tab!=="appearance"||t.permissions.isOwner)?r.tab:"overview",$=t.reports.length,w=s`<div class="admin-page">
    ${V({title:"管理台",description:"成员、内容与举报。",actions:s`<span class="tag">${j(l.user.role)}</span>
        <img class="admin__mascot" src="/assets/mascot-penguin.jpg" alt="" aria-hidden="true" />`})}

    <nav class="admin-tabs" aria-label="管理台栏目">
      ${D.filter(i=>i.key!=="invites"&&i.key!=="appearance"||t.permissions.isOwner).map(i=>s`<a class="admin-tab ${n===i.key?"is-active":""}" href="/admin?tab=${i.key}">
          ${i.label}${i.key==="reports"&&$?s`<em>${$}</em>`:""}
        </a>`)}
    </nav>

    ${n==="overview"?G(t):n==="members"?J(t,l):n==="reports"?W(t):n==="appearance"?K(d):X(t)}

  </div>`;return{title:"管理台 · Awecean",active:"admin",html:F(w,{me:l,active:"admin"}),mount(i){i.querySelector("[data-quote-form]")?.addEventListener("submit",async e=>{e.preventDefault();const a=e.currentTarget,c=Object.fromEntries(new FormData(a).entries());try{await u.post("/api/admin/quotes",c),o("名言已添加","success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(p){o(v(p),"error")}}),i.querySelectorAll("[data-delete-quote]").forEach(e=>{e.addEventListener("click",async()=>{try{await u.delete(`/api/admin/quotes/${e.dataset.deleteQuote}`),o("名言已删除","success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(a){o(v(a),"error")}})});const _=i.querySelector("[data-mascot-file]");_?.addEventListener("change",async()=>{const e=_.files?.[0];if(_.value="",!!e)try{const a=await C(e,{crop:!1,maxDimension:900});await u.post("/api/admin/mascots",{url:a.url,x:55,y:72,scale:1}),o("登录插画已添加","success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(a){o(v(a),"error")}});const N=i.querySelector("[data-auth-shot]"),E=i.querySelector("[data-auth-shot-img]"),S=e=>{if(!e||!E)return;const a=e.dataset.mascot;E.src=e.querySelector(".mascot-admin__preview img")?.src||"",E.style.setProperty("--mx",`${e.querySelector(`[data-mascot-x="${a}"]`).value}%`),E.style.setProperty("--my",`${e.querySelector(`[data-mascot-y="${a}"]`).value}%`),E.style.setProperty("--mscale",e.querySelector(`[data-mascot-scale="${a}"]`).value),N?.classList.add("is-previewing")};i.querySelectorAll("[data-mascot]").forEach(e=>{const a=e.dataset.mascot,c=async()=>{try{await u.patch(`/api/admin/mascots/${a}`,{x:Number(e.querySelector(`[data-mascot-x="${a}"]`).value),y:Number(e.querySelector(`[data-mascot-y="${a}"]`).value),scale:Number(e.querySelector(`[data-mascot-scale="${a}"]`).value)}),o("插画位置已保存","success")}catch(p){o(v(p),"error")}};e.addEventListener("click",p=>{p.target.closest("button, input")||S(e)}),e.querySelectorAll("input[type=range]").forEach(p=>{p.addEventListener("input",()=>S(e)),p.addEventListener("change",c)})}),S(i.querySelector("[data-mascot]")),i.querySelectorAll("[data-delete-mascot]").forEach(e=>{e.addEventListener("click",async()=>{try{await u.delete(`/api/admin/mascots/${e.dataset.deleteMascot}`),o("登录插画已删除","success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(a){o(v(a),"error")}})}),i.querySelectorAll("[data-role-select]").forEach(e=>{e.addEventListener("change",async()=>{const a=e.dataset.previous||e.value;try{await u.patch(`/api/admin/users/${e.dataset.roleSelect}`,{role:e.value}),o("角色已更新","success"),window.dispatchEvent(new CustomEvent("jw:refresh"))}catch(c){e.value=a,o(v(c),"error")}})}),i.querySelectorAll("[data-manage-member]").forEach(e=>{e.addEventListener("click",()=>{const a=t.users.find(c=>c.id===e.dataset.manageMember);a&&M(a)})});const M=e=>{let a=[...e.pendants||[]];const c=[["none","普通成员"],["small","列兵"],["medium","下士"],["large","上尉"],["sea","少校"],["wang","上校"],["permanent","元帅"]];P({title:`管理 ${e.username}`,body:s`<form class="form-stack" data-member-form>
            <div class="field">
              <label>军衔等级</label>
              <select name="membershipTier">
                ${c.map(([p,q])=>s`<option value="${p}" ${e.membership?.tier===p?"selected":""}>${q}</option>`)}
              </select>
              <p class="field-help">军衔标签会显示在个人主页；带时长的授予信可在站内信箱里发送，收件人认领后生效。</p>
            </div>
            <div class="field">
              <label>强制挂件 <span>最多 2 个，支持动图</span></label>
              <div class="member-admin" data-admin-pendants></div>
              <input type="file" accept="image/png,image/gif,image/webp" data-admin-pendant-file />
              <p class="field-help">管理员修改会覆盖用户当前挂件。</p>
            </div>
          </form>`,footer:s`<button class="btn btn--ghost" type="button" data-modal-close>取消</button>
            <button class="btn btn--primary" type="button" data-member-save>保存</button>`,onMount(p,q){const g=p.querySelector("[data-admin-pendants]"),f=p.querySelector("[data-admin-pendant-file]"),y=()=>{g.innerHTML=a.length?a.map((b,m)=>`<span class="mail-attachment-chip"><img src="${b.url}" alt="" style="width:18px;height:18px;object-fit:contain" /> ${m+1} <button type="button" data-admin-pendant-remove="${m}">×</button></span>`).join(""):'<span class="field-help">暂无挂件</span>'};y(),g.addEventListener("click",b=>{const m=b.target.closest("[data-admin-pendant-remove]");m&&(a.splice(Number(m.dataset.adminPendantRemove),1),y())}),f.addEventListener("change",async()=>{const b=f.files?.[0];if(f.value="",!(!b||a.length>=2))try{const m=await C(b,{crop:!1,maxDimension:540});a.push({url:m.url,scale:1}),y()}catch(m){o(v(m),"error")}}),p.querySelector("[data-member-save]").addEventListener("click",async b=>{const m=p.querySelector("[data-member-form]"),h=b.currentTarget;h.classList.add("is-loading"),h.disabled=!0;try{await u.patch(`/api/admin/users/${e.id}`,{membershipTier:m.querySelector("[name=membershipTier]").value,pendants:a}),o("军衔与挂件已更新","success"),q(),window.dispatchEvent(new CustomEvent("jw:refresh"))}catch(O){o(v(O),"error")}finally{h.classList.remove("is-loading"),h.disabled=!1}})}})},I=e=>{const a=t.users.find(c=>c.id===e);a&&P({title:`封禁 ${a.username}`,body:s`<form class="form-stack" data-ban-form>
            <p class="field-help">填写封禁天数，或指定一个截止时间（二选一）。封禁期间该账号无法登录，现有会话立即失效。</p>
            <div class="field-row">
              <div class="field"><label for="ban-days">封禁天数</label><input id="ban-days" name="days" type="number" min="1" max="3650" placeholder="例如 7" /></div>
              <div class="field"><label for="ban-until">截止时间</label><input id="ban-until" name="until" type="datetime-local" /></div>
            </div>
            <div class="field"><label for="ban-reason">原因 <span>可选</span></label><input id="ban-reason" name="reason" placeholder="简要说明封禁原因" maxlength="120" /></div>
            <div class="auth__error" data-ban-error></div>
          </form>`,footer:s`<button class="btn btn--ghost" type="button" data-modal-close>取消</button>
            <button class="btn btn--danger" type="button" data-ban-submit>执行封禁</button>`,onMount(c,p){c.querySelector("[data-ban-submit]").addEventListener("click",async q=>{const g=q.currentTarget,f=c.querySelector("[data-ban-form]"),y=c.querySelector("[data-ban-error]"),b=f.querySelector("[name=days]").value,m=f.querySelector("[name=until]").value;if(!b&&!m){y.textContent="请填写封禁天数或截止时间",y.classList.add("is-visible");return}g.classList.add("is-loading"),g.disabled=!0;try{const h={reason:f.querySelector("[name=reason]").value};m?h.until=new Date(m).toISOString():h.days=Number(b),await u.patch(`/api/admin/users/${e}`,h),p(),o(`已封禁 ${a.username}`,"success"),window.dispatchEvent(new CustomEvent("jw:refresh"))}catch(h){y.textContent=v(h),y.classList.add("is-visible")}finally{g.classList.remove("is-loading"),g.disabled=!1}})}})};i.querySelectorAll("[data-ban]").forEach(e=>{e.addEventListener("click",()=>I(e.dataset.ban))}),i.querySelectorAll("[data-unban]").forEach(e=>{e.addEventListener("click",async()=>{if(await k({title:"解除封禁？",message:"解除后，该成员可以重新登录并使用站内功能。",confirmText:"解除封禁"}))try{await u.patch(`/api/admin/users/${e.dataset.unban}`,{ban:!1}),o("已解除封禁","success"),window.dispatchEvent(new CustomEvent("jw:refresh"))}catch(a){o(v(a),"error")}})}),i.querySelectorAll("[data-remove-report]").forEach(e=>{e.addEventListener("click",async()=>{if(await k({title:"核实并下架？",message:"对象将立即下架，相关举报记录会被一并删除。",confirmText:"下架并处理",danger:!0}))try{await u.post(`/api/admin/reports/${e.dataset.removeReport}`,{action:"remove",reason:"举报核实后下架"}),o("内容已下架，举报记录已清除","success"),window.dispatchEvent(new CustomEvent("jw:refresh"))}catch(a){o(v(a),"error")}})}),i.querySelectorAll("[data-dismiss-report]").forEach(e=>{e.addEventListener("click",async()=>{if(await k({title:"忽略并删除这条举报？",message:"如果内容确实需要处理，请选择「核实并下架」。",confirmText:"忽略并删除"}))try{await u.post(`/api/admin/reports/${e.dataset.dismissReport}`,{action:"dismiss"}),o("举报已删除","success"),window.dispatchEvent(new CustomEvent("jw:refresh"))}catch(a){o(v(a),"error")}})}),i.addEventListener("click",async e=>{const a=e.target.closest("[data-admin-copy]");if(!a)return;const c=await U(a.dataset.adminCopy);o(c?"邀请码已复制":"复制失败",c?"success":"error")})}}}
