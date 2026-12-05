import {api} from 'sdk';
export default async function(message){
 if(message.chat?.type!=='private'||message.from?.is_bot||!/^\/start(?:\s|$)/.test(message.text||''))return;
 await api.sendMessage({chat_id:message.chat.id,text:'YangiYil 2027 · Serverless lab 🎄'});
}
