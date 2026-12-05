const CONTENT=`
<section class="help-extra">
  <h2>一、Awecean 是什么</h2>
  <p>Awecean 是一个记录“敬畏”的地方。你可以为真实人物、群体、作品、地点、事件或虚构角色建立条目，写下你为何在意它，也可以记录自己与它之间的故事。发现页展示公开条目；根号12星系保存个人签名与故事。</p>

  <h2>二、real 和 fun 到底怎么选</h2>
  <div class="help-extra__grid help-extra__grid--two">
    <article><strong>real · 真实</strong><p>对象是现实中存在的人物、群体、作品、地点或事件，信息应当可核对、尽量有来源。真实人物必须遵守下面的隐私规则。</p></article>
    <article><strong>fun · 娱乐/虚构</strong><p>对象是虚构角色、梗、 parody、同人设定、网络玩笑或艺术创作。不能借 fun 逃避真实人物隐私规则，也不能用 fun 造谣、冒充或攻击真人。</p></article>
  </div>
  <ul>
    <li>真实人物不等于可以写真实姓名。是否公开姓名，看当事人是否已经公开。</li>
    <li>虚构角色不要硬套真人姓名；如果角色原型是真人，按 real 的隐私规则处理。</li>
    <li>拿不准时选 fun，并在简介里写清楚“虚构/玩梗”，不要伪造聊天记录、证件、住址或联系方式。</li>
  </ul>

  <h2>三、上传敬畏对象的硬性规则</h2>
  <ol class="help-extra__rules">
    <li><strong>未经同意，不公开非公众人物的真实身份。</strong>普通老师、同学、同事、素人、未公开真实信息的小 UP 主等，不能填写真实姓名、学校、单位、住址、电话、社交小号、身份证号、病历等。</li>
    <li><strong>非公开人物只能使用姓名缩写。</strong>例如“吴京”按规则写作 <code>wJ</code>；不要写全名、拼音全拼、首字母加学校/单位等可定位组合。</li>
    <li><strong>本人已公开的信息才可以写。</strong>如果当事人自己在公开平台公开过姓名、经历或身份，例如孙笑川、小潮院长、永雏塔菲这类公众人物，可以填写其公开信息，但仍不能添加住址、私人联系方式、家人隐私或未公开内容。</li>
    <li><strong>已故人物</strong>只记录公开历史资料，不编造死因、家属隐私或未经证实的传闻。</li>
    <li><strong>禁止未成年人隐私、开盒、骚扰、仇恨和色情内容。</strong>发现即删除，严重者封禁。</li>
    <li><strong>不冒充当事人。</strong>不能以当事人名义发言、伪造授权、伪造聊天记录或冒充官方。</li>
    <li><strong>简介写“为什么值得敬畏”，不要写成分人档案。</strong>少写可定位隐私，多写公开作品、行为、影响和你自己的感受。</li>
    <li><strong>图片与附件</strong>必须拥有发布权；不要上传偷拍、证件、聊天记录截图、私人照片或他人未公开的肖像。</li>
  </ol>

  <h2>四、等级、军衔与权限</h2>
  <p>等级看“连续敬畏天数”或“累计敬畏次数”，满足任意一项即可。L4、L5、L6 是长期活跃等级，要求比低等级高很多。</p>
  <div class="help-extra__table">
    <div class="help-extra__tr help-extra__tr--head"><span>等级</span><span>条件</span><span>能做什么</span></div>
    <div class="help-extra__tr"><span>L1</span><span>注册即获得</span><span>创建对象、记录敬畏；每日 1 根号数</span></div>
    <div class="help-extra__tr"><span>L2</span><span>连续 3 天或累计 7 次</span><span>正常使用全部基础功能</span></div>
    <div class="help-extra__tr"><span>L3</span><span>连续 7 天或累计 20 次</span><span>可以发邀请码（消耗 4 根号数）</span></div>
    <div class="help-extra__tr"><span>L4</span><span>连续 45 天或累计 200 次</span><span>长期成员；邀请码 4 根号数</span></div>
    <div class="help-extra__tr"><span>L5</span><span>连续 120 天或累计 800 次</span><span>邀请码降为 2 根号数；高等级标识</span></div>
    <div class="help-extra__tr"><span>L6</span><span>连续 240 天或累计 2000 次</span><span>最高等级；邀请码 2 根号数；长期贡献标识</span></div>
  </div>
  <p class="help-extra__note">L4/L5/L6 不替代会员军衔。等级是活跃度，会员军衔是付费支持；两者可以同时拥有。</p>

  <h2>五、会员军衔与专属权限</h2>
  <p>会员不是“大部分权限”，而是几项明确的增强。普通用户也能完整使用网站，不会因为不是会员而被锁住核心功能。</p>
  <div class="help-extra__table">
    <div class="help-extra__tr help-extra__tr--head"><span>项目</span><span>普通用户</span><span>会员</span></div>
    <div class="help-extra__tr"><span>对象图片额度</span><span>每个对象最多 3 张</span><span>每个对象最多 6 张</span></div>
    <div class="help-extra__tr"><span>每日登录根号数</span><span>1 个</span><span>5 个</span></div>
    <div class="help-extra__tr"><span>主页封面</span><span>基础封面</span><span>自定义图片/视频封面</span></div>
    <div class="help-extra__tr"><span>头像框 / 挂件</span><span>不可自定义</span><span>可用装饰仓库与自定义上传</span></div>
    <div class="help-extra__tr"><span>会员见面礼</span><span>—</span><span>首次成为会员后，信箱收到 30 根号数，需认领</span></div>
  </div>
  <p class="help-extra__note">会员价格：7 元 = 30 天，16 元 = 90 天，28 元 = 180 天，53 元 = 365 天。按实付金额折算，多充先兑换最高档，零头按比例计算。</p>

  <h2>六、根号数与邀请码</h2>
  <ul>
    <li>新注册用户初始获得 20 根号数。</li>
    <li>每日登录、连续敬畏、活动与邮件都能获得根号数。</li>
    <li>邀请码由 L3 及以上用户或管理员发放；普通 L3/L4 消耗 4，L5/L6 消耗 2。</li>
    <li>管理员可以在站内邮件里附带根号数，收件人必须点“认领根号数”才到账。</li>
    <li>邀请码申请：注册页可以提交用户名、密码和申请理由；管理员在管理台通过后，账号会创建，随后用同一用户名和密码登录。</li>
  </ul>

  <h2>七、FX 排行榜晋升</h2>
  <ul>
    <li><strong>简单模式 · 天才交易员排行榜第 1 名</strong>：晋升列兵。</li>
    <li><strong>标准模式 · 天才交易员排行榜前 3 名</strong>：晋升上尉。</li>
    <li>排行榜只作为晋升依据，最终名单和发放由站长通过站内邮件通知。</li>
  </ul>

  <h2>八、装饰仓库</h2>
  <ul>
    <li>最高级管理员可以上传头像框和挂件到装饰仓库，仅限这两类素材。</li>
    <li>会员可以在设置里的头像框市场、挂件市场预览并使用。</li>
    <li>非透明头像框可以把图层放到头像下方，避免框中间底色挡住头像；上传前可以拖动、缩放和预览。</li>
  </ul>

  <h2>九、遇到问题怎么办</h2>
  <ul>
    <li>隐私、开盒、冒充、侵权内容优先通过举报或站内邮件联系管理员。</li>
    <li>帮助条目由管理员维护；文字帮助可添加、修改、删除，也可上传 PDF 附件。</li>
    <li>规则会更新；以帮助页最新内容为准。</li>
  </ul>
</section>`;function addHelpExtra(){if(location.pathname!=="/help")return;const s=document.querySelector(".help-page");if(!s||s.querySelector(".help-extra"))return;const a=document.createElement("div");a.innerHTML=CONTENT,s.appendChild(a.firstElementChild)}const observer=new MutationObserver(()=>addHelpExtra());observer.observe(document.getElementById("app")||document.body,{childList:!0,subtree:!0}),addHelpExtra();
