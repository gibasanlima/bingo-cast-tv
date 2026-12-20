'use strict';
(function(root){
  var CX=100,CY=95,BOUND=53,MIN_LABEL_MS=125;
  var PALETTE=['#f8bc6a','#ff7f6e','#7fd6a0','#6fb7ff','#ffd95e','#c9a6ff','#ff9ecf','#5fd8d3','#ff9d3d'];
  function speed(a,min,max){
    var v=Math.sqrt(a.vx*a.vx+a.vy*a.vy);
    if(v>.0001&&(v<min||v>max)){var scale=(v<min?min:max)/v;a.vx*=scale;a.vy*=scale;}
  }
  function wall(a,onImpact){
    var x=a.x-CX,y=a.y-CY,dist=Math.sqrt(x*x+y*y),limit=BOUND-a.r;
    if(dist<=limit)return;
    var nx=x/dist,ny=y/dist,out=a.vx*nx+a.vy*ny;
    a.x=CX+nx*limit;a.y=CY+ny*limit;
    if(out>0){a.vx-=2*out*nx;a.vy-=2*out*ny;if(onImpact)onImpact(a);}
  }
  function step(balls,dt,rng,onImpact){
    if(!(dt>0))return;
    var d=Math.min(dt,.04),i,j;
    for(i=0;i<balls.length;i++){
      var a=balls[i];
      a.turn-=d;
      if(a.turn<=0){
        // A gentle, independent change in heading, like air tossing the ball.
        var theta=(rng()-.5)*1.45, c=Math.cos(theta),s=Math.sin(theta),oldX=a.vx;
        a.vx=oldX*c-a.vy*s;a.vy=oldX*s+a.vy*c;a.turn=.31+rng()*.58;
      }
      speed(a,36,105);
      a.x+=a.vx*d;a.y+=a.vy*d;wall(a,onImpact);
    }
    for(i=0;i<balls.length;i++)for(j=i+1;j<balls.length;j++){
      var b=balls[i],other=balls[j],dx=other.x-b.x,dy=other.y-b.y;
      var dist=Math.sqrt(dx*dx+dy*dy),target=b.r+other.r+.5;
      if(dist>=target)continue;
      var nx=dist>.001?dx/dist:1,ny=dist>.001?dy/dist:0;
      var move=(target-dist)*.51;
      b.x-=move*nx;b.y-=move*ny;other.x+=move*nx;other.y+=move*ny;
      var hit=(b.vx-other.vx)*nx+(b.vy-other.vy)*ny;
      if(hit>0){b.vx-=hit*nx;b.vy-=hit*ny;other.vx+=hit*nx;other.vy+=hit*ny;if(onImpact){onImpact(b);onImpact(other);}}
    }
    for(i=0;i<balls.length;i++)wall(balls[i],onImpact);
  }
  function advanceMixing(balls,elapsed,rng,onImpact){
    // Physical motion and label changes are visual only; the draw clock is separate.
    // TVs can run at 10-20 FPS; allow up to 0.2s per frame (sub-stepped at 0.02s) so speed matches the phone.
    var boosted=Math.min(elapsed,.2)*1.65;
    if(!(boosted>0))return;
    var slices=Math.ceil(boosted/.02);
    for(var i=0;i<slices;i++)step(balls,boosted/slices,rng,onImpact);
  }
  function labelsFor(old,size,drawn,rolling,count){
    var used={},remaining=[],shown={},result=[],open=[],i,n;
    for(i=0;i<drawn.length;i++)used[drawn[i]]=true;
    if(rolling)used[rolling]=true;
    for(i=0;i<count;i++){
      n=old[i];
      if(n>0&&n<=size&&!used[n]&&!shown[n]){result[i]=n;shown[n]=true;}
      else{result[i]=null;open.push(i);}
    }
    for(n=1;n<=size;n++)if(!used[n]&&!shown[n])remaining.push(n);
    var fills=Math.min(open.length,remaining.length);
    for(i=0;i<fills;i++)result[open[i]]=remaining[Math.floor(i*remaining.length/fills)];
    return result;
  }
  function impactLabels(current,size,drawn,rolling,impacts,rng){
    var result=current.slice(),used={},onScreen={},slots=[],changed=[],spares=[],i;
    for(i=0;i<drawn.length;i++)used[drawn[i]]=true;
    if(rolling)used[rolling]=true;
    for(i=0;i<current.length;i++)if(current[i]!=null){
      onScreen[current[i]]=true;
      slots.push(i);
      if(impacts[i])changed.push(i);
    }
    if(!changed.length)return current;
    for(i=1;i<=size;i++)if(!used[i]&&!onScreen[i])spares.push(i);
    if(spares.length){
      // Recycle the previous label as a spare, so each impacted slot can change
      // even when only one remaining number was not already shown.
      for(i=0;i<changed.length;i++){
        var k=changed[i],pick=Math.floor(rng()*spares.length);
        var previous=result[k];result[k]=spares[pick];spares[pick]=previous;
      }
    }else if(slots.length>1){
      if(changed.length===1){
        var partners=slots.filter(function(k){return k!==changed[0];});
        changed.push(partners[Math.floor(rng()*partners.length)]);
      }
      var shift=1+Math.floor(rng()*(changed.length-1));
      for(i=0;i<changed.length;i++)result[changed[i]]=current[changed[(i+shift)%changed.length]];
    }
    return result;
  }
  function create(nodes){
    var canAnimate=!!(root&&root.requestAnimationFrame&&root.cancelAnimationFrame);
    var reduced=root&&root.matchMedia?root.matchMedia('(prefers-reduced-motion: reduce)'):null;
    var balls=[],running=false,frame=0,previous=null,requested=false;
    var labels=[],size=0,drawn=[],rolling=null,lastChange=[];
    var rnd=Math.random;
    for(var i=0;i<nodes.length;i++){
      var g=nodes[i].parentNode, c=g.querySelector('circle');
      if(!c)continue;
      var x=Number(c.getAttribute('cx')),y=Number(c.getAttribute('cy')),r=Number(c.getAttribute('r'));
      var angle=(i*2.4)+(rnd()-.5)*.5,v=49+rnd()*37;
      balls.push({slot:i,g:g,x:x,y:y,ox:x,oy:y,r:r,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,turn:.18+rnd()*.7});
    }
    function applyLabels(updated){
      var old=labels;labels=updated;
      for(var j=0;j<nodes.length;j++){
        if(old[j]!==labels[j]||nodes[j].textContent!==String(labels[j]==null?'':labels[j])){
          nodes[j].parentNode.style.display=labels[j]==null?'none':'';
          if(labels[j]!=null){
            // Each time a ball changes number it also changes color.
            var body=nodes[j].parentNode.querySelector&&nodes[j].parentNode.querySelector('circle');
            if(body&&body.setAttribute)body.setAttribute('fill',PALETTE[(labels[j]+j*3)%PALETTE.length]);
          }
          nodes[j].textContent=labels[j]==null?'':labels[j];
        }
      }
    }
    function setNumbers(max,drawnNumbers,rollingNumber){
      size=max;drawn=drawnNumbers.slice();rolling=rollingNumber;
      applyLabels(labelsFor(labels,size,drawn,rolling,nodes.length));
    }
    function tick(now){
      frame=0;
      if(!running)return;
      if(previous!==null){
        var active=balls.filter(function(a){return a.g.style.display!=='none';});
        var impacts={},changed=false;
        advanceMixing(active,(now-previous)/1000,rnd,function(a){
          // Several solver contacts can belong to one visible bounce.
          if(lastChange[a.slot]===undefined||now-lastChange[a.slot]>=MIN_LABEL_MS){
            impacts[a.slot]=true;changed=true;
          }
        });
        if(changed){
          var updated=impactLabels(labels,size,drawn,rolling,impacts,rnd);
          for(var j=0;j<updated.length;j++)if(updated[j]!==labels[j])lastChange[j]=now;
          applyLabels(updated);
        }
        for(var i=0;i<active.length;i++){
          var a=active[i];
          a.g.setAttribute('transform','translate('+(a.x-a.ox).toFixed(2)+' '+(a.y-a.oy).toFixed(2)+')');
        }
      }
      previous=now;frame=root.requestAnimationFrame(tick);
    }
    function set(value){
      requested=!!value;
      var active=canAnimate&&requested&&!(reduced&&reduced.matches)&&balls.length>0;
      if(running===active)return;
      running=active;previous=null;
      if(frame){root.cancelAnimationFrame(frame);frame=0;}
      if(running)frame=root.requestAnimationFrame(tick);
    }
    function reset(){
      previous=null;labels=[];lastChange=[];

      for(var i=0;i<balls.length;i++){
        var a=balls[i];a.x=a.ox;a.y=a.oy;a.g.removeAttribute('transform');
      }
    }
    if(reduced&&reduced.addEventListener)reduced.addEventListener('change',function(){set(requested);});
    return {set:set,reset:reset,setNumbers:setNumbers};
  }
  var api={create:create,step:step,advanceMixing:advanceMixing,labelsFor:labelsFor,impactLabels:impactLabels};
  if(typeof module!=='undefined')module.exports=api;
  if(root)root.BingoGlobe=api;
})(typeof window!=='undefined'?window:null);
