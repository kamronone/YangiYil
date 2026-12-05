import {db,EndpointError} from 'sdk';
import {eq,sql} from 'sdk/db';
import {decorations} from '../schema.js';
export default async function(input,ctx){
 const user=ctx.initData.user;
 if(!user||!Number.isSafeInteger(user.id)||user.id<=0)throw new EndpointError('Unauthorized');
 if(!input||!['read','decorate'].includes(input.action))throw new EndpointError('Invalid action');
 if(input.action==='read'){
  const row=await db.select().from(decorations).where(eq(decorations.userId,user.id)).get();
  return {count:row?.count??0};
 }
 const [row]=await db.insert(decorations).values({userId:user.id,count:1}).onConflictDoUpdate({
  target:decorations.userId,set:{count:sql`min(${decorations.count}+1,10)`}
 }).returning().run();
 return {count:row.count};
}
