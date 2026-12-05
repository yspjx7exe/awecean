let delay=null,hard=null,overlay=null;function build(){const r=document.createElement("div");return r.className="route-starry",r.innerHTML=`<div class="starry-loader"><svg class="starry-svg" viewBox="0 0 360 360" aria-hidden="true">
      <g class="starry-bands">
        <circle class="starry-band starry-band--1" cx="180" cy="180" r="168" pathLength="100" stroke-dasharray="64 36" stroke-dashoffset="-12"/>
        <circle class="starry-band starry-band--2" cx="180" cy="180" r="142" pathLength="100" stroke-dasharray="38 62" stroke-dashoffset="-58"/>
        <circle class="starry-band starry-band--3" cx="180" cy="180" r="112" pathLength="100" stroke-dasharray="46 54" stroke-dashoffset="-24"/>
      </g>
      <circle class="starry-ring starry-ring--1" cx="180" cy="180" r="56" pathLength="100" stroke-dasharray="38 62" stroke-dashoffset="8"/>
      <circle class="starry-ring starry-ring--2" cx="180" cy="180" r="78" pathLength="100" stroke-dasharray="52 48" stroke-dashoffset="-22"/>
      <circle class="starry-ring starry-ring--3" cx="180" cy="180" r="99" pathLength="100" stroke-dasharray="44 56" stroke-dashoffset="-50"/>
      <circle class="starry-ring starry-ring--4" cx="180" cy="180" r="120" pathLength="100" stroke-dasharray="58 42" stroke-dashoffset="-4"/>
      <circle class="starry-ring starry-ring--5" cx="180" cy="180" r="139" pathLength="100" stroke-dasharray="30 70" stroke-dashoffset="-72"/>
      <circle class="starry-ring starry-ring--6" cx="180" cy="180" r="156" pathLength="100" stroke-dasharray="48 52" stroke-dashoffset="-34"/>
      <circle class="starry-ring starry-ring--7" cx="180" cy="180" r="171" pathLength="100" stroke-dasharray="36 64" stroke-dashoffset="-88"/>
    </svg><span class="starry-core"><img src="/assets/logo.png?v=3.0" alt="" /></span></div><span>正在抵达</span>`,r}function remove(){clearTimeout(delay),clearTimeout(hard),delay=null,hard=null,overlay?.remove(),overlay=null}function sync(){if(document.getElementById("route-progress")?.classList.contains("is-running")){if(overlay||delay)return;delay=setTimeout(()=>{delay=null,document.getElementById("route-progress")?.classList.contains("is-running")&&(overlay=build(),document.body.appendChild(overlay),hard=setTimeout(remove,5e3))},2500)}else remove()}const observer=new MutationObserver(sync);observer.observe(document.body,{childList:!0,subtree:!0,attributes:!0,attributeFilter:["class"]}),sync();
