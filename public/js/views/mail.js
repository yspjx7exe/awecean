import{api as v,errorMessage as T}from"../api.js";import{session as z,applyMe as E}from"../state.js";import{fmtDateTime as S,html as t}from"../utils.js";import{icon as b}from"../icons.js";import{layout as F,openModal as R,pageHead as C,toast as d}from"../ui.js";import{uploadImage as I,uploadPdf as N}from"../media.js";const q=[["small","列兵"],["medium","下士"],["large","上尉"],["sea","少校"],["wang","上校"],["permanent","元帅"]],G=[["owner","帝企鹅"],["pelican","鹈鹕"],["sparrow","麻雀"],["user","普通成员"]];export async function mailView({query:n}){const g=z.me,p=await v.get("/api/mail");window.__mailList=p;const h=n.id&&p.mails.some(a=>a.id===n.id)?n.id:p.mails[0]?.id,l=h?await v.get(`/api/mail/${h}`).catch(()=>null):null,f=!!g.permissions.isOwner,D=p.mails.length?p.mails.map(a=>t`<a class="mail-item ${a.id===h?"is-active":""} ${a.read?"":"is-unread"}" href="/mail?id=${a.id}">
          <span class="mail-item__dot"></span>
          <span class="mail-item__main">
            <strong>${a.subject}</strong>
            <small>${a.sender} · ${S(a.createdAt)}</small>
            <p>${a.preview||"（附件邮件）"}</p>
          </span>
          ${a.attachments.length?t`<span class="mail-item__clip">${b("link",{size:13})} ${a.attachments.length}</span>`:""}
        </a>`):t`<div class="mail-empty">
        ${b("mail",{size:26})}
        <strong>信箱空空的</strong>
        <p>新的站内信件会出现在这里。</p>
        ${f?t`<button class="btn btn--primary btn--tiny" type="button" data-compose>写第一封信</button>`:""}
      </div>`,M=t`<div class="mail-page">
    ${C({title:"信箱",description:"站内信件与附件会在这里出现。",actions:f?t`<button class="btn btn--primary" type="button" data-compose>${b("send",{size:15})} 写邮件</button>`:""})}
    <div class="mail-layout ${p.mails.length?"":"is-empty"}">
      <div class="mail-list">${D}</div>
      <section class="mail-detail">
        ${l?t`<div class="mail-detail__head">
              <p class="eyebrow">${l.mail.sender}</p>
              <h2>${l.mail.subject}</h2>
              <p class="mail-detail__date">${S(l.mail.createdAt)}</p>
            </div>
            <div class="mail-detail__body">${l.mail.body||""}</div>
            ${l.mail.grant?t`<div class="identity-letter">
                  <span>军衔授予</span>
                  <strong>${l.mail.grant.label}</strong>
                  ${l.mail.canClaim?t`<button class="btn btn--primary btn--tiny" type="button" data-claim="${l.mail.id}">认领军衔</button>`:t`<small>${l.mail.claimed?"已认领":"不可认领"}</small>`}
                </div>`:""}
            ${l.mail.rootGrant?t`<div class="identity-letter">
                  <span>根号数</span>
                  <strong>+${l.mail.rootGrant}</strong>
                  ${l.mail.canClaimRoot?t`<button class="btn btn--primary btn--tiny" type="button" data-claim="${l.mail.id}">认领根号数</button>`:t`<small>${l.mail.rootClaimed?"已认领":"不可认领"}</small>`}
                </div>`:""}
            ${l.mail.attachments.length?t`<div class="mail-attachments">
                  ${l.mail.attachments.map(a=>V(a))}
                </div>`:""}`:t`<div class="mail-empty">
              ${b("book",{size:26})}
              <strong>选一封信读读</strong>
              <p>标题、正文和附件会显示在这里。</p>
            </div>`}
      </section>
    </div>
  </div>`;return{title:"信箱 · Awecean",active:"mail",html:F(M,{me:g,active:"mail"}),mount(a){a.querySelectorAll("[data-compose]").forEach(i=>i.addEventListener("click",_)),a.querySelectorAll("[data-mail-compose]").forEach(i=>i.addEventListener("click",_)),a.querySelectorAll("[data-claim]").forEach(i=>{i.addEventListener("click",async()=>{i.classList.add("is-loading"),i.disabled=!0;try{const m=await v.post(`/api/mail/${i.dataset.claim}/claim`,{});E(m.me),d("已认领","success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(m){d(T(m),"error"),i.classList.remove("is-loading"),i.disabled=!1}})})}};function _(){if(!f){d("只有帝企鹅可以写站内邮件","info");return}let a=[];R({title:"写一封站内邮件",wide:!0,body:t`<form class="form-stack mail-compose" data-mail-form>
        <div class="field">
          <label for="mail-subject">标题</label>
          <input id="mail-subject" name="subject" maxlength="120" placeholder="例如：这个冬天的第一封信" required />
        </div>
        <div class="field">
          <label for="mail-body">正文 <span>可留空，仅发附件</span></label>
          <textarea id="mail-body" name="body" maxlength="8000" style="min-height:150px" placeholder="写点什么…"></textarea>
        </div>
        <div class="field">
          <label>收件人 <span>可以发给全部、角色、军衔等级或指定成员</span></label>
          <select name="audienceType" data-audience-type>
            <option value="all">全部成员</option>
            <option value="roles">按角色</option>
            <option value="tiers">按军衔等级</option>
            <option value="users">指定成员</option>
          </select>
        </div>
        <div class="mail-audience" data-audience-panel></div>
        <div class="field">
          <label for="mail-grant">附带军衔</label>
          <select id="mail-grant" name="grantTier">
            <option value="none">不附带</option>
            ${q.map(([i,m])=>t`<option value="${i}">${m}</option>`)}
          </select>
          <input type="number" name="grantDays" min="1" max="3650" placeholder="或填写任意天数" style="margin-top:8px" />
          <input type="number" name="rootPoints" min="1" max="10000" placeholder="附带根号数，收件人认领后到账" style="margin-top:8px" />
        </div>
        <div class="field">
          <label>附件 <span>PDF、图片或视频，最多 6 个</span></label>
          <input type="file" accept="application/pdf,image/*,video/*" multiple data-mail-files />
          <div class="mail-attachment-editor" data-mail-attachments></div>
        </div>
        <p class="field-help">附件会在浏览器内压缩，PDF 和图片可在收件箱中直接渲染。</p>
      </form>`,footer:t`<button class="btn btn--ghost" type="button" data-modal-close>取消</button>
        <button class="btn btn--primary" type="button" data-mail-send>${b("send",{size:15})} 发送</button>`,onMount(i,m){const A=i.querySelector("[data-mail-form]"),r=i.querySelector("[data-audience-type]"),u=i.querySelector("[data-audience-panel]"),$=i.querySelector("[data-mail-files]"),L=i.querySelector("[data-mail-attachments]"),k=()=>{r.value==="all"?u.innerHTML='<p class="field-help">信件会出现在所有成员的信箱里。</p>':r.value==="roles"?u.innerHTML=`<div class="check-grid">${G.map(([o,e])=>`<label><input type="checkbox" name="audienceRole" value="${o}" /> ${e}</label>`).join("")}</div>`:r.value==="tiers"?u.innerHTML=`<div class="check-grid">${q.map(([o,e])=>`<label><input type="checkbox" name="audienceTier" value="${o}" /> ${e}</label>`).join("")}</div>`:(u.innerHTML='<p class="field-help">正在读取成员…</p>',v.get("/api/users?sort=newest").then(o=>{u.innerHTML=`<div class="check-grid check-grid--users">${o.users.map(e=>`<label><input type="checkbox" name="audienceUser" value="${e.id}" /> ${j(e.username)}</label>`).join("")}</div>`}).catch(()=>{u.innerHTML='<p class="field-help">成员列表读取失败。</p>'}))};r.addEventListener("change",k),k();const x=()=>{L.innerHTML=a.map((o,e)=>`<span class="mail-attachment-chip">${j(o.name||"附件")} <button type="button" data-remove-attachment="${e}">×</button></span>`).join("")};$.addEventListener("change",async()=>{const o=[...$.files||[]].slice(0,6-a.length);$.value="";for(const e of o)try{let s;if(e.type==="application/pdf")s=await N(e);else if(e.type.startsWith("video/")){const{uploadVideo:y}=await import("../media.js");s=await y(e,{maxDuration:10})}else s=await I(e,{crop:!1,maxDimension:1080});a.push({url:s.url,type:e.type==="application/pdf"?"pdf":e.type.startsWith("video/")?"video":"image",name:e.name})}catch(s){d(s.message||"附件上传失败","error")}x()}),L.addEventListener("click",o=>{const e=o.target.closest("[data-remove-attachment]");e&&(a.splice(Number(e.dataset.removeAttachment),1),x())}),i.querySelector("[data-mail-send]").addEventListener("click",async o=>{const e=o.currentTarget,s=new FormData(A),y=String(s.get("subject")||"").trim(),P=String(s.get("body")||"").trim();if(!y){d("请填写邮件标题","error");return}const c={type:r.value};if(r.value==="roles"&&(c.roles=s.getAll("audienceRole")),r.value==="tiers"&&(c.tiers=s.getAll("audienceTier")),r.value==="users"&&(c.userIds=s.getAll("audienceUser")),r.value==="roles"&&!c.roles.length||r.value==="tiers"&&!c.tiers.length||r.value==="users"&&!c.userIds.length){d("请选择至少一个收件人","error");return}e.classList.add("is-loading"),e.disabled=!0;try{const w=await v.post("/api/admin/mail",{subject:y,body:P,audience:c,attachments:a,grantTier:s.get("grantTier")||"none",grantDays:Number(s.get("grantDays"))||0,rootPoints:Number(s.get("rootPoints"))||0,allowReply:s.get("allowReply")==="on"});d(w.message,"success"),m();const H=await v.get("/api/me");E(H),window.dispatchEvent(new PopStateEvent("popstate"))}catch(w){d(T(w),"error")}finally{e.classList.remove("is-loading"),e.disabled=!1}})}})}}function V(n){return n.type==="pdf"?t`<div class="mail-file mail-file--pdf">
      <div class="mail-file__head">${b("book",{size:15})} ${n.name||"PDF 附件"}</div>
      <iframe src="${n.url}" title="${n.name||"PDF 附件"}"></iframe>
    </div>`:n.type==="video"?t`<video class="mail-file__video" src="${n.url}" controls playsinline></video>`:t`<img class="mail-file__image" src="${n.url}" alt="${n.name||"图片附件"}" loading="lazy" />`}function j(n){return String(n||"").replace(/[&<>"']/g,g=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[g])}
