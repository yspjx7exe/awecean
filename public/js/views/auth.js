import{api as l,errorMessage as q}from"../api.js";import{session as C,applyMe as y}from"../state.js";import{html as n}from"../utils.js";import{brand as A}from"../ui.js";import{icon as r}from"../icons.js";import{toast as _}from"../ui.js";const I=[{url:"/assets/auth-1.png",x:54,y:72,scale:1},{url:"/assets/auth-2.png",x:52,y:72,scale:1},{url:"/assets/login-mascot.png",x:54,y:74,scale:1},{url:"/assets/mascot-bird.png",x:56,y:72,scale:1}],k={login:{title:"登录",desc:"回到 Awecean。"},register:{title:"注册",desc:"使用一枚邀请码加入。"},reset:{title:"找回密码",desc:"需要原注册邀请码，以及一枚新邀请码。"}};export async function authView({query:d}){const i=["login","register","reset"].includes(d.mode)?d.mode:"login",w=k[i],g=typeof d.next=="string"&&d.next.startsWith("/")&&!d.next.startsWith("//")?d.next:"/explore";let b=I;try{const a=await l.get("/api/auth-mascots");Array.isArray(a.mascots)&&a.mascots.length&&(b=a.mascots)}catch{}const v=b[Math.floor(Math.random()*b.length)],S=["login","register"].map(a=>n`<a class="auth__tab ${i===a?"is-active":""}" href="/auth?mode=${a}">${a==="login"?"登录":"注册"}</a>`),E=i==="login"?n`<form class="auth__form" data-auth-form="login" novalidate>
          <div class="field">
            <label for="login-username">用户名</label>
            <input id="login-username" name="username" autocomplete="username" placeholder="用户名" required />
          </div>
          <div class="field">
            <label for="login-password">密码</label>
            <div class="password-field">
              <input id="login-password" name="password" type="password" autocomplete="current-password" placeholder="密码" required />
              <button class="password-toggle" type="button" data-password-toggle aria-label="显示密码">${r("eye",{size:17})}</button>
            </div>
          </div>
          <div class="auth__error" data-auth-error></div>
          <button class="btn btn--primary btn--wide auth__submit" type="submit">登录 ${r("arrow-right",{size:16})}</button>
        </form>`:i==="register"?n`<form class="auth__form" data-auth-form="register" novalidate>
            <div class="field">
              <label for="reg-invite">邀请码</label>
              <input id="reg-invite" name="inviteCode" autocomplete="off" placeholder="邀请码" required />
              <p class="auth__invite-status" data-invite-status></p>
            </div>
            <div class="field">
              <label for="reg-username">用户名</label>
              <input id="reg-username" name="username" autocomplete="username" placeholder="2–20 个字符" required />
              <p class="auth__invite-status" data-username-status></p>
            </div>
            <div class="field">
              <label for="reg-signature">签名</label>
              <input id="reg-signature" name="signature" placeholder="可选" maxlength="80" />
            </div>
            <div class="field-row">
              <div class="field">
                <label for="reg-password">密码</label>
                <div class="password-field">
                  <input id="reg-password" name="password" type="password" autocomplete="new-password" minlength="8" placeholder="至少 8 位标准字符" required />
                  <button class="password-toggle" type="button" data-password-toggle aria-label="显示密码">${r("eye",{size:17})}</button>
                </div>
              </div>
              <div class="field">
                <label for="reg-password2">确认密码</label>
                <input id="reg-password2" name="password2" type="password" autocomplete="new-password" placeholder="再输入一次" required />
              </div>
            </div>
            <div class="auth__error" data-auth-error></div>
            <button class="btn btn--primary btn--wide auth__submit" type="submit">注册 ${r("log-in",{size:16})}</button>
          </form>`:n`<form class="auth__form" data-auth-form="reset" novalidate>
            <div class="field">
              <label for="reset-username">用户名</label>
              <input id="reset-username" name="username" autocomplete="username" placeholder="需要找回的账号" required />
            </div>
            <div class="field">
              <label for="reset-original">原注册邀请码</label>
              <input id="reset-original" name="originalInvite" placeholder="原邀请码" required />
            </div>
            <div class="field">
              <label for="reset-new-invite">新邀请码</label>
              <input id="reset-new-invite" name="newInviteCode" placeholder="请邀请人重新发放" required />
            </div>
            <div class="field">
              <label for="reset-password">新密码</label>
              <input id="reset-password" name="password" type="password" autocomplete="new-password" minlength="8" placeholder="至少 8 位标准字符" required />
            </div>
            <div class="field">
              <label for="reset-password2">确认新密码</label>
              <input id="reset-password2" name="password2" type="password" autocomplete="new-password" placeholder="再输入一次" required />
            </div>
            <div class="auth__error" data-auth-error></div>
            <button class="btn btn--primary btn--wide auth__submit" type="submit">重置密码 ${r("key",{size:16})}</button>
            <a class="auth__back" href="/auth?mode=login" style="margin:16px 0 0">${r("arrow-left",{size:14})} 返回登录</a>
          </form>`,L=n`<div class="auth">
    <section class="auth__visual">
      <div class="auth__visual-top">${A()}</div>
      <div class="auth__visual-copy">
        <h2>敬畏<br />档案</h2>
        <p>一个记录敬畏、也记录自己的地方。</p>
      </div>
      <img class="auth__mascot" src="${v.url}" alt="" aria-hidden="true" style="--mx:${v.x}%;--my:${v.y}%;--mscale:${v.scale||1}" />
    </section>

    <section class="auth__panel">
      <div class="auth__box">
        <a class="auth__back" href="/cover">${r("arrow-left",{size:14})} 回到封面</a>
        <h1 class="auth__title">${w.title}</h1>
        <p class="auth__desc">${w.desc}</p>
        ${i!=="reset"?n`<nav class="auth__tabs" aria-label="登录或注册">${S}<a class="auth__tab" href="/auth?mode=reset">找回</a></nav>`:n`<div style="height:22px"></div>`}
        ${E}
        <button class="auth__guest" type="button" data-guest>游客模式</button>
      </div>
    </section>
  </div>`;return{title:`${w.title} · Awecean`,bare:!0,html:L,mount(a){const o=a.querySelector("[data-auth-form]"),f=a.querySelector("[data-auth-error]"),h=o.querySelector("button[type=submit]"),c=s=>{f.textContent=s,f.classList.add("is-visible")};if(a.querySelectorAll("[data-password-toggle]").forEach(s=>{s.addEventListener("click",()=>{const e=s.parentElement.querySelector("input"),t=e.type==="text";e.type=t?"password":"text",s.innerHTML=t?r("eye",{size:17}).value:r("eye-off",{size:17}).value})}),i==="register"){const s=o.querySelector("[name=inviteCode]"),e=o.querySelector("[data-invite-status]"),t=o.querySelector("[name=username]"),p=o.querySelector("[data-username-status]");let $=null,x=null;const z=async()=>{const m=s.value.trim();if(!m){e.textContent="",e.className="auth__invite-status";return}try{const u=await l.get(`/api/invites/check?code=${encodeURIComponent(m)}`);e.textContent=u.valid?`邀请人：${u.inviter}`:"邀请码无效或已过期",e.className=`auth__invite-status ${u.valid?"is-valid":"is-invalid"}`}catch{e.textContent=""}};s.addEventListener("input",()=>{clearTimeout($),$=setTimeout(z,500)}),t.addEventListener("input",()=>{clearTimeout(x);const m=t.value.trim();if(!m){p.textContent="",p.className="auth__invite-status";return}x=setTimeout(async()=>{try{const u=await l.get(`/api/users/check?username=${encodeURIComponent(m)}`);p.textContent=u.reason,p.className=`auth__invite-status ${u.available?"is-valid":"is-invalid"}`}catch{p.textContent=""}},420)})}o.addEventListener("submit",async s=>{s.preventDefault(),f.classList.remove("is-visible");const e=Object.fromEntries(new FormData(o).entries());if(!e.username||!e.password){c("请填写用户名和密码");return}if(i!=="login"&&e.password!==e.password2){c("两次输入的密码不一致");return}if(i==="register"&&!e.inviteCode?.trim()){c("请填写邀请码");return}h.classList.add("is-loading"),h.disabled=!0;try{if(i==="login"){const t=await l.post("/api/auth/login",{username:e.username,password:e.password});y(t),_(t.dailyReward?`已登录 · 今日 +${t.dailyReward} 根号数`:"已登录","success"),window.location.href=g}else if(i==="register"){const t=await l.post("/api/auth/register",{username:e.username,password:e.password,inviteCode:e.inviteCode,signature:e.signature});y(t),_(t.dailyReward?`已加入 Awecean · +${t.dailyReward} 根号数`:"已加入 Awecean","success"),window.location.href=g}else await l.post("/api/auth/reset",{username:e.username,originalInvite:e.originalInvite,newInviteCode:e.newInviteCode,password:e.password}),_("密码已重置","success"),window.history.replaceState({},"","/auth?mode=login"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(t){c(q(t))}finally{h.classList.remove("is-loading"),h.disabled=!1}}),a.querySelectorAll("[data-guest]").forEach(s=>{s.addEventListener("click",async()=>{try{const e=await l.post("/api/auth/guest");y(e),window.location.href="/people"}catch(e){c(q(e))}})}),C.me&&C.me.user?.role!=="guest"&&(window.location.href=g)}}}
