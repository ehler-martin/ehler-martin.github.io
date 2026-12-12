(() => {
  'use strict';
  const panel = document.getElementById('spectrogram-example');
  const math = document.getElementById('spectrogram-math');

  function reveal() {
    if (location.hash === '#spectrogram-example' || location.hash === '#spectrogram-math') {
      panel.open = true;
      math.open = location.hash === '#spectrogram-math';
    }
  }
  window.addEventListener('hashchange', reveal);
  reveal();

  // No signal processing until the student first opens this example.
  function onOpen() {
    if (!panel.open) return;
    panel.removeEventListener('toggle', onOpen);
    initialize();
  }
  panel.addEventListener('toggle', onOpen);
  onOpen();

  function initialize() {
    const root = document.getElementById('tone-windows');
    const find = sel => root.querySelector(sel);
    const stage = find('.tone-stage'), canvas = find('.tone-stage canvas'), axes = find('.tone-scales');
    const ctx = canvas.getContext('2d'), tip = find('.tone-tip'), play = find('[data-listen]');
    const caption = find('.tone-signal'), status = find('[data-status]'), warning = find('[data-warning]');
    const windows = Array.from(root.querySelectorAll('button[data-window]'));
    const shapes = Array.from(root.querySelectorAll('button[data-shape]'));
    const profile = find('.tone-profile');

    // One five-second signal for listening and analysis, sampled at 8192 Hz.
    const gaps = [80,40,20,10,5], refHz = 440, fs = 8192, duration = gaps.length;
    const N = 16384, hop = 64, T = Math.PI * 2, cols = duration*fs/hop;
    const bottomHz = 400, topHz = 560, rows = (topHz-bottomHz)*N/fs+1;
    const {PI,abs,cos,exp,log10,max,min,round} = Math;
    const volume = 0.075, clip = new Float32Array(fs * duration);
    for(let i=0;i<clip.length;i++) {
      const t = i/fs, edge = Math.min(1, i/96, (clip.length-1-i)/96);
      const envelope = .5-.5*Math.cos(Math.PI*edge);
      clip[i] = volume*envelope*(Math.sin(T*refHz*t)+Math.sin(T*(refHz+gaps[Math.floor(t)])*t));
    }

    // Bit reversal and twiddle factors are shared by all transforms.
    const rev = new Uint16Array(N), co = new Float64Array(N/2), si = new Float64Array(N/2);
    for(let i=1;i<N;i++) rev[i]=(rev[i>>1]>>1)|((i&1)*(N>>1));
    for(let j=0;j<N/2;j++) {
      co[j]=Math.cos(T*j/N);
      si[j]=-Math.sin(T*j/N);
    }

    // z = t/u. Both windows have unit height at the origin.
    function weight(shape,z) {
      if(shape==='Gaussian')return exp(-PI*z*z);
      return abs(z)<=.5 ? (1+cos(T*z))/2 : 0;
    }

    const cache = new Map();

    function spectrum(shape,ms) {
      const key=shape+ms;
      if(cache.has(key)) return cache.get(key);
      const win = new Float64Array(N);
      const re = new Float64Array(N), im = new Float64Array(N);
      const level = new Float32Array(cols*rows);
      let area=0;
      for(let j=-N/2;j<N/2;j++){
        const w=weight(shape,j*1000/(fs*ms))/fs;
        win[j+N/2]=w;
        area+=w;
      }
      // Measure power relative to one sinusoid of the same amplitude.
      const norm=1/(volume*area)**2;
      // Two real, centered STFT frames share a complex FFT. Outside the clip f is zero.
      for(let col=0;col<cols;col+=2) {
        const center=col*hop+hop/2;
        for(let j=-N/2;j<N/2;j++){
          const sample=center+j, k=rev[j&(N-1)], w=win[j+N/2];
          re[k]=(sample<0||sample>=clip.length)?0:clip[sample]*w;
          im[k]=(sample+hop<0||sample+hop>=clip.length)?0:clip[sample+hop]*w;
        }
        for(let h=1;h<N;h*=2) {
          const inc = N/(h*2);
          for(let offset=0;offset<N;offset+=2*h) {
            for(let k=offset,l=0;k<offset+h;k++,l+=inc) {
              const b=k+h, r=co[l]*re[b]-si[l]*im[b], m=si[l]*re[b]+co[l]*im[b];
              re[b]=re[k]-r; im[b]=im[k]-m;
              re[k]+=r; im[k]+=m;
            }
          }
        }
        for(let y=0;y<rows;y++) {
          // Z(k) ± conjugate(Z(-k)) gives twice each spectrum, up to phase.
          const k=topHz*N/fs-y, p=y*cols+col;
          const first=(re[k]+re[N-k])**2+(im[k]-im[N-k])**2;
          const second=(re[k]-re[N-k])**2+(im[k]+im[N-k])**2;
          level[p]=10*log10(max(1e-14,first*norm));
          level[p+1]=10*log10(max(1e-14,second*norm));
        }
      }
      cache.set(key,level);
      return level;
    }

    let ms=100, shape='Hann', levels, box, head, focus, sampler, pinned=false;
    let ac, playing=null, animation=0, starting=false;
    canvas.width=cols; canvas.height=rows;
    // The legend and the spectrogram share the same -54 to +6 dB colour scale.
    const ramp = find('.tone-ramp').getContext('2d');
    const gradient = ramp.createLinearGradient(0, 0, 256, 0);
    for (const [position, colour] of [
      [0, '#1b2032'], [.37, '#554980'], [.66, '#388ec0'],
      [.81, '#46bbab'], [.90, '#ffd45f'], [1, '#fff8da']
    ]) gradient.addColorStop(position, colour);
    ramp.fillStyle = gradient;
    ramp.fillRect(0, 0, 256, 1);
    const scale = ramp.getImageData(0, 0, 256, 1).data;


    function paint() {
      const image=ctx.createImageData(cols,rows), pixels=image.data;
      for(let i=0;i<levels.length;i++) {
        const j=4*max(0,min(255,round((levels[i]+54)*255/60)));
        const o=4*i;
        pixels[o]=scale[j];pixels[o+1]=scale[j+1];pixels[o+2]=scale[j+2];pixels[o+3]=255;
      }
      ctx.putImageData(image,0,0);
    }

    function svg(tag,attrs,value,target=axes) {
      const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
      if(value!==undefined) el.textContent=value;
      target.appendChild(el);
      return el;
    }

    function drawWindow() {
      const W=profile.clientWidth,H=profile.clientHeight;
      if(!W||!H)return;
      profile.setAttribute('viewBox','0 0 '+W+' '+H);
      profile.replaceChildren();
      const width=ms*(shape==='Hann' ? 0.5 : 2*Math.sqrt(Math.LN2/PI));
      const label='Width at half height · '+round(10*width)/10+' ms';
      profile.setAttribute('aria-label',shape+' window at scale '+ms+' ms. '+label+'. The dots mark equal weights of one half.');
      const put=(tag,attrs,txt)=>svg(tag,attrs,txt,profile);
      const text=(x,y,txt,attrs={})=>put('text',{x,y,'text-anchor':'middle','dominant-baseline':'middle',...attrs},txt);
      const x=60,y=26,w=W-x-20,h=H-y-46,base=y+h;
      const timePos=t=>x+w*(.5+t/800),heightPos=a=>base-3-a*(h-6);
      const mid=heightPos(.5), ink='var(--ink)', line='var(--accent)';
      text(W/2,8,label,{'font-weight':500});
      put('rect',{'data-chart-frame':'',x,y,width:w,height:h,fill:'none',stroke:'var(--line)'});
      for(const a of [0,.5,1]){
        text(x-8,heightPos(a),a===.5?'0.5':a,{'text-anchor':'end'});
        if(a===.5)put('line',{x1:x,x2:x+w,y1:mid,y2:mid,stroke:'var(--line)'});
      }
      for(const t of (w<250?[-400,0,400]:[-400,-200,0,200,400])){
        text(timePos(t),base+13,t<0?'−'+abs(t):t);
        put('line',{x1:timePos(t),x2:timePos(t),y1:base,y2:base+4,stroke:ink});
      }
      text(0,0,'Weight',{class:'axis-title','data-axis':'y',transform:'translate(13 '+(y+h/2)+') rotate(-90)'});
      text(x+w/2,H-9,'Time offset (ms)',{class:'axis-title','data-axis':'x'});
      const path=[];
      for(let j=0;j<=800;j++){
        const t=j-400;
        path.push((j?'L':'M')+timePos(t).toFixed(2)+' '+heightPos(weight(shape,t/ms)).toFixed(2));
      }
      const d=path.join(' ');
      put('path',{d:d+' L'+(x+w)+' '+heightPos(0)+' L'+x+' '+heightPos(0)+' Z',fill:line,'fill-opacity':.13});
      put('path',{d,fill:'none',stroke:line,'stroke-width':2,'stroke-linejoin':'round'});
      const left=timePos(-width/2),right=timePos(width/2);
      put('line',{x1:left,x2:right,y1:mid,y2:mid,stroke:ink,'stroke-width':1.5});
      for(const cx of [left,right])put('circle',{cx,cy:mid,r:2.6,fill:ink});
    }

    function clearPick() {
      pinned=false;tip.hidden=true;
      if(focus)focus.setAttribute('visibility','hidden');
    }

    function layout() {
      const W=stage.clientWidth,H=stage.clientHeight;
      if(!W||!H) return;
      clearPick();
      // Leave space for the frequency label to read left to right beside the ticks.
      const x=84,y=30,w=W-x-12,h=H-y-50;
      box={x,y,w,h};
      Object.assign(canvas.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      axes.setAttribute('viewBox','0 0 '+W+' '+H);
      axes.replaceChildren();
      const text=(x,y,val,extra={})=>svg('text',{x,y,'text-anchor':'middle','dominant-baseline':'middle',...extra},val);
      const light='var(--paper)';
      svg('rect',{'data-chart-frame':'',x,y,width:w,height:h,fill:'none',stroke:'var(--line)'});
      text(x-8,11,'Gap (Hz)',{'text-anchor':'end'});
      for(let i=0;i<gaps.length;i++){
        text(x+(i+.5)*w/5,11,gaps[i],{'data-gap':i});
        if(i)svg('line',{x1:x+i*w/5,x2:x+i*w/5,y1:y,y2:y+h,stroke:light,'stroke-opacity':.25});
      }
      for(let hz=bottomHz;hz<=topHz;hz+=20) {
        const yy=y+h*((topHz-hz)*N/fs+.5)/rows;
        text(x-8,yy,hz,{'text-anchor':'end'});
        svg('line',{x1:x-4,x2:x,y1:yy,y2:yy,stroke:'var(--ink)'});
      }
      const ticks=W<390?[0,2,4,5]:[0,1,2,3,4,5];
      for (const i of ticks){
        const xx=x+w*i/duration;
        text(xx,y+h+14,i);
        svg('line',{x1:xx,x2:xx,y1:y+h,y2:y+h+4,stroke:'var(--ink)'});
      }
      const axisTitle = (axis, symbol, unit, px, py) => {
        const title = text(px, py, undefined, {class:'axis-title', 'data-axis':axis});
        svg('tspan', {class:'axis-symbol'}, symbol, title);
        svg('tspan', {}, ' (' + unit + ')', title);
      };
      axisTitle('x', 'x', 'sec', x+w/2, H-11);
      axisTitle('y', 'ξ', 'Hz', 24, y+h/2);
      focus=svg('rect',{x,y,width:w/duration,height:h,fill:light,'fill-opacity':.09,visibility:'hidden'});
      head=svg('line',{x1:x,x2:x,y1:y,y2:y+h,stroke:light,'stroke-width':2,visibility:'hidden'});
      sampler=svg('rect',{x,y,width:w,height:h,fill:'transparent','data-chart-hit':''});
      sampler.addEventListener('pointermove',ev=>{if(!pinned&&ev.pointerType!=='touch')pick(ev);});
      sampler.addEventListener('pointerleave',()=>{if(!pinned)clearPick();});
      sampler.addEventListener('click',ev=>{
        const idx=pick(ev);
        if(pinned===String(idx))clearPick();else pinned=String(idx);
      });
    }

    function pick(ev) {
      const rect=stage.getBoundingClientRect();
      const px=ev.clientX-rect.left, py=ev.clientY-rect.top;
      const idx=Math.max(0,Math.min(4,Math.floor(5*(px-box.x)/box.w)));
      const gap=gaps[idx], center=box.x+(idx+.5)*box.w/5;
      focus.setAttribute('visibility','visible');focus.setAttribute('x',box.x+idx*box.w/5);
      tip.textContent=refHz+' + '+(refHz+gap)+' Hz · '+gap+' Hz apart';
      tip.hidden=false;
      tip.style.left=Math.max(1,Math.min(stage.clientWidth-tip.offsetWidth-1,center-tip.offsetWidth/2))+'px';
      tip.style.top=(py>box.y+box.h/2?box.y+8:box.y+box.h-tip.offsetHeight-8)+'px';
      return idx;
    }

    function updateView() {
      for (const b of windows)b.setAttribute('aria-pressed',String(Number(b.dataset.window)===ms));
      for (const b of shapes)b.setAttribute('aria-pressed',String(b.dataset.shape===shape));
      levels=spectrum(shape,ms);
      paint();
      drawWindow();
      const label=shape+' window at scale '+ms+' ms. Frequency gaps halve every second from 80 to 5 Hz.';
      status.textContent=label;
      axes.setAttribute('aria-label','Spectrogram. Horizontal axis: time x in seconds. Vertical axis: frequency ξ in hertz. '+label+' The lower tone stays at 440 Hz and the upper tone descends in steps.');
    }
    for(const b of windows)b.addEventListener('click',()=>{clearPick();ms=Number(b.dataset.window);updateView();});
    for(const b of shapes)b.addEventListener('click',()=>{clearPick();shape=b.dataset.shape;updateView();});
    const label=play.querySelector('span');
    const idleText=caption.textContent;

    function stopAudio() {
      cancelAnimationFrame(animation);
      if(playing){
        const old=playing;playing=null;
        old.source.onended=null;
        const t=ac.currentTime;
        old.gain.gain.setTargetAtTime(0,t,.006);
        old.source.stop(t+.04);
      }
      label.textContent='Play 5 seconds';
      caption.textContent=idleText;
      if(head)head.setAttribute('visibility','hidden');
    }

    function sweep() {
      if(!playing)return;
      const elapsed=Math.max(0,ac.currentTime-playing.time);
      if(elapsed>=duration){stopAudio();return;}
      const idx=Math.floor(elapsed);
      if(playing.idx!==idx){
        playing.idx=idx;
        caption.textContent='440 Hz + '+(refHz+gaps[idx])+' Hz · '+gaps[idx]+' Hz apart';
      }
      if(head){
        const pos=box.x+box.w*elapsed/duration;
        head.setAttribute('x1',pos);head.setAttribute('x2',pos);head.setAttribute('visibility','visible');
      }
      animation=requestAnimationFrame(sweep);
    }
    play.addEventListener('click',async()=>{
      if(playing){stopAudio();return;}
      if(starting)return;
      starting=true;clearPick();warning.hidden=true;
      try{
        if(!ac)ac=new (window.AudioContext||window.webkitAudioContext)();
        await ac.resume();
        if(!panel.open || document.hidden) return;
        const buffer=ac.createBuffer(1,clip.length,fs);
        buffer.getChannelData(0).set(clip);
        const source=ac.createBufferSource(), gain=ac.createGain();
        source.buffer=buffer;
        source.connect(gain);gain.connect(ac.destination);
        const time=ac.currentTime+.035;
        playing={source,gain,time,idx:-1};
        source.onended=()=>{if(playing&&playing.source===source)stopAudio();};
        source.start(time);label.textContent='Stop audio';sweep();
      }catch(err){
        playing=null;warning.hidden=false;warning.textContent='Audio unavailable. The spectrogram controls still work.';
      }finally{starting=false;}
    });
    panel.addEventListener('toggle', () => {
      if (!panel.open) stopAudio();
      else { layout(); drawWindow(); }
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stopAudio();});
    root.addEventListener('keydown',e=>{if(e.key==='Escape'){clearPick();if(playing)stopAudio();}});
    const ro = new ResizeObserver(() => {
      layout();
      drawWindow();
    });
    ro.observe(stage);
    ro.observe(profile);

    root.hidden = false;
    layout();
    updateView();
  }
})();
