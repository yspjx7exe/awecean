import{api as d,errorMessage as p}from"../api.js";import{session as R,applyMe as y}from"../state.js";import{copyText as T,fmtDate as N,html as r,prettyNumber as V,roleName as H,timeLeft as U}from"../utils.js";import{icon as o}from"../icons.js";import{avatar as F,layout as G,openModal as M,pageHead as J,toast as n}from"../ui.js";import{uploadImage as q,uploadVideo as K}from"../media.js";function Q(l){const s=l.status==="active"?"有效":l.status==="used"?"已使用":"已失效";return r`<div class="invite-item">
    <span class="invite-item__code">${l.code}</span>
    <span class="invite-item__meta">
      <small>${l.status==="active"?U(l.expiresAt):l.status==="used"?`被 ${l.usedBy} 使用`:"48 小时有效期已过"}</small>
    </span>
    <span class="invite-item__status is-${l.status}">${s}</span>
    ${l.status==="active"?r`<button class="copy-btn" type="button" data-copy="${l.code}" aria-label="复制邀请码">${o("copy",{size:14})}</button>`:""}
  </div>`}export async function settingsView(){const l=R.me,s=l.user,u=l.permissions,D=!!(s.membership?.active||u.isOwner),f=s.membership||{label:"普通成员",active:!1};let b={keywords:[],limit:D?200:10};try{b=await d.get("/api/me/blocked")}catch{}let z=[];u.canInvite&&(z=(await d.get("/api/invites")).invites);const j=u.canInvite?r`<section class="settings-card" id="invitations">
        <div class="settings-card__head">
          <div>
            <h2>邀请码</h2>
            <p>邀请新的人进入敬畏。每枚邀请码一次性使用，过期后仍会保留记录。</p>
          </div>
          <span class="tag tag--seal">${u.inviteCost===0?"免费":`${u.inviteCost} 根号数 / 枚`}</span>
        </div>
        <div class="settings-card__body">
          <div class="invite-create">
            <div class="invite-create__copy">
              <strong>为一个人打开门</strong>
              <small>你当前有 ${V(s.rootPoints)} 个根号数。邀请码过期后仍会显示在这里。</small>
            </div>
            <button class="btn btn--primary" type="button" data-create-invite>
              ${o("key",{size:15})} 生成邀请码
            </button>
          </div>
          <div class="invite-list" data-invite-list>
            ${z.length?z.map(Q):r`<p class="field-help">还没有发放过邀请码。</p>`}
          </div>
          <p class="field-help">${u.isOwner||u.isPelican?"管理员发放邀请码不消耗根号数。":u.isSparrow?"麻雀管理员每次发放消耗 2 个根号数。":"L4 及以上成员每次发放消耗 4 个根号数。"} 已使用或过期的邀请码不可再次使用。</p>
        </div>
      </section>`:r`<section class="settings-card" id="invitations">
        <div class="settings-card__head">
          <div><h2>邀请码</h2><p>邀请制是这里的门。</p></div>
        </div>
        <div class="settings-card__body">
          <div class="notice">${o("lock",{size:15})} L4 及以上成员与管理员才可发放邀请码。继续敬畏，等级会带你到那里。</div>
        </div>
      </section>`,h=Array.isArray(s.pendants)?s.pendants:[],I=r`<section class="settings-card" id="membership">
    <div class="settings-card__head">
      <div>
        <h2>军衔</h2>
        <p>军衔与主页装饰由帝企鹅授予，认领后生效。</p>
      </div>
      <span class="member-badge ${s.role==="owner"?"member-badge--owner":""}">
        ${o("crown",{size:12})} ${f.active?f.label:"普通成员"}
      </span>
    </div>
    <div class="settings-card__body">
      ${D?r`<div class="member-card">
            <div class="member-card__head">
              <div>
                <h3>${f.label}</h3>
                <p class="field-help">${f.expiresAt?`有效期至 ${N(f.expiresAt)}`:"长期有效"} · 每日 +5 根号数</p>
              </div>
              <a class="btn btn--ghost btn--tiny" href="/galaxy">${o("sparkles",{size:13})} 签名处</a>
            </div>
            <div class="customizer-grid">
              <div class="customizer-tile">
                <strong>主页封面</strong>
                <small>图片或可循环短视频，最长 10 秒，1080p 以内。</small>
                <div class="customizer-tile__preview">
                  ${s.profileCover?s.profileCover.type==="video"?r`<video src="${s.profileCover.url}" muted loop autoplay playsinline></video>`:r`<img src="${s.profileCover.url}" alt="主页封面" />`:r`<span>${o("image",{size:18})}</span>`}
                </div>
                <div class="form-actions">
                  <button class="btn btn--ghost btn--tiny" type="button" data-cover-image>${o("image",{size:12})} 图片</button>
                  <button class="btn btn--ghost btn--tiny" type="button" data-cover-video>${o("camera",{size:12})} 视频</button>
                  ${s.profileCover?r`<button class="btn btn--ghost btn--tiny" type="button" data-cover-remove>移除</button>`:""}
                </div>
                <input type="file" accept="image/jpeg,image/png,image/webp" hidden data-cover-image-input />
                <input type="file" accept="video/webm,video/mp4" hidden data-cover-video-input />
              </div>

              <div class="customizer-tile">
                <strong>头像框</strong>
                <small>普通图片或动图，会等比覆盖在头像周围。</small>
                <div class="customizer-tile__preview customizer-tile__preview--avatar">
                  ${s.avatarFrame?r`<img src="${s.avatarFrame}" alt="头像框" />`:r`<span>${o("seal",{size:18})}</span>`}
                </div>
                <div class="form-actions">
                  <button class="btn btn--ghost btn--tiny" type="button" data-frame-upload>${o("camera",{size:12})} 上传</button>
                  ${s.avatarFrame?r`<button class="btn btn--ghost btn--tiny" type="button" data-frame-remove>移除</button>`:""}
                </div>
                <input type="file" accept="image/png,image/gif,image/webp" hidden data-frame-input />
              </div>

              <div class="customizer-tile">
                <strong>挂件 <span class="field-help">最多 2 个</span></strong>
                <small>普通图片或动图，会挂在头像右下角。</small>
                <div class="customizer-tile__preview customizer-tile__preview--avatar">
                  ${h.length?h.map(i=>r`<img src="${i.url}" alt="挂件" style="transform:scale(${i.scale||1})" />`):r`<span>${o("heart",{size:18})}</span>`}
                </div>
                <div class="form-actions">
                  ${h.length<2?r`<button class="btn btn--ghost btn--tiny" type="button" data-pendant-upload>${o("plus",{size:12})} 添加</button>`:""}
                  ${h.length?r`<button class="btn btn--ghost btn--tiny" type="button" data-pendant-remove>移除最后一个</button>`:""}
                </div>
                <input type="file" accept="image/png,image/gif,image/webp" hidden data-pendant-input />
              </div>
            </div>
          </div>`:""}
    </div>
  </section>`,B=r`<div class="settings-page">
    ${J({title:"设置",description:"头像、签名、密码与隐私。"})}

    <div class="settings-layout">
      <nav class="settings-menu" aria-label="设置栏目">
        <a class="is-active" href="#profile">个人资料</a>
        <a href="#privacy">隐私与记录</a>
        <a href="#security">密码与安全</a>
        <a href="#membership">军衔</a>
        <a href="#invitations">邀请码</a>
        <a href="#account">账号信息</a>
      </nav>

      <div class="settings-content">
        <section class="settings-card" id="profile">
          <div class="settings-card__head">
            <div><h2>个人资料</h2><p>这些信息会出现在你的主页上。</p></div>
            <span class="level-pill level-pill--${s.level}"><span class="level-pill__dot"></span>L${s.level}</span>
          </div>
          <form class="settings-card__body" data-profile-form>
            <div class="avatar-editor">
              <span data-avatar-wrap>${F(s,82)}</span>
              <div class="avatar-editor__copy">
                <strong>头像</strong>
                <small>上传后会自动压缩到长边不超过 1080px，并保留较高清晰度。</small>
              </div>
              <button class="btn btn--ghost btn--tiny" type="button" data-avatar-button>${o("camera",{size:13})} 更换头像</button>
              <input type="file" accept="image/jpeg,image/png,image/webp" hidden data-avatar-input />
            </div>
            <div class="field">
              <label>用户名 <span>全站唯一 · 修改消耗 5 根号数</span></label>
              <div style="display:flex;gap:8px">
                <input value="${s.username}" readonly style="background:rgba(24,33,31,.035)" />
                <button class="btn btn--ghost btn--tiny" type="button" data-change-username style="flex:0 0 auto">修改</button>
              </div>
            </div>
            <div class="field">
              <label for="settings-signature">签名 <span>80 字以内</span></label>
              <textarea id="settings-signature" name="signature" maxlength="80" style="min-height:80px" placeholder="一句话，留给自己">${s.signature||""}</textarea>
            </div>
            <div class="form-actions">
              <button class="btn btn--primary" type="submit">${o("check",{size:15})} 保存资料</button>
            </div>
          </form>
        </section>

        ${I}

        <section class="settings-card" id="privacy">
          <div class="settings-card__head">
            <div><h2>隐私与记录</h2><p>决定谁可以看到你的敬畏记录与日历。</p></div>
          </div>
          <div class="settings-card__body">
            <label class="toggle">
              <input type="checkbox" data-public-records ${s.publicRecords?"checked":""} />
              <span class="toggle__track"></span>
              <span class="toggle__text">
                <strong>公开我的敬畏记录</strong>
              </span>
            </label>
          </div>
        </section>

        ${s.fxTags?.length?r`<section class="settings-card" id="traits">
              <div class="settings-card__head"><div><h2>交易标签</h2></div></div>
              <div class="settings-card__body">
                <label class="toggle">
                  <input type="checkbox" data-show-fx-tags ${s.showFxTags!==!1?"checked":""} />
                  <span class="toggle__track"></span>
                  <span class="toggle__text"><strong>在名字后展示交易标签</strong></span>
                </label>
              </div>
            </section>`:""}

        <section class="settings-card" id="blocked">
          <div class="settings-card__head">
            <div><h2>屏蔽词条</h2><p>匹配对象的名称、别名、标签、简介和名言。</p></div>
            <span class="tag">${b.keywords.length} / ${b.limit}</span>
          </div>
          <div class="settings-card__body">
            <form class="blocked-form" data-blocked-form>
              <input class="input" name="keyword" maxlength="24" placeholder="输入一个想屏蔽的词" />
              <button class="btn btn--primary btn--tiny" type="submit">添加</button>
            </form>
            <div class="blocked-list" data-blocked-list>
              ${b.keywords.length?b.keywords.map(i=>r`<span class="blocked-chip">${i}<button type="button" data-remove-blocked="${i}" aria-label="移除">×</button></span>`):r`<p class="field-help">还没有屏蔽词。被屏蔽的对象不会出现在发现、搜索和个人主页。</p>`}
            </div>
            <p class="field-help">普通用户最多 10 个，军衔最多 200 个。词条只对你自己生效。</p>
          </div>
        </section>

        <section class="settings-card" id="security">
          <div class="settings-card__head">
            <div><h2>密码与安全</h2><p>修改密码后，其他设备上的登录不会被强制退出。</p></div>
          </div>
          <form class="settings-card__body" data-password-form>
            <div class="field">
              <label for="current-password">当前密码</label>
              <input id="current-password" name="currentPassword" type="password" autocomplete="current-password" placeholder="输入当前密码" required />
            </div>
            <div class="field-row">
              <div class="field">
                <label for="new-password">新密码 <span>至少 8 位，仅限标准字符</span></label>
                <input id="new-password" name="newPassword" type="password" autocomplete="new-password" placeholder="设置新密码" required />
              </div>
              <div class="field">
                <label for="new-password2">确认新密码</label>
                <input id="new-password2" name="newPassword2" type="password" autocomplete="new-password" placeholder="重复新密码" required />
              </div>
            </div>
            <div class="form-actions">
              <button class="btn btn--ghost" type="submit">${o("key",{size:14})} 更新密码</button>
            </div>
          </form>
        </section>

        ${j}

        <section class="settings-card" id="account">
          <div class="settings-card__head">
            <div><h2>账号信息</h2><p>你的军衔与邀请来处。</p></div>
            ${u.isAdmin?r`<a class="btn btn--ghost btn--tiny" href="/admin">${o("shield",{size:13})} 管理台</a>`:""}
          </div>
          <div class="settings-card__body">
            <div class="info-line"><span class="info-line__label">${o("user",{size:14})} 角色</span><span class="info-line__value">${H(s.role)} ${s.role==="user"?`· L${s.level}`:""}</span></div>
            <div class="info-line"><span class="info-line__label">${o("heart",{size:14})} 累计敬畏</span><span class="info-line__value">${s.totalRespects} 次</span></div>
            <div class="info-line"><span class="info-line__label">${o("flame",{size:14})} 连续敬畏</span><span class="info-line__value">${s.currentStreak} 天 · 最长 ${s.longestStreak} 天</span></div>
            <div class="info-line"><span class="info-line__label">${o("key",{size:14})} 根号数</span><span class="info-line__value">${s.rootPoints}</span></div>
            <div class="info-line"><span class="info-line__label">${o("user-check",{size:14})} 邀请人</span><span class="info-line__value">${s.invitedBy||"—"}</span></div>
          </div>
        </section>

        <section class="settings-card danger-zone">
          <div class="settings-card__head">
            <div><h2>离开之前</h2><p>退出登录会结束当前设备上的会话。</p></div>
            <button class="btn btn--ghost btn--tiny" type="button" data-logout>${o("logout",{size:13})} 退出登录</button>
          </div>
        </section>
      </div>
    </div>
  </div>`;return{title:"设置 · Awecean",active:"settings",html:G(B,{me:l,active:"settings"}),mount(i){const C=i.querySelector("[data-profile-form]"),_=i.querySelector("[data-password-form]"),$=i.querySelector("[data-avatar-input]");i.querySelector("[data-avatar-button]").addEventListener("click",()=>$.click()),$.addEventListener("change",async()=>{const a=$.files?.[0];if(a){$.value="";try{const{url:e}=await q(a,{aspect:1,maxDimension:512}),t=await d.patch("/api/me",{avatar:e});y(t.me),i.querySelector("[data-avatar-wrap]").innerHTML=F(t.me.user,82).value,n("头像已更新","success")}catch(e){n(p(e),"error")}}});const g=async(a,e)=>{try{const t=await d.patch("/api/me",a);y(t.me),n(e,"success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(t){n(p(t),"error")}},k=i.querySelector("[data-cover-image-input]");i.querySelector("[data-cover-image]")?.addEventListener("click",()=>k?.click()),k?.addEventListener("change",async()=>{const a=k.files?.[0];if(k.value="",!!a)try{const e=await q(a,{aspect:4,maxDimension:1080});await g({profileCover:{type:"image",url:e.url}},"主页封面已更新")}catch(e){n(p(e),"error")}});const S=i.querySelector("[data-cover-video-input]");i.querySelector("[data-cover-video]")?.addEventListener("click",()=>S?.click()),S?.addEventListener("change",async()=>{const a=S.files?.[0];if(S.value="",!!a)try{n("正在压缩视频，请稍候…","info");const e=await K(a,{maxDuration:10,aspect:16/9});await g({profileCover:{type:"video",url:e.url,poster:e.poster}},"主页封面已更新")}catch(e){n(p(e),"error")}}),i.querySelector("[data-cover-remove]")?.addEventListener("click",()=>g({profileCover:null},"主页封面已移除"));const x=i.querySelector("[data-frame-input]");i.querySelector("[data-frame-upload]")?.addEventListener("click",()=>x?.click()),x?.addEventListener("change",async()=>{const a=x.files?.[0];if(x.value="",!!a)try{const e=await q(a,{crop:!1,maxDimension:1080});await g({avatarFrame:e.url},"头像框已更新")}catch(e){n(p(e),"error")}}),i.querySelector("[data-frame-remove]")?.addEventListener("click",()=>g({avatarFrame:null},"头像框已移除"));const L=i.querySelector("[data-pendant-input]");i.querySelector("[data-pendant-upload]")?.addEventListener("click",()=>L?.click()),L?.addEventListener("change",async()=>{const a=L.files?.[0];if(L.value="",!!a)try{const e=await q(a,{crop:!1,maxDimension:540}),t=[...h,{url:e.url,scale:1}].slice(0,2);await g({pendants:t},"挂件已添加")}catch(e){n(p(e),"error")}}),i.querySelector("[data-pendant-remove]")?.addEventListener("click",()=>g({pendants:h.slice(0,-1)},"挂件已移除")),C.addEventListener("submit",async a=>{a.preventDefault();const e=Object.fromEntries(new FormData(C).entries()),t=C.querySelector("button[type=submit]");t.classList.add("is-loading"),t.disabled=!0;try{const c=await d.patch("/api/me",{signature:e.signature});y(c.me),n("资料已保存","success")}catch(c){n(p(c),"error")}finally{t.classList.remove("is-loading"),t.disabled=!1}}),i.querySelector("[data-blocked-form]")?.addEventListener("submit",async a=>{a.preventDefault();const e=a.currentTarget.querySelector("[name=keyword]"),t=String(e.value||"").split(/[,，、\s]+/).map(v=>v.trim()).filter(Boolean);if(!t.length)return;const c=[...new Set([...b.keywords,...t.map(v=>v.toLowerCase())])];if(c.length>b.limit){n(`最多只能屏蔽 ${b.limit} 个词条`,"error");return}try{await d.put("/api/me/blocked",{keywords:c}),n("屏蔽词条已保存","success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(v){n(p(v),"error")}}),i.querySelectorAll("[data-remove-blocked]").forEach(a=>{a.addEventListener("click",async()=>{const e=b.keywords.filter(t=>t!==a.dataset.removeBlocked);try{await d.put("/api/me/blocked",{keywords:e}),n("已移除","success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(t){n(p(t),"error")}})}),i.querySelector("[data-show-fx-tags]")?.addEventListener("change",async a=>{const e=a.target.checked;try{const t=await d.patch("/api/me",{showFxTags:e});y(t.me),n(e?"交易标签已显示":"交易标签已隐藏","success")}catch(t){a.target.checked=!e,n(p(t),"error")}}),i.querySelector("[data-public-records]").addEventListener("change",async a=>{const e=a.target.checked;try{const t=await d.patch("/api/me",{publicRecords:e});y(t.me),n(e?"你的记录已公开":"你的记录已设为私密","success")}catch(t){a.target.checked=!e,n(p(t),"error")}}),_.addEventListener("submit",async a=>{a.preventDefault();const e=Object.fromEntries(new FormData(_).entries());if(e.newPassword!==e.newPassword2){n("两次输入的新密码不一致","error");return}if(e.newPassword.length<8){n("新密码至少需要 8 位","error");return}if(!/^[\x21-\x7E]+$/.test(e.newPassword)){n("密码只能使用英文字母、数字和标准符号","error");return}const t=_.querySelector("button[type=submit]");t.classList.add("is-loading"),t.disabled=!0;try{await d.post("/api/me/password",{currentPassword:e.currentPassword,newPassword:e.newPassword}),n("密码已更新","success"),_.reset()}catch(c){n(p(c),"error")}finally{t.classList.remove("is-loading"),t.disabled=!1}}),i.querySelector("[data-change-username]").addEventListener("click",()=>{M({title:"修改用户名",body:r`<form class="form-stack" data-username-form>
            <p class="field-help">用户名全站唯一，不区分大小写。修改一次消耗 5 个根号数。你当前有 ${s.rootPoints} 个。</p>
            <div class="field">
              <label for="new-username">新用户名 <span>2–20 个字符</span></label>
              <input id="new-username" name="username" placeholder="中文、字母、数字、下划线" maxlength="20" required />
              <p class="auth__invite-status" data-username-status></p>
            </div>
            <div class="auth__error" data-username-error></div>
          </form>`,footer:r`<button class="btn btn--ghost" type="button" data-modal-close>取消</button>
            <button class="btn btn--primary" type="button" data-username-submit>确认修改</button>`,onMount(a,e){const t=a.querySelector("#new-username"),c=a.querySelector("[data-username-status]");let v=null;t.addEventListener("input",()=>{clearTimeout(v);const w=t.value.trim();v=setTimeout(async()=>{if(!w){c.textContent="";return}try{const m=await d.get(`/api/users/check?username=${encodeURIComponent(w)}`);c.textContent=m.reason,c.className=`auth__invite-status ${m.available?"is-valid":"is-invalid"}`}catch{c.textContent=""}},420)}),a.querySelector("[data-username-submit]").addEventListener("click",async w=>{const m=w.currentTarget,O=a.querySelector("[data-username-form]"),E=a.querySelector("[data-username-error]"),A=O.querySelector("input").value.trim();if(!A){E.textContent="请输入新用户名",E.classList.add("is-visible");return}m.classList.add("is-loading"),m.disabled=!0;try{const P=await d.post("/api/me/username",{username:A});y(P.me),e(),n("用户名已修改，消耗 5 个根号数","success"),window.history.pushState({},"","/settings"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(P){E.textContent=p(P),E.classList.add("is-visible")}finally{m.classList.remove("is-loading"),m.disabled=!1}})}})}),i.querySelector("[data-create-invite]")?.addEventListener("click",async a=>{const e=a.currentTarget;e.classList.add("is-loading"),e.disabled=!0;try{const t=await d.post("/api/invites"),c=await d.get("/api/me");y(c),M({title:"邀请码已生成",body:r`<div style="text-align:center;padding:6px 0 4px">
              <p class="field-help" style="margin-bottom:14px">${u.inviteCost?`已消耗 ${u.inviteCost} 个根号数。`:"管理员邀请不消耗根号数。"} 有效期 48 小时，过期后仍会显示在列表中。</p>
              <div style="font-family:var(--mono);font-size:24px;letter-spacing:.12em;padding:18px;border:1px dashed var(--line-strong);background:rgba(255,255,255,.3)">${t.invite.code}</div>
              <button class="btn btn--ghost btn--tiny" type="button" data-copy-modal style="margin-top:14px">${o("copy",{size:13})} 复制邀请码</button>
            </div>`,footer:r`<button class="btn btn--primary" type="button" data-modal-close>知道了</button>`,onMount(v,w){v.querySelector("[data-copy-modal]")?.addEventListener("click",async()=>{const m=await T(t.invite.code);n(m?"已复制":"复制失败",m?"success":"error")})},onClose:()=>window.dispatchEvent(new CustomEvent("jw:refresh"))})}catch(t){n(p(t),"error")}finally{e.classList.remove("is-loading"),e.disabled=!1}}),i.querySelector("[data-invite-list]")?.addEventListener("click",async a=>{const e=a.target.closest("[data-copy]");if(!e)return;const t=await T(e.dataset.copy);n(t?"邀请码已复制":"复制失败",t?"success":"error")}),i.querySelectorAll(".settings-menu a").forEach(a=>{a.addEventListener("click",e=>{const t=a.getAttribute("href")?.slice(1),c=t?i.querySelector(`#${t}`):null;c&&(e.preventDefault(),c.scrollIntoView({behavior:"smooth",block:"start"}),i.querySelectorAll(".settings-menu a").forEach(v=>v.classList.toggle("is-active",v===a)),window.history.replaceState({},"",`${window.location.pathname}#${t}`))})})}}}
