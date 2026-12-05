import {table,integer} from 'sdk/db';
export const decorations=table('decorations',{userId:integer('user_id').primaryKey(),count:integer('count').notNull().default(0)});
