const tg=window.Telegram?.WebApp, add=document.querySelector('#add'),count=document.querySelector('#count'),status=document.querySelector('#status');
async function call(action){
 add.disabled=true;
 try{
  if(!tg?.Serverless?.call)throw Error('Unavailable');
  const value=await tg.Serverless.call('tree',{action});
  if(!Number.isInteger(value.count)||value.count<0||value.count>10)throw Error('Invalid result');
  count.textContent=value.count+'/10';
  add.disabled=value.count>=10;
  status.textContent=value.count===10?'🎉':'';
 }catch{status.textContent='Serverless xizmati mavjud emas';}
}
add.addEventListener('click',()=>void call('decorate'));
tg?.ready();
void call('read');
