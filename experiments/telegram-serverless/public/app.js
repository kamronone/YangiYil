const tg=window.Telegram?.WebApp,add=document.querySelector('#add'),count=document.querySelector('#count'),status=document.querySelector('#status');
function invoke(action){
 return new Promise((resolve,reject)=>{
  if(!tg?.Serverless?.call){reject(Error('Unavailable'));return}
  const timeout=setTimeout(()=>reject(Error('Timeout')),12000);
  try{tg.Serverless.call('tree',{action},(err,result)=>{
   clearTimeout(timeout);if(err)reject(Error('Endpoint failed'));else resolve(result)
  })}catch(e){clearTimeout(timeout);reject(e)}
 })
}
let busy=false,current=0;
async function call(action){
 if(busy)return;busy=true;add.disabled=true;
 try{
  const value=await invoke(action);
  if(!Number.isInteger(value?.count)||value.count<0||value.count>10)throw Error('Invalid result');
  current=value.count;count.textContent=current+'/10';
  status.textContent=current===10?'🎉':'';
 }catch{status.textContent='Serverless xizmati mavjud emas. Qayta oçing.'}
 finally{busy=false;add.disabled=current>=10||!tg?.Serverless?.call}
}
add.addEventListener('click',()=>void call('decorate'));
tg?.ready();
void call('read');
