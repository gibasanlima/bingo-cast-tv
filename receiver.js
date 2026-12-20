'use strict';
(function(){
  var q=function(id){return document.getElementById(id);};
  var previous=0, cells=[], priorBoard='', priorNames='', drumKey='', drumRound='', priorMix=false, recapKey='', currentLook=0;
  var tvStage=q('tvStage'), status=q('connection'), labels=document.querySelectorAll('.drum-label');
  var globe=window.BingoGlobe?window.BingoGlobe.create(labels):null;

  function applyTalking(speaking){
    tvStage.className='stage'+(speaking?' talking':'')+(tvStage.spinning?' spinning':'')+(tvStage.rolling?' rolling':'')+(tvStage.holding?' holding':'');
  }

  function renderRecap(s){
    var r=s.recap, panel=q('tvRecap');
    var show=r&&r.count===s.count&&r.count>=10&&r.count%10===0&&Array.isArray(r.balls)&&r.balls.length===5;
    panel.hidden=!show;
    if(!show){recapKey='';return;}
    var key=r.count+':'+JSON.stringify(r.balls);
    if(key===recapKey)return;
    recapKey=key;
    q('tvRecapTitle').textContent='Já saíram '+r.count+' bolas!';
    var list=q('recent');list.textContent='';
    r.balls.forEach(function(ball){
      var item=document.createElement('li');item.textContent=ball;list.appendChild(item);
    });
  }

  function render(s){
    if(!s||!Number.isInteger(s.size)||s.size<1||s.size>999||!Array.isArray(s.drawn))return;
    var look=Number.isInteger(s.look)&&s.look>=1&&s.look<=6?s.look:1;
    if(look!==currentLook){currentLook=look;tvStage.setAttribute('data-look',look);}
    tvStage.setAttribute('data-speaker',s.speaker==='m'?'m':'f');
    tvStage.spinning=s.spinning===true;
    tvStage.rolling=Number.isInteger(s.rolling)&&s.rolling>=1&&s.rolling<=s.size;
    tvStage.holding=!tvStage.spinning&&!tvStage.rolling&&!!s.lastN;
    q('travelNumber').textContent=(tvStage.rolling?s.rolling:s.lastN)||'';
    var round=s.size+':'+(s.mixRound||0);
    if(drumRound!==round||(!s.mixing&&!s.count&&priorMix)){
      drumRound=round;drumKey='';if(globe)globe.reset();
    }
    priorMix=s.mixing===true||s.count>0;
    var currentDrum=round+':'+s.drawn.join(',')+':'+s.rolling;
    if(currentDrum!==drumKey&&globe){
      drumKey=currentDrum;
      globe.setNumbers(s.size,s.drawn,s.rolling);
    }
    if(globe)globe.set(s.mixing===true&&!document.hidden);
    q('ball').textContent=tvStage.spinning||tvStage.rolling?'?':s.ball||'–';
    q('stageLabel').textContent=tvStage.spinning?'GIRANDO O GLOBO…':tvStage.rolling?'A BOLINHA ESTÁ CHEGANDO…':s.ball?'ÚLTIMA DEZENA':'PRONTO PARA SORTEAR';
    q('count').textContent=(s.count||0)+' de '+s.size+' chamadas';
    q('tvPrize').hidden=!s.prize;q('tvPrize').textContent=s.prize||'';
    q('near').hidden=!s.hint;q('near').textContent=s.hint||'';
    renderRecap(s);
    var winners=Array.isArray(s.names)?s.names:[];
    var winnerPrizes=Array.isArray(s.winnerPrizes)?s.winnerPrizes:[];
    q('winner').hidden=!s.result;
    q('winner').className=winners.length?'revealed'+(winners.length>1?' multiple':''):'';
    q('headline').textContent=s.result||'';
    q('winnerFx').className='party-screen'+(s.result&&winners.length&&s.party===true?' shown':'');
    var board=q('board');
    if(previous!==s.size){
      previous=s.size;cells=[];priorBoard='';board.textContent='';board.className=s.size>100?'dense':'';
      var all=document.createDocumentFragment();
      for(var i=1;i<=s.size;i++){
        var cell=document.createElement('li');cell.textContent=i;all.appendChild(cell);cells.push(cell);
      }
      board.appendChild(all);
    }
    var boardKey=s.drawn.join(',')+'-'+s.lastN;
    if(priorBoard!==boardKey){
      priorBoard=boardKey;
      var picked={};
      s.drawn.forEach(function(n){picked[n]=true;});
      cells.forEach(function(c,i){var n=i+1;c.className=n===s.lastN?'hit last':picked[n]?'hit':'';});
    }
    var namesKey=JSON.stringify([winners,winnerPrizes]);
    if(namesKey!==priorNames){
      priorNames=namesKey;
      var list=q('names');list.textContent='';
      winners.forEach(function(value,idx){
        if(typeof value!=='string')return;
        var li=document.createElement('li'), primary=document.createElement('strong'), sep=value.lastIndexOf(' · ');
        primary.className='winner-name';
        primary.textContent=sep<0?value:value.slice(0,sep);
        li.appendChild(primary);
        if(sep>=0){
          var card=document.createElement('span');
          card.className='winner-card';card.textContent='Cartela '+value.slice(sep+3);
          li.appendChild(card);
        }
        var prizeText=typeof winnerPrizes[idx]==='string'?winnerPrizes[idx]:'';
        if(prizeText){
          var prizeEl=document.createElement('span');
          prizeEl.className='winner-prize';prizeEl.textContent='Prêmio: '+prizeText;
          li.appendChild(prizeEl);
        }
        list.appendChild(li);
      });
    }
    applyTalking(s.talking===true);
    document.body.classList.toggle('hasWinner',!!s.result);
    fit();
  }
  function fit(){
    var sh=tvStage.querySelector('.show');if(!sh)return;
    var w=tvStage.clientWidth,h=tvStage.clientHeight;
    if(!w||!h)return;
    var sw=Math.min(w,h*1.8);
    sh.style.width=sw+'px';sh.style.height=(sw/1.8)+'px';
  }
  window.addEventListener('resize',fit);
  setInterval(fit,1500);

  var clip=null, parts={}, bgmVol=.8, bgmParts={}, bgmWant=false, lastSender=null, note='';
  function showNote(n){note=n;status.textContent='Ao vivo · Google Cast';}
  var voiceSrc=null;
  function getAC(){
    var AC=window.AudioContext||window.webkitAudioContext;
    if(!ac){t0=Date.now();ac=new AC();gain=ac.createGain();gain.connect(ac.destination);vgain=ac.createGain();vgain.connect(ac.destination);}
    return ac;
  }
  function stopClip(){
    parts={};
    if(voiceSrc){try{voiceSrc.stop();voiceSrc.disconnect();}catch(e){}voiceSrc=null;}
  }
  function assemble(store,d){
    if(!Number.isInteger(d.id)||!Number.isInteger(d.seq)||!Number.isInteger(d.total)||
       d.total<1||d.total>40||d.seq<0||d.seq>=d.total||typeof d.data!=='string')return;
    Object.keys(store).forEach(function(k){if(+k<d.id)delete store[k];});
    var p=store[d.id]||(store[d.id]={n:0,list:[]});
    if(p.list[d.seq]===undefined){p.list[d.seq]=d.data;p.n++;}
    if(store===bgmParts)showNote('música '+p.n+'/'+d.total);
    if(p.n<d.total)return null;
    delete store[d.id];
    try{
      var bin=atob(p.list.join('')), bytes=new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([bytes],{type:bytes[0]===0x52?'audio/wav':'audio/mpeg'}));
    }catch(e){return null;}
  }
  function receiveAudio(d){
    var url=assemble(parts,d);
    if(!url)return;
    fetch(url).then(function(r){return r.arrayBuffer();}).then(function(buf){
      URL.revokeObjectURL(url);getAC();
      ac.decodeAudioData(buf,function(b){
        if(voiceSrc){try{voiceSrc.stop();voiceSrc.disconnect();}catch(e){}voiceSrc=null;}
        if(ac.state==='suspended'){try{ac.resume();}catch(e){}}
        var src=ac.createBufferSource();src.buffer=b;src.connect(vgain);
        src.onended=function(){if(voiceSrc===src)voiceSrc=null;};
        voiceSrc=src;src.start(0);
      },function(){});
    }).catch(function(){});
  }
  var fxParts={};
  function receiveFx(d){
    var url=assemble(fxParts,d);
    if(!url)return;
    fetch(url).then(function(r){return r.arrayBuffer();}).then(function(buf){
      URL.revokeObjectURL(url);getAC();
      ac.decodeAudioData(buf,function(b){
        if(ac.state==='suspended'){try{ac.resume();}catch(e){}}
        var src=ac.createBufferSource();src.buffer=b;src.connect(vgain);src.start(0);
      },function(){});
    }).catch(function(){});
  }
  var t0=Date.now(), ac=null, gain=null, vgain=null, bgmSrc=null, bgmBuf=null;
  function receiveMusic(d){
    var url=assemble(bgmParts,d);
    if(!url)return;
    fetch(url).then(function(r){return r.arrayBuffer();}).then(function(buf){
      URL.revokeObjectURL(url);
      getAC();
      ac.decodeAudioData(buf,function(b){
        musicStop(true);bgmBuf=b;showNote('música recebida');
        try{ctx.sendCustomMessage(ns,lastSender||undefined,{kind:'musicReady'});}catch(e){showNote('sem resposta ao app');}
        if(bgmWant)musicPlay();
      },function(){showNote('música ERRO decodificar');});
    }).catch(function(){showNote('música ERRO leitura');});
  }
  function musicPlay(v){
    if(typeof v==='number'&&v>=0&&v<=1)bgmVol=v;
    bgmWant=true;
    if(!bgmBuf||!ac)return;
    gain.gain.value=bgmVol;
    if(ac.state==='suspended'){try{ac.resume();}catch(e){}}
    if(!bgmSrc){
      bgmSrc=ac.createBufferSource();bgmSrc.buffer=bgmBuf;bgmSrc.loop=true;bgmSrc.connect(gain);bgmSrc.start(0);
    }
  }
  function musicStop(keep){
    if(!keep)bgmWant=false;
    if(bgmSrc){try{bgmSrc.stop();bgmSrc.disconnect();}catch(e){}bgmSrc=null;}
  }

  var ns='urn:x-cast:br.com.gil.boradebingo.state', announced={};
  if(window.cast&&window.cast.framework){
    var ctx=window.cast.framework.CastReceiverContext.getInstance();
    var opt=new window.cast.framework.CastReceiverOptions();
    opt.disableIdleTimeout=true;
    opt.customNamespaces={};
    opt.customNamespaces[ns]=window.cast.framework.system.MessageType.JSON;
    ctx.addCustomMessageListener(ns,function(e){
      var data=e&&e.data;
      if(typeof data==='string'){try{data=JSON.parse(data);}catch(err){return;}}
      if(e&&e.senderId)lastSender=e.senderId;
      if(e&&e.senderId&&!announced[e.senderId]){
        announced[e.senderId]=true;
        try{ctx.sendCustomMessage(ns,e.senderId,{kind:'caps',audio:true});}catch(err){announced[e.senderId]=false;}
      }
      if(data&&data.kind==='audio'){receiveAudio(data);return;}
      if(data&&data.kind==='fx'){receiveFx(data);return;}
      if(data&&data.kind==='audioStop'){stopClip();return;}
      if(data&&data.kind==='music'){receiveMusic(data);return;}
      if(data&&data.kind==='musicPlay'){musicPlay(data.vol);return;}
      if(data&&data.kind==='musicStop'){musicStop(false);return;}
      if(!data||!Number.isInteger(data.size))return;
      render(data);
      if(bgmWant&&!bgmSrc)musicPlay();
      showNote(note);
    });
    ctx.start(opt);
  }
})();
