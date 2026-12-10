/* Local WebGL point clouds. One shared GPU context serves every visible tile. */
(() => {
  'use strict';
  const clone = x => JSON.parse(JSON.stringify(x));
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const norm = a => { const n = Math.hypot(...a) || 1; return a.map(x => x/n); };
  const sub = (a, b) => a.map((x, i) => x-b[i]);
  const quat = (a, b) => {
    const [x,y,z,w] = a, [X,Y,Z,W] = b;
    return [w*X+x*W+y*Z-z*Y, w*Y-x*Z+y*W+z*X, w*Z+x*Y-y*X+z*W, w*W-x*X-y*Y-z*Z];
  };
  const rotate = (q, v) => {
    const t = cross(q, v).map(x => 2*x), u = cross(q, t);
    return v.map((x, i) => x + q[3]*t[i] + u[i]);
  };
  const between = (a, b) => {
    const w = 1 + clamp(dot(a, b), -1, 1);
    return w < 1e-10 ? [...norm(cross(a, Math.abs(a[0]) < .9 ? [1,0,0] : [0,1,0])), 0]
      : norm([...cross(a, b), w]);
  };
  const trackball = (x, y, r) => {
    const radius = Math.max(1, Math.min(r.width, r.height)/2);
    const px = (x-r.left-r.width/2)/radius, py = (r.top+r.height/2-y)/radius, s = px*px+py*py;
    return norm([px, py, s <= .5 ? Math.sqrt(1-s) : .5/Math.sqrt(s)]);
  };
  const multiply = (a, b) => {
    const o = new Float32Array(16);
    for (let c=0; c<4; c++) for (let r=0; r<4; r++)
      o[c*4+r] = a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];
    return o;
  };
  const matrix = (camera, aspect, bounds) => {
    const right=rotate(camera.orientation,[1,0,0]), up=rotate(camera.orientation,[0,1,0]), back=rotate(camera.orientation,[0,0,1]);
    const eye=camera.target.map((x,i)=>x+camera.distance*back[i]);
    const view=new Float32Array([right[0],up[0],back[0],0,right[1],up[1],back[1],0,right[2],up[2],back[2],0,-dot(right,eye),-dot(up,eye),-dot(back,eye),1]);
    const f=1/Math.tan(camera.fov*Math.PI/360), near=Math.max(.00001,camera.distance/20000);
    const radius=Math.hypot(...sub(bounds.hi,bounds.lo))/2;
    const far=camera.distance+Math.hypot(...camera.target)+radius*5+10, nf=1/(near-far);
    const projection=new Float32Array([f/aspect,0,0,0,0,f,0,0,-(camera.shift_x||0),-(camera.shift_y||0),(far+near)*nf,-1,0,0,2*far*near*nf,0]);
    return multiply(projection,view);
  };

  const cache=new Map(), pending=new Map(), queue=[], surfaces=new Set();
  let inFlight=0, gpu=null;
  function release(data) {
    if (data.buffers && gpu) { gpu.gl.deleteBuffer(data.buffers.positions); gpu.gl.deleteBuffer(data.buffers.colors); data.buffers=null; }
  }
  function trim() {
    for (const [key,data] of cache) {
      if (cache.size <= 12) break;
      if (![...surfaces].some(s=>s.visible && s.data===data)) { release(data); cache.delete(key); }
    }
  }
  function pump() {
    while (inFlight < 3 && queue.length) {
      const item=queue.shift(); inFlight++;
      const script=document.createElement('script'); script.src=item.url; script.async=true;
      item.script=script;
      script.onerror=()=>finish(item.key,new Error('Point-cloud file could not be loaded.'));
      document.head.appendChild(script);
    }
  }
  function finish(key,error,data) {
    const task=pending.get(key); if(!task)return;
    pending.delete(key); task.script?.remove(); inFlight--;
    if (error) task.reject(error); else { cache.set(key,data); task.resolve(data); trim(); }
    pump();
  }
  window.LG_CLOUD_RECEIVE=async (key,payload) => {
    try {
      if (!pending.has(key)) return;
      if (typeof DecompressionStream==='undefined') throw Error('Please use a current browser with point-cloud decompression support.');
      const text=atob(payload.data), zipped=new Uint8Array(text.length);
      for(let i=0;i<text.length;i++)zipped[i]=text.charCodeAt(i);
      const stream=new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'));
      const raw=await new Response(stream).arrayBuffer();
      if(raw.byteLength!==payload.count*9)throw Error('Invalid point-cloud data length.');
      const source=new DataView(raw), positions=new Float32Array(payload.count*3), colors=new Uint8Array(payload.count*3);
      const span=payload.hi.map((x,i)=>x-payload.lo[i]);
      for(let i=0;i<payload.count;i++)for(let axis=0;axis<3;axis++) {
        positions[i*3+axis]=payload.lo[axis]+source.getUint16(i*9+axis*2,true)/65535*span[axis];
        colors[i*3+axis]=source.getUint8(i*9+6+axis);
      }
      delete payload.data;
      finish(key,null,{key,meta:payload,positions,colors,buffers:null});
    } catch(error) { finish(key,error); }
  };
  function load(id,level) {
    const key=id+':'+level;
    if(cache.has(key)) {const data=cache.get(key);cache.delete(key);cache.set(key,data);return Promise.resolve(data);}
    if(pending.has(key))return pending.get(key).promise;
    const url=window.LG_CLOUDS?.[id]?.[level];
    if(!url)return Promise.reject(Error('Point cloud is unavailable.'));
    const task={key,url}; task.promise=new Promise((resolve,reject)=>Object.assign(task,{resolve,reject}));
    pending.set(key,task);queue.push(task);pump();return task.promise;
  }
  function setup() {
    if(gpu)return gpu;
    const canvas=document.createElement('canvas');
    const gl=canvas.getContext('webgl',{alpha:true,antialias:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
    if(!gl)throw Error('WebGL is unavailable. Please enable hardware acceleration in your browser.');
    function shader(type,code){const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec3 aPosition;attribute vec3 aColor;uniform mat4 uMatrix;uniform float uSize;varying vec3 vColor;void main(){gl_Position=uMatrix*vec4(aPosition,1.0);gl_PointSize=uSize;vColor=aColor;}'));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 vColor;void main(){vec2 p=gl_PointCoord-vec2(.5);if(dot(p,p)>.25)discard;gl_FragColor=vec4(vColor,1.0);}'));
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
    gpu={canvas,gl,program,position:gl.getAttribLocation(program,'aPosition'),color:gl.getAttribLocation(program,'aColor'),matrix:gl.getUniformLocation(program,'uMatrix'),size:gl.getUniformLocation(program,'uSize'),draws:0,uploads:0,lastError:0};
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();gpu.lastError='context-lost';for(const s of surfaces)s.notify('error',Error('The 3D renderer was interrupted. Reload the page to continue.'));});
    canvas.addEventListener('webglcontextrestored',()=>{for(const data of cache.values())data.buffers=null;gpu=null;for(const s of surfaces){if(s.data)s.data.buffers=null;s.invalidate();}});
    return gpu;
  }
  function render(surface) {
    if(!surface.visible || !surface.data || !surface.camera || !surface.canvas.isConnected)return;
    const g=setup(), gl=g.gl, data=surface.data, rect=surface.canvas.getBoundingClientRect();
    const dpr=Math.min(devicePixelRatio||1,2), w=Math.max(1,Math.round(rect.width*dpr)), h=Math.max(1,Math.round(rect.height*dpr));
    if(!rect.width||!rect.height)return;
    if(g.canvas.width!==w||g.canvas.height!==h){g.canvas.width=w;g.canvas.height=h;}
    if(!data.buffers) {
      data.buffers={positions:gl.createBuffer(),colors:gl.createBuffer()};
      gl.bindBuffer(gl.ARRAY_BUFFER,data.buffers.positions);gl.bufferData(gl.ARRAY_BUFFER,data.positions,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,data.buffers.colors);gl.bufferData(gl.ARRAY_BUFFER,data.colors,gl.STATIC_DRAW);g.uploads++;
    }
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(g.program);
    gl.bindBuffer(gl.ARRAY_BUFFER,data.buffers.positions);gl.enableVertexAttribArray(g.position);gl.vertexAttribPointer(g.position,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,data.buffers.colors);gl.enableVertexAttribArray(g.color);gl.vertexAttribPointer(g.color,3,gl.UNSIGNED_BYTE,true,0,0);
    gl.uniformMatrix4fv(g.matrix,false,matrix(surface.camera,w/h,data.meta.bounds));
    gl.uniform1f(g.size,clamp(surface.pointSize*dpr*Math.sqrt(surface.initial.distance/surface.camera.distance),1,12*dpr));
    gl.drawArrays(gl.POINTS,0,data.meta.count);
    g.lastError=gl.getError();if(g.lastError)throw Error('3D rendering failed ('+g.lastError+').');
    const canvas=surface.canvas;if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);ctx.drawImage(g.canvas,0,0);g.draws++;
    canvas.dataset.ready='true';surface.frames++;
  }
  class Viewer {
    constructor(canvas,id,level='preview',onChange=null) {
      this.canvas=canvas;this.id=id;this.level=level;this.onChange=onChange;
      this.visible=false;this.data=null;this.camera=null;this.initial=null;this.pointSize=2;
      this.token=0;this.frames=0;this.pointers=new Map();this.framePending=false;
      this.abort=new AbortController();surfaces.add(this);canvas.lgViewer=this;
      canvas.tabIndex=0;
      const options={signal:this.abort.signal};
      canvas.addEventListener('contextmenu',e=>e.preventDefault(),options);
      canvas.addEventListener('pointerdown',e=>this.down(e),options);
      canvas.addEventListener('pointermove',e=>this.move(e),options);
      for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>this.up(e),options);
      canvas.addEventListener('wheel',e=>{if(!this.camera)return;e.preventDefault();this.zoom(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1));},{...options,passive:false});
      canvas.addEventListener('dblclick',e=>{e.preventDefault();this.recenter(e.clientX,e.clientY);},options);
      canvas.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='r'){e.preventDefault();this.reset();}if(e.key.toLowerCase()==='f'){e.preventDefault();this.fit();}if(e.key==='+'||e.key==='='){e.preventDefault();this.zoom(-120);}if(e.key==='-'){e.preventDefault();this.zoom(120);}},options);
      this.resize=new ResizeObserver(()=>this.invalidate());this.resize.observe(canvas);
      this.observer=new IntersectionObserver(items=>{for(const item of items){this.visible=item.isIntersecting;if(this.visible)this.activate();else{this.data=null;trim();}}},{rootMargin:'100px'});
      this.observer.observe(canvas);
    }
    notify(type,error=null){this.canvas.dataset.state=type;if(this.onChange)this.onChange(this,type,error);}
    async activate(){
      this.visible=true;const token=++this.token,id=this.id;this.notify('loading');
      try{const data=await load(id,this.level);if(token!==this.token||!this.visible||!this.canvas.isConnected)return;
        this.data=data;if(!this.camera){this.initial=clone(data.meta.initial);this.initial.orientation=norm(this.initial.orientation);this.camera=clone(this.initial);}
        this.notify('ready');this.invalidate();
      }catch(error){if(token===this.token)this.notify('error',error);}
    }
    setScene(id,level='detail'){this.token++;this.id=id;this.level=level;this.data=null;this.camera=null;this.canvas.dataset.ready='false';this.canvas.getContext('2d').clearRect(0,0,this.canvas.width,this.canvas.height);this.activate();}
    destroy(){this.token++;this.visible=false;this.data=null;this.abort.abort();this.observer.disconnect();this.resize.disconnect();surfaces.delete(this);delete this.canvas.lgViewer;trim();}
    invalidate(){if(this.framePending||!this.visible)return;this.framePending=true;requestAnimationFrame(()=>{this.framePending=false;try{render(this);}catch(error){this.notify('error',error);}});}
    reset(){if(!this.initial)return;this.camera=clone(this.initial);this.pointSize=2;this.pointers.clear();this.invalidate();this.notify('ready');}
    fit(){if(!this.data)return;const b=this.data.meta.bounds;this.camera.target=b.lo.map((x,i)=>(x+b.hi[i])/2);this.camera.distance=Math.hypot(...sub(b.hi,b.lo))/2/Math.sin(this.camera.fov*Math.PI/360)*1.12;this.camera.shift_x=0;this.camera.shift_y=0;this.invalidate();}
    zoom(delta){if(!this.camera)return;this.camera.distance=clamp(this.camera.distance*Math.exp(clamp(delta,-800,800)*.0015),.002,1000);this.invalidate();}
    pan(dx,dy){const c=this.camera,s=2*c.distance*Math.tan(c.fov*Math.PI/360)/Math.max(1,this.canvas.clientHeight),right=rotate(c.orientation,[1,0,0]),up=rotate(c.orientation,[0,1,0]);c.target=c.target.map((x,i)=>x-dx*s*right[i]+dy*s*up[i]);}
    down(e){if(!this.camera)return;e.preventDefault();this.canvas.focus({preventScroll:true});this.canvas.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button});}
    move(e){const previous=this.pointers.get(e.pointerId);if(!previous||!this.camera)return;e.preventDefault();
      const samples=e.getCoalescedEvents?.()||[];
      for(const sample of samples.length?samples:[e]) {
        const before=this.pointers.get(e.pointerId);if(!before)continue;
        const dx=sample.clientX-before.x,dy=sample.clientY-before.y;
        if(this.pointers.size>=2){const other=[...this.pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];if(other){const a=Math.hypot(before.x-other.x,before.y-other.y),b=Math.hypot(sample.clientX-other.x,sample.clientY-other.y);if(a>1&&b>1)this.camera.distance=clamp(this.camera.distance*a/b,.002,1000);this.pan(dx/2,dy/2);}}
        else if(before.button===1||e.shiftKey)this.pan(dx,dy);
        else if(before.button===2)this.zoom(dy*3);
        else if(dx||dy){const r=this.canvas.getBoundingClientRect();this.camera.orientation=norm(quat(this.camera.orientation,between(trackball(sample.clientX,sample.clientY,r),trackball(before.x,before.y,r))));}
        this.pointers.set(e.pointerId,{...before,x:sample.clientX,y:sample.clientY});
      }this.invalidate();
    }
    up(e){this.pointers.delete(e.pointerId);if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);}
    recenter(x,y){if(!this.data||!this.camera)return;const r=this.canvas.getBoundingClientRect(),m=matrix(this.camera,r.width/r.height,this.data.meta.bounds),p=this.data.positions;let best=24*24,index=-1;
      for(let i=0;i<p.length;i+=3){const X=p[i],Y=p[i+1],Z=p[i+2],w=m[3]*X+m[7]*Y+m[11]*Z+m[15];if(w<=0)continue;const u=((m[0]*X+m[4]*Y+m[8]*Z+m[12])/w+1)*r.width/2+r.left,v=(1-(m[1]*X+m[5]*Y+m[9]*Z+m[13])/w)*r.height/2+r.top,d=(u-x)**2+(v-y)**2;if(d<best){best=d;index=i;}}
      if(index>=0){this.camera.target=Array.from(p.subarray(index,index+3));this.camera.shift_x=0;this.camera.shift_y=0;this.invalidate();}
    }
    snapshot(){return{scene:this.id,level:this.level,visible:this.visible,count:this.data?.meta.count||0,camera:this.camera?clone(this.camera):null,frames:this.frames,ready:this.canvas.dataset.ready==='true'};}
  }
  async function download(id) {
    const data=await load(id,'detail'),count=data.meta.count,frame=data.meta.normalization;
    const header=new TextEncoder().encode('ply\nformat binary_little_endian 1.0\ncomment LG-MVSNet downsampled RGB reconstruction\nelement vertex '+count+'\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n');
    const bytes=new ArrayBuffer(count*15),view=new DataView(bytes);
    for(let i=0;i<count;i++)for(let a=0;a<3;a++){view.setFloat32(i*15+a*4,data.positions[i*3+a]*frame.scale+frame.center[a],true);view.setUint8(i*15+12+a,data.colors[i*3+a]);}
    const url=URL.createObjectURL(new Blob([header,bytes],{type:'application/octet-stream'})),a=document.createElement('a');
    a.href=url;a.download=id+'-downsampled.ply';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  window.LG3D={mount:(...args)=>new Viewer(...args),destroyWithin:root=>{for(const s of [...surfaces])if(root.contains(s.canvas))s.destroy();},download,
    debug:()=>({contextCount:gpu?1:0,lastGLError:gpu?.lastError||0,gpuUploads:gpu?.uploads||0,draws:gpu?.draws||0,cacheEntries:cache.size,pending:pending.size,surfaces:[...surfaces].map(s=>s.snapshot())})};
})();
