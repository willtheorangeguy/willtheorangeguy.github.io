const models={};
function engine(name,precision){
  const {d,words,data}=models[name],v=words.length;
  const a=new Float32Array(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
  const input=v*d,hidden=input+3*d*d,bias=hidden+3*d*d;
  if(precision!=='FP32'){
    const max=precision==='INT8'?127:7;
    for(let row=0;row<bias;row+=d){
      let peak=1e-9;
      for(let i=0;i<d;i++)peak=Math.max(peak,Math.abs(a[row+i]));
      const scale=Math.fround(peak/max);
      for(let i=0;i<d;i++)a[row+i]=Math.round(a[row+i]/scale)*scale;
    }
  }
  const dict=new Map(words.map((w,i)=>[w,i]));
  function encode(s){
    const ids=[1];
    for(let p=0;p<s.length;){
      let end=Math.min(s.length,p+14);
      while(end>p&&!dict.has(s.slice(p,end)))end--;
      if(end===p)throw Error("Use printable English characters only.");
      ids.push(dict.get(s.slice(p,end)));p=end;
    }
    return ids;
  }
  const h=new Float32Array(d),y=h.slice();
  function dot(start,x,offset=0){
    let sum=0;
    for(let i=0;i<d;i++)sum+=a[start+i]*x[offset+i];
    return sum;
  }
  function step(id){
    const g=r=>dot(input+r*d,a,id*d)+a[bias+r],
      u=r=>dot(hidden+r*d,h)+a[bias+3*d+r],
      sigmoid=z=>1/(1+Math.exp(-z));
    for(let i=0;i<d;i++){
      const r=sigmoid(g(i)+u(i)),z=sigmoid(g(d+i)+u(d+i));
      y[i]=z*h[i]+(1-z)*Math.tanh(g(2*d+i)+r*u(2*d+i));
    }
    h.set(y);
  }
  function stream(prompt,temp,pen,seed){
    const ids=encode(prompt),start=ids.length;
    ids.forEach(step);
    return {ids,start,next(){
      const recent=new Set(ids.slice(-12)),top=[];
      for(let i=2;i<v;i++){
        let score=dot(i*d,h);
        if(i!==2&&recent.has(i))score=score>0?score/pen:score*pen;
        if(top.length===8&&score<=top[7].score)continue;
        top.push({id:i,score});top.sort((x,y)=>y.score-x.score);top.length=Math.min(top.length,8);
      }
      let id=top[0].id;
      if(temp>0){
        let sum=0;
        for(const t of top){sum+=Math.exp((t.score-top[0].score)/temp);t.sum=sum;}
        seed=(seed*25173+13849)&65535;
        id=top.find(t=>t.sum>sum*seed/65536).id;
      }
      if(id!==2){ids.push(id);step(id);}
      return id;
    }};
  }
  return {stream,words,params:a.length,d,v};
}
