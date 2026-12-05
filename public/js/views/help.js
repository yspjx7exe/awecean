import{api as c,errorMessage as w}from"../api.js";import{session as $}from"../state.js";import{html as n}from"../utils.js";import{icon as u}from"../icons.js";import{confirmDialog as q,emptyState as E,layout as D,openModal as P,pageHead as S,toast as r}from"../ui.js";import{uploadPdf as _}from"../media.js";function k(e){return e.url?`<div class="help-pdf"><a class="btn btn--ghost btn--tiny" href="${e.url}" target="_blank" rel="noopener">打开 PDF</a><span>PDF 附件</span></div>`:`<p>${e.answer||""}</p>`}function g(e=null){const i=!!e,o=n`<form class="form-stack" data-help-form>
    <div class="field">
      <label for="help-question">问题</label>
      <input id="help-question" name="question" maxlength="160" value="${e?.question||""}" placeholder="例如：real 和 fun 有什么区别？" required />
    </div>
    <div class="field">
      <label for="help-answer">文字说明</label>
      <textarea id="help-answer" name="answer" maxlength="6000" style="min-height:160px" placeholder="写下清楚的说明。也可以只上传 PDF。">${e?.answer||""}</textarea>
    </div>
    <div class="field">
      <label for="help-file">PDF 附件（可选）</label>
      <input id="help-file" name="file" type="file" accept="application/pdf" />
      <p class="field-help">上传后会以可展开的 PDF 条目显示。${e?.url?"不重新选择文件则保留原 PDF。":""}</p>
    </div>
  </form>`,h=n`<button class="btn btn--ghost" type="button" data-modal-close>取消</button>
    <button class="btn btn--primary" type="button" data-help-submit>${i?"保存修改":"保存问题"}</button>`;P({title:i?"编辑帮助":"添加帮助",body:o,footer:h,onMount(t,a){t.querySelector("[data-help-submit]").addEventListener("click",async s=>{const l=s.currentTarget,d=t.querySelector("[data-help-form]"),f=Object.fromEntries(new FormData(d).entries()),b=String(f.question||"").trim(),v=String(f.answer||"").trim(),m=d.querySelector("[name=file]")?.files?.[0];if(!b)return r("请填写问题","error");if(!v&&!m&&!e?.url)return r("文字说明和 PDF 至少填一个","error");l.disabled=!0,l.classList.add("is-loading");try{let p=e?.url||"";m&&(p=(await _(m)).url);const y={question:b,answer:v,type:p?"pdf":"text",url:p};i?await c.patch(`/api/help/${e.id}`,y):await c.post("/api/admin/help",y),r(i?"帮助已更新":"帮助条目已添加","success"),a(),window.dispatchEvent(new PopStateEvent("popstate"))}catch(p){r(w(p),"error"),l.disabled=!1,l.classList.remove("is-loading")}})}})}export async function helpView(){const e=$.me,i=await c.get("/api/help"),o=!!e.permissions.isOwner,h=n`<div class="help-page">
    ${S({title:"帮助",description:"站内说明、上传规则与常见问题。",actions:o?n`<button class="btn btn--primary" type="button" data-help-add>${u("plus",{size:15})} 添加帮助</button>`:""})}
    <div class="help-intro">
      <span class="help-intro__mark">${u("book",{size:24})}</span>
      <div>
        <h2>先读这一页</h2>
        <p>这里解释 Awecean 怎么用、什么能传、什么不能传，以及军衔、根号数和排行榜的规则。遇到不确定的内容，先查这里，再问管理员。</p>
      </div>
    </div>
    <div class="help-list">
      ${i.help.length?i.help.map(t=>n`<details class="help-item">
            <summary>${t.question}${o?n`<span class="help-item__acts"><button class="help-item__delete" type="button" data-help-edit="${t.id}" aria-label="编辑">${u("edit",{size:13})}</button><button class="help-item__delete" type="button" data-help-delete="${t.id}" aria-label="删除">${u("trash",{size:13})}</button></span>`:""}</summary>
            ${k(t)}
          </details>`):E({title:"帮助还在整理中",action:o?n`<button class="btn btn--primary" type="button" data-help-add>添加第一条</button>`:""})}
    </div>
  </div>`;return{title:"帮助 · Awecean",active:"help",html:D(h,{me:e,active:"help"}),mount(t){t.querySelectorAll("[data-help-add]").forEach(a=>a.addEventListener("click",()=>g())),t.querySelectorAll("[data-help-edit]").forEach(a=>{a.addEventListener("click",s=>{s.preventDefault(),s.stopPropagation();const l=i.help.find(d=>d.id===a.dataset.helpEdit);l&&g(l)})}),t.querySelectorAll("[data-help-delete]").forEach(a=>{a.addEventListener("click",async s=>{if(s.preventDefault(),s.stopPropagation(),!!await q({title:"删除这条帮助？",message:"删除后所有成员都将看不到这条说明。",confirmText:"删除",danger:!0}))try{await c.delete(`/api/help/${a.dataset.helpDelete}`),r("帮助条目已删除","success"),window.dispatchEvent(new PopStateEvent("popstate"))}catch(l){r(w(l),"error")}})})}}}
