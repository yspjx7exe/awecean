const EXTRA=`
<section class="help-extra help-extra--more">
  <h2>站内邮件</h2>
  <ul>
    <li>普通用户可以给其他用户发邮件，一次只能填一个收件人，发送消耗 1 根号数；管理员免费。</li>
    <li>L3 起最多可发给 3 人，L5 或军衔会员最多 5 人，管理员最多 20 人。</li>
    <li>邮件支持一键全部已读、一键删除全部、单封删除、星标收藏和折叠查看。</li>
    <li>发件人可以设置是否允许回邮；普通用户回邮同样消耗 1 根号数。</li>
    <li>只有收件人、发件人和管理员能读到正文；收件人列表不会展示给其他普通用户。</li>
  </ul>
  <h2>根号12星系</h2>
  <ul>
    <li>非军衔用户也可以登记一次「偏僻天体」，这是普通用户的单次登记额度；升级为军衔会员后可以登记「恒星级天体」。</li>
    <li>天体登记前会给出可选类型；只有一种可选时不会弹选择框，直接进入登记。</li>
    <li>购买天体第一颗 100 根号数，第二颗 120，第三颗及以后每颗 150。</li>
  </ul>
</section>`;function append(){if(location.pathname!=="/help")return;const e=document.querySelector(".help-page");!e||e.querySelector(".help-extra--more")||e.insertAdjacentHTML("beforeend",EXTRA)}const observer=new MutationObserver(()=>append());observer.observe(document.getElementById("app")||document.body,{childList:!0,subtree:!0}),setTimeout(append,900);
