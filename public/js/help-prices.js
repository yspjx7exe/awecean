const EXTRA=`
  <h2>会员价格</h2>
  <ul>
    <li>7 元 = 30 天</li>
    <li>16 元 = 90 天</li>
    <li>28 元 = 180 天</li>
    <li>53 元 = 365 天</li>
    <li>按实付金额累计折算，多充会先兑换最高档，零头按比例换算。</li>
  </ul>
  <h2>图片与上传</h2>
  <ul>
    <li>普通成员每个对象最多 3 张图片（主图 + 2 张图集）。</li>
    <li>会员每个对象最多 6 张图片（主图 + 5 张图集）。</li>
    <li>封面视频会自动压缩为 16:9，可在预览里选择画质、起点和时长。</li>
    <li>普通成员每日登录 1 个根号数；会员每日 5 个。</li>
    <li>L3 起可以发邀请码；普通邀请码 4 根号数，L5 起降为 2 根号数。</li>
  </ul>`;function append(){if(location.pathname!=="/help")return;const e=document.querySelector(".help-extra");!e||e.querySelector("[data-help-prices]")||e.insertAdjacentHTML("beforeend",`<div data-help-prices>${EXTRA}</div>`)}const observer=new MutationObserver(()=>append());observer.observe(document.getElementById("app")||document.body,{childList:!0,subtree:!0}),setTimeout(append,800);
