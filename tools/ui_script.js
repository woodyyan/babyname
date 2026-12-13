(function(){
  const E=window.NAME_ENGINE, D=window.HANZI_DATA, SR=window.SURNAME_READING;
  const KEY='shiming-mvp-v1';
  const DEF={surname:'林',pool:window.SEED_POOL.slice(),
    weights:{sound:25,shape:12,sense:22,classic:16,rare:10,homophone:15},
    taboo:'',single:false,strict:false,limit:20,sortKey:'total',sortDesc:true,page:1,
    liked:[],rejected:[],surnameReading:null};
  let S=load(), CACHE=null, SHOWN=[], PAGES=1, SEL=null;
  function load(){
    try{
      const o=JSON.parse(localStorage.getItem(KEY)||'{}');
      return Object.assign({},DEF,o,{
        pool:(Array.isArray(o.pool)?o.pool:DEF.pool).slice(),
        weights:Object.assign({},DEF.weights,o.weights||{}),
        liked:(o.liked||[]).slice(), rejected:(o.rejected||[]).slice()
      });
    }catch(e){ return JSON.parse(JSON.stringify(DEF)); }
  }
  function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }
  const $=id=>document.getElementById(id);
  const MOBILE=window.matchMedia('(max-width:1080px)');
  function openSheet(){ if(!MOBILE.matches) return; document.body.classList.add('sheet-open'); const d=$('detail'); if(d) d.scrollTop=0; }
  function closeSheet(){ document.body.classList.remove('sheet-open'); }
  function toast(t){ const e=$('toast'); e.textContent=t; e.classList.add('show'); clearTimeout(e._t); e._t=setTimeout(()=>e.classList.remove('show'),1400); }

  function surnameInfo(){
    const chars=Array.from((S.surname||'').replace(/[^\p{Script=Han}]/gu,'')).slice(0,2);
    if(!chars.length) return null;
    const last=chars[chars.length-1], d=D[last], ov=SR[last];
    const base=S.surnameReading||(ov?ov.slice(0,4):(d?d.slice(0,4):['',0,'','']));
    return {chars:chars,last:last,base:base,poly:ov?(ov[4]||[]):[],ov:ov};
  }

  function renderControls(){
    $('surname').value=S.surname;
    const si=surnameInfo();
    $('surnameBig').textContent=si?si.chars.join(''):'—';
    $('surnameBig').className='surname-big'+(si?'':' empty');
    if(si){
      let t='姓氏读音 '+E.toneMark(si.base[0],si.base[1])+(si.chars.length>1?'（按末字连读）':'');
      if(si.poly.length>1) t+=' · <button id="cycleReading">切换读音</button>';
      if(!si.base[0]) t='该姓氏未收录读音，音律维度按中性计';
      $('reading').innerHTML=t;
      const b=$('cycleReading');
      if(b) b.onclick=()=>{
        const I=['zh','ch','sh','b','p','m','f','d','t','n','l','g','k','h','j','q','x','r','z','c','s'];
        const cand=[si.ov.slice(0,4)].concat(si.poly.map(p=>{ const pl=p[0]; let ini='',fin=pl; for(const z of I) if(pl.startsWith(z)){ini=z;fin=pl.slice(z.length);break;} return [pl,p[1],ini,fin]; }));
        const seen=new Set(), all=[];
        for(const x of cand){ const k=x[0]+x[1]; if(!seen.has(k)){ seen.add(k); all.push(x); } }
        if(all.length<2) return;
        const idx=all.findIndex(x=>x[0]===si.base[0]&&x[1]===si.base[1]);
        S.surnameReading=all[(idx+1+all.length)%all.length]||null;
        save(); renderAll();
      };
    } else $('reading').textContent='';

    $('pool').innerHTML=S.pool.map(c=>'<span class="chip'+(D[c]?'':' unknown')+'" title="'+(D[c]?'':'未收录读音 · 音形义按中性计')+'">'+c+'<button data-del="'+c+'" aria-label="删除">×</button></span>').join('');
    $('poolCount').textContent=S.pool.length+' 字';
    $('taboo').value=S.taboo; $('single').checked=S.single; $('strict').checked=S.strict;
    $('limit').value=String(S.limit); $('sortKey').value=S.sortKey; $('sortDir').value=S.sortDesc?'desc':'asc';
    $('weights').innerHTML=E.DIMS.map(([k,n])=>'<div class="wrow"><label>'+n+'</label><input type="range" min="0" max="40" value="'+S.weights[k]+'" data-w="'+k+'"><output>'+S.weights[k]+'</output></div>').join('');
    const n=S.liked.length, r=S.rejected.length;
    $('fbNote').innerHTML = n>=2
      ? '已根据 <b>'+n+'</b> 个喜欢样本反推权重并重新排序；淘汰 <b>'+r+'</b> 个。继续点「喜欢」会持续收敛。'
      : '点候选行上的「喜欢」，系统会用你选中的特征反推权重并重新排序。'+(r?'已淘汰 '+r+' 个。':'');
  }

  function compute(){
    const si=surnameInfo();
    const taboo=Array.from((S.taboo||'').replace(/[^\p{Script=Han}]/gu,''));
    const cfg={surname:S.surname,pool:S.pool,weights:S.weights,taboo:taboo,
      includeSingle:S.single,strict:S.strict,limit:99999,sortKey:S.sortKey,sortDesc:S.sortDesc,
      rejected:S.rejected,surnameReading:si?si.base:null};
    const prelim=E.generate(cfg);
    const lr=E.learn(S.weights,S.liked.map(n=>prelim.rows.find(r=>r.full===n)).filter(Boolean),prelim.rows);
    cfg.weights=lr.weights;
    const res=E.generate(cfg);
    CACHE=res;
    return {res:res,learned:lr.changed,n:lr.n};
  }

  function pagerHTML(pages,total){
    const at1=S.page<=1, atEnd=S.page>=pages;
    return '<button class="btn" data-page="first" '+(at1?'disabled':'')+'>«</button>'+
      '<button class="btn" data-page="prev" '+(at1?'disabled':'')+'>‹</button>'+
      '<span class="info">第 <input type="number" class="jump" min="1" max="'+pages+'" value="'+S.page+'"> / '+pages+' 页 · 共 '+total.toLocaleString()+' 条</span>'+
      '<button class="btn" data-page="next" '+(atEnd?'disabled':'')+'>›</button>'+
      '<button class="btn" data-page="last" '+(atEnd?'disabled':'')+'>»</button>';
  }
  function goPage(p,pages){
    S.page=Math.max(1,Math.min(pages,Number(p)||1)); save(); renderAll(true);
    const el=$('cards'); if(el&&el.scrollIntoView){ try{ el.scrollIntoView({block:'nearest'}); }catch(e){} }
  }

  function sparkHTML(r){
    return E.DIMS.map(([k,n])=>'<i style="--h:'+Math.max(3,Math.round(r.dims[k]*0.22))+'px" title="'+n+' '+Math.round(r.dims[k])+'"></i>').join('');
  }
  function rowHTML(r,idx){
    const liked=S.liked.indexOf(r.full)>=0, sel=SEL===r.full;
    const bd=[];
    if(r.sameSentence) bd.push('<span class="bdg g">同出一句</span>');
    if(r.quotes.length) bd.push('<span class="bdg b">典 '+r.quotes.length+'</span>');
    if(r.unknown.length) bd.push('<span class="bdg a">未收录</span>');
    if(liked) bd.push('<span class="bdg b">♥</span>');
    return '<div class="row'+(sel?' sel':'')+'" data-row="'+r.full+'">'+
      '<div class="rank">'+String(idx+1).padStart(2,'0')+'</div>'+
      '<div class="nm"><div class="name"><span class="sn">'+r.sn+'</span>'+r.given+'</div><div class="py">'+r.py+'</div></div>'+
      '<div class="spark">'+sparkHTML(r)+'</div>'+
      '<div class="badges">'+bd.join('')+'</div>'+
      '<div class="sc">'+r.total.toFixed(1)+'</div>'+
      '<div class="rowacts">'+
        '<button class="iconbtn" data-copy="'+r.full+'" title="复制">⧉</button>'+
        '<button class="iconbtn'+(liked?' on':'')+'" data-like="'+r.full+'" title="喜欢">'+(liked?'♥':'♡')+'</button>'+
        '<button class="iconbtn" data-reject="'+r.full+'" title="淘汰">×</button>'+
      '</div></div>';
  }

  function radarSVG(dims){
    const cx=115,cy=103,R=66,n=6;
    const keys=['sound','shape','sense','classic','rare','homophone'];
    const names=['音','形','义','典','重','谐'];
    const pt=(i,r)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [cx+r*Math.cos(a),cy+r*Math.sin(a)];};
    let g='';
    for(const f of [0.34,0.67,1]){
      g+='<polygon points="'+keys.map((_,i)=>pt(i,R*f).map(v=>v.toFixed(1)).join(',')).join(' ')+'" fill="none" stroke="var(--line)" stroke-width="0.8"/>';
    }
    for(let i=0;i<n;i++){const p=pt(i,R);g+='<line x1="'+cx+'" y1="'+cy+'" x2="'+p[0].toFixed(1)+'" y2="'+p[1].toFixed(1)+'" stroke="var(--line2)" stroke-width="0.8"/>';}
    const dp=keys.map((k,i)=>pt(i,R*Math.max(0.04,dims[k]/100)).map(v=>v.toFixed(1)).join(',')).join(' ');
    g+='<polygon points="'+dp+'" fill="var(--jade)" fill-opacity="0.14" stroke="var(--jade)" stroke-width="1.6" stroke-linejoin="round"/>';
    keys.forEach((k,i)=>{const p=pt(i,R*Math.max(0.04,dims[k]/100));g+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="2.1" fill="var(--jade)"/>';});
    names.forEach((nm,i)=>{const p=pt(i,R+17);g+='<text x="'+p[0].toFixed(1)+'" y="'+p[1].toFixed(1)+'" text-anchor="middle" dominant-baseline="central" font-size="11" fill="var(--ink3)">'+nm+'</text>';});
    return '<svg class="radar" viewBox="0 0 230 206" role="img" aria-label="六维评分雷达图">'+g+'</svg>';
  }

  function renderDetail(){
    const r=SHOWN.find(x=>x.full===SEL)||SHOWN[0];
    if(!r){ $('detailBody').innerHTML='<div class="dsec" style="border:none;text-align:center;color:var(--ink3);font-size:12px;padding:40px 0">暂无候选可聚焦</div>'; return; }
    const idx=CACHE?CACHE.rows.findIndex(x=>x.full===r.full):0;
    const liked=S.liked.indexOf(r.full)>=0;
    const quotes=r.quotes.slice(0,2).map(q=>'<div class="quote'+(r.sameSentence?' same':'')+'">「'+q.q+'」<span class="src">'+q.b+'</span></div>').join('');
    const tags=[];
    if(r.sameSentence) tags.push('<span class="tag good">同出一句</span>');
    if(r.notes.length) tags.push('<span class="tag">'+r.notes.join(' · ')+'</span>');
    if(r.why.length) tags.push('<span class="tag">'+[...new Set(r.why)].slice(0,2).join(' · ')+'</span>');
    if(r.unknown.length) tags.push('<span class="tag warn">'+r.unknown.join('')+' 未收录读音 · 音形义按中性计</span>');
    const dt=E.DIMS.map(([k,n])=>'<div class="dtrow"><span>'+n+'</span><div class="track"><div class="fill" style="width:'+r.dims[k]+'%"></div></div><em>'+Math.round(r.dims[k])+'</em></div>').join('');
    $('detailBody').innerHTML=
      '<div class="dhead"><span class="eyebrow">聚焦详情</span><span class="eyebrow num">NO. '+String(idx+1).padStart(2,'0')+'</span><button class="dclose" id="detailClose" aria-label="关闭详情">×</button></div>'+
      '<div class="bigname"><span class="sn">'+r.sn+'</span>'+r.given+'</div>'+
      '<div class="bigpy">'+r.py+'</div>'+
      '<div class="dscore"><b>'+r.total.toFixed(1)+'</b><span>综合分 · 六维加权</span></div>'+
      radarSVG(r.dims)+'<div class="dtable">'+dt+'</div>'+
      (quotes?'<div class="dsec"><div class="eyebrow">诗文出处</div>'+quotes+'</div>':'')+
      (tags.length?'<div class="dsec"><div class="eyebrow">判读依据</div><div class="tags">'+tags.join('')+'</div></div>':'')+
      '<div class="dacts"><button class="btn" data-copy="'+r.full+'">复制</button>'+
      '<button class="btn'+(liked?' on':'')+'" data-like="'+r.full+'">'+(liked?'♥ 已喜欢':'♡ 喜欢')+'</button>'+
      '<button class="btn" data-reject="'+r.full+'">淘汰</button></div>';
    const body=$('detailBody'); body.classList.remove('fadein'); void body.offsetWidth; body.classList.add('fadein');
  }

  function selectRow(full,open){
    SEL=full;
    [...document.querySelectorAll('[data-row]')].forEach(x=>x.classList.toggle('sel',x.dataset.row===full));
    renderDetail();
    if(open) openSheet();
  }

  function renderAll(sideOnly){
    if(!sideOnly) renderControls();
    const out=compute(), res=out.res, st=res.stats, total=res.rows.length, size=S.limit;
    PAGES=Math.max(1,Math.ceil(total/size));
    S.page=Math.max(1,Math.min(PAGES,S.page));
    const start=(S.page-1)*size;
    SHOWN=res.rows.slice(start,start+size);
    if(!SHOWN.some(x=>x.full===SEL)) SEL=SHOWN.length?SHOWN[0].full:null;
    $('kPool').textContent=st.poolSize; $('kCombos').textContent=st.combos.toLocaleString();
    $('kScored').textContent=st.scored.toLocaleString(); $('kShown').textContent=SHOWN.length;
    const f=[['字池',st.poolSize],['可用',st.usableSize],['组合',st.combos],['有效候选',st.afterFilter],['本页',SHOWN.length]];
    const widths=[100,88,76,64,52];
    $('funnel').innerHTML=f.map((x,i)=>'<div class="fbar" style="--w:'+widths[i]+'%;--idx:'+i+'"><div class="fillbar"></div><span class="fn">'+x[0]+'</span><span class="fv">'+Number(x[1]).toLocaleString()+'</span></div>').join('');
    const kn=E.DIMS.filter(([k])=>k===S.sortKey).map(([,n])=>n)[0];
    $('barMeta').textContent='第 '+(SHOWN.length?start+1:0)+'–'+(start+SHOWN.length)+' 条 / 共 '+total.toLocaleString()+' 条 · 按'+
      (S.sortKey==='total'?'六维加权综合分':kn+' 维度')+(S.sortDesc?'从高到低':'从低到高')+
      (out.learned?' · 权重已按 '+out.n+' 次喜欢自适应':'');
    $('pagerTop').innerHTML=total?pagerHTML(PAGES,total):'';
    $('pagerBottom').innerHTML=total?pagerHTML(PAGES,total):'';
    $('empty').style.display=SHOWN.length?'none':'block';
    $('cards').innerHTML=SHOWN.map((r,j)=>rowHTML(r,start+j)).join('');
    renderDetail();
  }

  function copyName(n){
    const r=CACHE.rows.find(x=>x.full===n); if(!r) return;
    const txt=r.full+'（'+r.py+'）'+(r.quotes.length?'\n'+r.quotes.map(q=>'「'+q.q+'」'+q.b).join('\n'):'');
    const ta=document.createElement('textarea'); ta.value=txt; document.body.appendChild(ta); ta.select();
    try{ document.execCommand('copy'); toast('已复制 '+r.full); }catch(e){ toast('复制失败，请手动选择'); }
    document.body.removeChild(ta);
  }
  function toggleLike(n){
    const i=S.liked.indexOf(n);
    if(i>=0) S.liked.splice(i,1); else { S.liked.push(n); S.rejected=S.rejected.filter(x=>x!==n); }
    save(); renderAll();
  }
  function reject(n){
    if(S.rejected.indexOf(n)<0) S.rejected.push(n);
    S.liked=S.liked.filter(x=>x!==n);
    if(SEL===n) SEL=null;
    save(); renderAll();
  }

  document.addEventListener('click',e=>{
    const T=(e.target&&e.target.closest)?e.target:null; if(!T) return;
    if(T.id==='sheetMask'||T.id==='detailClose'){ closeSheet(); return; }
    const cp=T.closest('[data-copy]'); if(cp){ copyName(cp.dataset.copy); return; }
    const lk=T.closest('[data-like]'); if(lk){ toggleLike(lk.dataset.like); return; }
    const rj=T.closest('[data-reject]'); if(rj){ reject(rj.dataset.reject); return; }
    const del=T.closest('[data-del]'); if(del){ S.pool=S.pool.filter(x=>x!==del.dataset.del); S.page=1; save(); renderAll(); return; }
    const pg=T.closest('[data-page]'); if(pg){ const a=pg.dataset.page; goPage(a==='first'?1:a==='last'?PAGES:a==='prev'?S.page-1:S.page+1,PAGES); return; }
    const row=T.closest('[data-row]'); if(row){ selectRow(row.dataset.row,true); return; }
    if(T.id==='addBtn') addChar();
    if(T.id==='resetBtn'){ closeSheet(); S=JSON.parse(JSON.stringify(DEF)); SEL=null; save(); renderAll(); toast('已恢复默认字池与权重'); }
  });
  function addChar(){
    const v=Array.from(($('newChar').value||'').replace(/[^\p{Script=Han}]/gu,''))[0]||'';
    if(!v){ toast('请输入一个汉字'); return; }
    if(S.pool.indexOf(v)>=0){ toast('字池里已有 '+v); return; }
    S.pool.push(v); $('newChar').value=''; S.page=1; save(); renderAll();
    toast(D[v]?'已添加 '+v:'已添加 '+v+'（读音未收录，相关维度按中性计）');
  }
  let tmr;
  function onChange(fn){ return e=>{ fn(e); S.page=1; save(); clearTimeout(tmr); tmr=setTimeout(()=>renderAll(),160); }; }
  $('surname').addEventListener('input',onChange(e=>{ S.surname=e.target.value; S.surnameReading=null; }));
  $('taboo').addEventListener('input',onChange(e=>{ S.taboo=e.target.value; }));
  $('single').addEventListener('change',e=>{ S.single=e.target.checked; S.page=1; save(); renderAll(); });
  $('strict').addEventListener('change',e=>{ S.strict=e.target.checked; S.page=1; save(); renderAll(); });
  $('limit').addEventListener('change',e=>{ S.limit=Number(e.target.value); S.page=1; save(); renderAll(); });
  $('sortKey').addEventListener('change',e=>{ S.sortKey=e.target.value; S.page=1; save(); renderAll(); });
  $('sortDir').addEventListener('change',e=>{ S.sortDesc=e.target.value==='desc'; S.page=1; save(); renderAll(); });
  $('weights').addEventListener('input',e=>{
    const inp=(e.target&&e.target.closest)?e.target.closest('[data-w]'):null; if(!inp) return;
    S.weights[inp.dataset.w]=Number(inp.value);
    inp.nextElementSibling.textContent=inp.value;
    S.page=1; save(); clearTimeout(tmr); tmr=setTimeout(()=>renderAll(true),120);
  });
  document.addEventListener('change',e=>{
    const T=(e.target&&e.target.closest)?e.target:null; if(!T) return;
    const j=T.closest('.pager .jump');
    if(j){ goPage(j.value,PAGES); }
  });
  window.addEventListener('resize',()=>{ if(!MOBILE.matches) closeSheet(); });
  document.addEventListener('keydown',e=>{
    const T=(e.target&&e.target.closest)?e.target:null;
    if(e.key==='Escape'&&document.body.classList.contains('sheet-open')){ e.preventDefault(); closeSheet(); return; }
    if(T&&T.closest('.pager .jump')&&e.key==='Enter'){ e.preventDefault(); goPage(T.value,PAGES); return; }
    const ae=document.activeElement;
    if(ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName||'')) return;
    if(e.key==='ArrowRight'){ e.preventDefault(); goPage(S.page+1,PAGES); }
    else if(e.key==='ArrowLeft'){ e.preventDefault(); goPage(S.page-1,PAGES); }
    else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      const rows=[...document.querySelectorAll('[data-row]')];
      if(!rows.length) return;
      const i=rows.findIndex(x=>x.dataset.row===SEL);
      const j=e.key==='ArrowDown'?Math.min(rows.length-1,i+1):Math.max(0,i-1);
      selectRow(rows[j].dataset.row,true);
      if(rows[j].scrollIntoView&&!MOBILE.matches){ try{ rows[j].scrollIntoView({block:'nearest'}); }catch(err){} }
      e.preventDefault();
    }
  });
  renderAll();
})();
