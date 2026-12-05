import{api as x,errorMessage as L}from"../api.js";import{session as T}from"../state.js";import{html as p}from"../utils.js";import{icon as n}from"../icons.js";import{cropImage as D}from"../crop.js";import{emptyState as B,layout as E,pageHead as C,toast as u}from"../ui.js";const A=["人物","作品","自然","思想","日常","虚构","历史","音乐","电影","书籍"];async function I(b,{aspect:f=4/5,maxSize:o=1080}={}){const e=await D(b,{aspect:f,maxDimension:o,title:"裁剪对象图片"});if(!e)throw new Error("已取消裁剪");return{url:(await x.upload(e)).url,preview:e}}export async function createView({params:b}){const f=T.me,o=!!b.id;let e=null;if(o&&(e=await x.get(`/api/objects/${encodeURIComponent(b.id)}`),!e.canEdit))return{title:"无权编辑 · Awecean",active:"explore",html:E(p`<div style="padding-top:40px">
            ${B({title:"这个敬畏对象暂时不能修改",description:"它被设为私有，只有创建者可以编辑。",action:p`<a class="btn btn--primary" href="/o/${e.id}">回到对象</a>`,iconName:"lock"})}
          </div>`,{me:f,active:"explore"})};const i={mainImage:e?.mainImage||null,gallery:[...e?.gallery||[]],textOnly:!e?.mainImage&&o,uploading:0,busy:!1},O=p`<div class="create-page">
    <a class="object-detail__back" href="${o?`/o/${e.id}`:"/explore"}">${n("arrow-left",{size:14})} ${o?"回到对象":"回到探索"}</a>
    ${C({title:o?"编辑对象":"创建对象"})}

    <form class="create-layout" data-object-form novalidate>
      <div class="create-visual">
        <div class="upload-zone" data-upload-zone tabindex="0" role="button" aria-label="上传主图">
          <input type="file" accept="image/jpeg,image/png,image/webp" data-main-input />
          ${i.mainImage?p`<img data-main-preview src="${i.mainImage}" alt="主图预览" />
                <button class="upload-zone__remove" type="button" data-main-remove aria-label="移除主图">${n("x",{size:15})}</button>
                <span class="upload-zone__overlay">点击更换主图</span>`:p`<span class="upload-zone__icon">${n("camera",{size:22})}</span>
                <strong data-upload-title>${i.textOnly?"纯文字呈现":"上传主图"}</strong>`}
          <span class="upload-zone__busy" hidden>${n("loader",{size:20})}<span>正在上传</span></span>
        </div>
        <div class="gallery-editor" data-gallery-editor>
          ${i.gallery.map((s,d)=>p`<div class="gallery-editor__item" data-gallery-item="${d}">
              <img src="${s}" alt="次要图 ${d+1}" />
              <button type="button" data-gallery-remove="${d}" aria-label="移除">${n("x",{size:11})}</button>
            </div>`)}
          <button class="gallery-editor__add" type="button" data-gallery-add aria-label="添加次要图片">${n("plus",{size:20})}</button>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden data-gallery-input />
        </div>
      </div>

      <div>
        <div class="form-section">
          <div class="form-section__title">基本信息</div>
          <div class="form-stack">
            <div class="field">
              <label for="object-name">名称</label>
              <input id="object-name" name="name" value="${e?.name||""}" placeholder="一个人名，或一个象征的名字" maxlength="40" required data-preview-name-input />
            </div>
            <div class="field">
              <label for="object-aliases">别名</label>
              <input id="object-aliases" name="aliases" value="${(e?.aliases||[]).join("，")}" placeholder="最多 4 个，用逗号分隔" maxlength="180" />
            </div>
            <div class="field">
              <label for="object-quote">名言名句</label>
              <textarea id="object-quote" name="quote" placeholder="一句该对象的名言，或一句有道理的诗句、句子" maxlength="160" required data-preview-quote-input>${e?.quote||""}</textarea>
            </div>
            <div class="field">
              <label for="object-source">出处</label>
              <input id="object-source" name="quoteSource" value="${e?.quoteSource||""}" placeholder="作者、书名或篇名" maxlength="80" />
            </div>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section__title">标签</div>
          ${e?.tagLocked?p`<div class="notice">${n("lock",{size:14})} 管理员已锁定这个对象的 fun / real 标签，创建者不能再修改。</div>
              <div class="object-tags" style="margin-top:10px">
                <span class="kind-tag kind-tag--${e.kind||"real"}">${e.kind==="fun"?"fun":"real"}</span>
                ${(e.tags||[]).map(s=>p`<span class="object-tag">#${s}</span>`)}
              </div>`:p`<div class="tag-editor">
                <div class="kind-options">
                  <label class="kind-option ${e?.kind==="fun"?"is-selected":""}">
                    <input type="radio" name="kind" value="fun" ${e?.kind==="fun"?"checked":""} required />
                    <span class="kind-tag kind-tag--fun">fun</span>
                  </label>
                  <label class="kind-option ${e?.kind!=="fun"?"is-selected":""}">
                    <input type="radio" name="kind" value="real" ${e?.kind!=="fun"?"checked":""} required />
                    <span class="kind-tag kind-tag--real">real</span>
                  </label>
                </div>
                <div class="tag-choices">
                  ${A.map(s=>p`<label class="tag-choice ${(e?.tags||[]).includes(s)?"is-selected":""}">
                    <input type="checkbox" value="${s}" ${(e?.tags||[]).includes(s)?"checked":""} data-tag-choice />
                    <span>#${s}</span>
                  </label>`)}
                </div>
                <div class="field" style="margin-top:10px">
                  <label for="object-tags">自定义标签</label>
                  <input id="object-tags" data-tag-input value="${(e?.tags||[]).filter(s=>!A.includes(s)).join(" ")}" placeholder="#海 #蓝色" />
                </div>
              </div>`}
        </div>

        <div class="form-section">
          <div class="form-section__title">介绍</div>
          <div class="field">
            <label for="object-intro">简介</label>
            <textarea id="object-intro" name="intro" style="min-height:150px" placeholder="写下你为何敬畏它。可以是一个故事、一段记忆，或一种解释。" maxlength="1200">${e?.intro||""}</textarea>
          </div>
        </div>

        <div class="form-section">
          <div class="form-section__title">图片</div>
          <label class="checkbox-line">
            <input type="checkbox" name="textOnly" ${i.textOnly?"checked":""} data-text-only />
            <span>纯文字呈现</span>
          </label>
        </div>

        <div class="form-section">
          <div class="form-section__title">编辑权限</div>
          <div class="visibility-options" data-visibility-options>
            <label class="visibility-option ${e?.visibility!=="private"?"is-selected":""}" data-visibility-option="public">
              <input type="radio" name="visibility" value="public" ${e?.visibility!=="private"?"checked":""} ${o&&!e.isOwner?"disabled":""} />
              <span class="visibility-option__icon">${n("lock-open",{size:18})}</span>
              <span><strong>公开</strong></span>
            </label>
            <label class="visibility-option ${e?.visibility==="private"?"is-selected":""}" data-visibility-option="private">
              <input type="radio" name="visibility" value="private" ${e?.visibility==="private"?"checked":""} ${o&&!e.isOwner?"disabled":""} />
              <span class="visibility-option__icon">${n("lock",{size:18})}</span>
              <span><strong>私有</strong></span>
            </label>
          </div>
        </div>

        <div class="form-actions" style="justify-content:space-between">
          <div>
            <a class="btn btn--ghost" href="${o?`/o/${e.id}`:"/explore"}">取消</a>
          </div>
          <button class="btn btn--primary" type="submit" data-submit>${o?"保存修改":"创建敬畏对象 · 10"} ${n("arrow-right",{size:15})}</button>
        </div>
      </div>
    </form>
  </div>`;return{title:o?"编辑 · Awecean":"创建 · Awecean",active:o?"object":"create",html:E(O,{me:f,active:o?"explore":"create"}),mount(s){const d=s.querySelector("[data-object-form]"),t=s.querySelector("[data-upload-zone]"),y=s.querySelector("[data-main-input]"),h=s.querySelector("[data-gallery-input]"),$=s.querySelector("[data-gallery-editor]"),z=s.querySelector("[data-text-only]"),q=s.querySelector("[data-submit]"),H=s.querySelector(".upload-zone__busy"),k=()=>{const a=t.querySelector("[data-main-preview]"),l=t.querySelector("[data-main-remove]"),c=t.querySelector(".upload-zone__icon"),m=t.querySelector("[data-upload-title]"),v=t.querySelector("small"),_=t.querySelector(".upload-zone__overlay");if(i.textOnly){a?.remove(),l?.remove(),_?.remove(),c||t.insertAdjacentHTML("afterbegin",`<span class="upload-zone__icon">${n("feather",{size:22}).value}</span>`);const g=t.querySelector("[data-upload-title]");g?g.textContent="纯文字呈现":t.querySelector("strong")||t.insertAdjacentHTML("beforeend","<strong data-upload-title>纯文字呈现</strong>"),t.classList.add("is-text-mode");return}t.classList.remove("is-text-mode");const r=t.querySelector("[data-upload-title]");if(r&&(r.textContent="上传主图"),i.mainImage){t.querySelector("[data-main-preview]")||(t.insertAdjacentHTML("beforeend",`<img data-main-preview src="${i.mainImage}" alt="主图预览" />`),t.insertAdjacentHTML("beforeend",'<span class="upload-zone__overlay">点击更换主图</span>'),t.insertAdjacentHTML("beforeend",`<button class="upload-zone__remove" type="button" data-main-remove aria-label="移除主图">${n("x",{size:15}).value}</button>`)),t.querySelector("[data-main-preview]").src=i.mainImage,t.querySelector(".upload-zone__icon")&&t.querySelector(".upload-zone__icon").remove();const g=t.querySelector("[data-upload-title]");g&&g.remove()}else t.querySelector("[data-main-preview]")?.remove(),t.querySelector(".upload-zone__remove")?.remove(),t.querySelector(".upload-zone__overlay")?.remove(),t.querySelector(".upload-zone__icon")||t.insertAdjacentHTML("afterbegin",`<span class="upload-zone__icon">${n("camera",{size:22}).value}</span>`),t.querySelector("[data-upload-title]")||t.insertAdjacentHTML("beforeend","<strong data-upload-title>上传一张主图</strong>")},w=()=>{$.querySelectorAll("[data-gallery-item]").forEach(l=>l.remove());const a=$.querySelector("[data-gallery-add]");i.gallery.forEach((l,c)=>{const m=document.createElement("div");m.className="gallery-editor__item",m.dataset.galleryItem=String(c),m.innerHTML=`<img src="${l}" alt="次要图 ${c+1}" /><button type="button" data-gallery-remove="${c}" aria-label="移除">${n("x",{size:11}).value}</button>`,$.insertBefore(m,a)}),a.style.display=i.gallery.length>=5?"none":""},S=a=>{i.uploading+=a,H.hidden=i.uploading<=0},j=async a=>{if(a){S(1);try{const l=await I(a);i.mainImage=l.url,k(),u("主图已上传","success")}catch(l){u(L(l),"error")}finally{S(-1)}}},M=async a=>{const l=5-i.gallery.length,c=Array.from(a).slice(0,l);if(!c.length){u("次要图片最多 5 张","info");return}S(c.length);for(const m of c)try{const v=await I(m,{aspect:1,maxSize:1080});i.gallery.push(v.url),w()}catch(v){u(L(v),"error")}finally{S(-1)}};t.addEventListener("click",a=>{if(!i.textOnly){if(a.target.closest("[data-main-remove]")){i.mainImage=null,k();return}y.click()}}),t.addEventListener("keydown",a=>{(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),i.textOnly||y.click())}),y.addEventListener("change",()=>{j(y.files?.[0]),y.value=""}),t.addEventListener("dragover",a=>{a.preventDefault(),t.classList.add("is-dragging")}),t.addEventListener("dragleave",()=>t.classList.remove("is-dragging")),t.addEventListener("drop",a=>{a.preventDefault(),t.classList.remove("is-dragging"),i.textOnly||j(a.dataTransfer.files?.[0])}),s.querySelector("[data-gallery-add]").addEventListener("click",()=>h.click()),h.addEventListener("change",()=>{M(h.files),h.value=""}),$.addEventListener("click",a=>{const l=a.target.closest("[data-gallery-remove]");l&&(i.gallery.splice(Number(l.dataset.galleryRemove),1),w())}),z.addEventListener("change",()=>{i.textOnly=z.checked,i.textOnly&&(i.mainImage=null),k()}),s.querySelectorAll("[data-visibility-option]").forEach(a=>{a.addEventListener("click",()=>{const l=a.querySelector("input");l.disabled||(s.querySelectorAll("[data-visibility-option]").forEach(c=>c.classList.remove("is-selected")),a.classList.add("is-selected"),l.checked=!0)})}),s.querySelectorAll(".kind-option").forEach(a=>{a.addEventListener("click",()=>{s.querySelectorAll(".kind-option").forEach(l=>l.classList.remove("is-selected")),a.classList.add("is-selected")})}),s.querySelectorAll("[data-tag-choice]").forEach(a=>{a.addEventListener("change",()=>{a.closest(".tag-choice")?.classList.toggle("is-selected",a.checked)})}),d.addEventListener("submit",async a=>{if(a.preventDefault(),i.busy){u("图片还在上传中，请稍候","info");return}if(i.uploading>0){u("图片还在上传中，请稍候","info");return}const l=Object.fromEntries(new FormData(d).entries());if(!l.name?.trim()){u("请填写敬畏对象的名称","error"),d.querySelector("[name=name]").focus();return}if(!l.quote?.trim()){u("名言名句是必填的","error"),d.querySelector("[name=quote]").focus();return}const c=d.querySelector("[name=visibility]:checked")?.value||"public",m=d.querySelector("[name=kind]:checked")?.value||e?.kind||"real",v=[...[...d.querySelectorAll("[data-tag-choice]:checked")].map(r=>r.value),...String(d.querySelector("[data-tag-input]")?.value||"").split(/[\s,，#]+/).map(r=>r.trim()).filter(Boolean)],_={name:l.name.trim(),aliases:String(l.aliases||"").split(/[,，、\s]+/).map(r=>r.trim()).filter(Boolean).slice(0,4),quote:l.quote.trim(),quoteSource:l.quoteSource?.trim()||"",intro:l.intro?.trim()||"",mainImage:i.textOnly?null:i.mainImage,gallery:i.gallery,visibility:c,...e?.tagLocked?{}:{kind:m,tags:v}};q.classList.add("is-loading"),q.disabled=!0;try{if(o){const r=await x.patch(`/api/objects/${e.id}`,_);u("修改已保存","success"),window.history.pushState({},"",`/o/${r.id}`),window.dispatchEvent(new PopStateEvent("popstate"))}else{const r=await x.post("/api/objects",_);u(`「${r.name}」已被创建`,"success"),window.history.pushState({},"",`/o/${r.id}`),window.dispatchEvent(new PopStateEvent("popstate"))}}catch(r){u(L(r),"error"),q.classList.remove("is-loading"),q.disabled=!1}}),k(),w()}}}
