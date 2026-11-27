const text=v=>typeof v==='string'?v:'';
export function hash(value){let a=2166136261,b=5381;for(const c of value){a=Math.imul(a^c.charCodeAt(0),16777619);b=Math.imul(b,33)^c.charCodeAt(0);}return (a>>>0).toString(16)+(b>>>0).toString(16);}
export function cardId(card){if(!text(card.avatar))throw Error('角色卡缺少文件标识，请重新导入角色卡。');return 'st-'+hash(card.avatar);}
export function bindingOf(ctx){const chat=text(ctx.getCurrentChatId?.()||ctx.chatId);if(!chat||ctx.characterId==null&&ctx.groupId==null)throw Error('请先在酒馆打开一个角色聊天或群聊。');const owner=ctx.groupId!=null?'group:'+ctx.groupId:'card:'+text(ctx.characters?.[ctx.characterId]?.avatar);return owner+'\n'+chat;}
export function connectionOf(ctx){
 const chat=ctx.mainApi==='openai',settings=chat?(ctx.chatCompletionSettings||{}):(ctx.textCompletionSettings||{}),source=text(chat?settings.chat_completion_source:settings.type);
 const publicSettings=Object.fromEntries(Object.entries(settings).filter(([key])=>key.endsWith('_model')||['model','custom_url','reverse_proxy','api_server','server_urls'].includes(key)));
 const model=text(settings[source+'_model']||settings.model)||(ctx.onlineStatus&&ctx.onlineStatus!=='no_connection'&&ctx.onlineStatus!=='connected'?text(ctx.onlineStatus):'');
 return {model:model||'酒馆当前模型',signature:hash(JSON.stringify([ctx.mainApi,source,publicSettings,ctx.onlineStatus]))};
}
// Expand only the two identity macros locally, before native generation can substitute its active card.
export function cardText(value,name,user){return text(value).replace(/{{\s*(char|user)\s*}}/gi,(_,key)=>key.toLowerCase()==='char'?name:user);}
export function cardsOf(ctx){return (ctx.characters||[]).filter(c=>c?.avatar&&c.name).map(c=>({id:cardId(c),name:text(c.name).slice(0,80),avatar:c.avatar,img:'/thumbnail?type=avatar&file='+encodeURIComponent(c.avatar),description:cardText(c.description||c.data?.description,c.name,text(ctx.name1)||'我'),personality:cardText(c.personality||c.data?.personality,c.name,text(ctx.name1)||'我'),scenario:cardText(c.scenario||c.data?.scenario,c.name,text(ctx.name1)||'我'),examples:cardText(c.mes_example||c.data?.mes_example,c.name,text(ctx.name1)||'我')}));}
export function createHost(getContext){
 const listeners=new Set();let viewEpoch=0,visible=true,pending=false,nativeBusy=false,memoryProvider;
 const context=()=>{const c=getContext();if(!c||typeof c.generateRaw!=='function'||!c.accountStorage||!c.eventSource)throw Error('当前酒馆缺少扩展所需接口，请使用支持 getContext、generateRaw 和 accountStorage 的版本。');return c;};
 const ctx=context(),settingsKey='stellar-terminal-account-v1';let account=ctx.accountStorage.getItem(settingsKey);if(!account){account=crypto.randomUUID();ctx.accountStorage.setItem(settingsKey,account);}
 function snapshot(){const c=context(),connection=connectionOf(c),binding=bindingOf(c),cards=cardsOf(c),group=c.groupId!=null?c.groups?.find(g=>String(g.id)===String(c.groupId)):null;const members=group?new Set(group.members||[]):new Set([c.characters?.[c.characterId]?.avatar]);return {account,binding,connection,token:binding+'\n'+viewEpoch+'\n'+hash(JSON.stringify([cards,c.name1,c.powerUserSettings?.persona_description,[...members]]))+'\n'+connection.signature+'\n'+hash(JSON.stringify((c.chat||[]).map(m=>[m.mes,m.swipe_id,m.is_user,m.name]))),cards,currentIds:cards.filter(a=>members.has(a.avatar)).map(a=>a.id),player:{name:text(c.name1)||'我',description:text(c.powerUserSettings?.persona_description)},messages:(c.chat||[]).map((m,i)=>({id:'st-message-'+i,name:text(m.name),text:text(m.mes),user:!!m.is_user,system:!!m.is_system,swipe:m.swipe_id||0})),visible,connected:c.onlineStatus!=='no_connection',busy:pending||nativeBusy};}
 function assert(token){if(snapshot().token!==token)throw Object.assign(Error('酒馆聊天、消息分支或模型连接已改变，本次结果不再应用。'),{code:'ST_CONTEXT_CHANGED'});}
 function publish(){try{const s=snapshot();for(const fn of listeners)fn(s);}catch{for(const fn of listeners)fn(null);}refreshMemory();}
 function refreshMemory(){const c=context();let value='';try{const s=snapshot();value=memoryProvider?.(s)||'';}catch{}c.setExtensionPrompt?.('stellar-terminal',value,1,0,false,0);}
 const events=ctx.eventTypes||{};
 for(const name of ['CHAT_CHANGED','MESSAGE_RECEIVED','MESSAGE_SENT','MESSAGE_EDITED','MESSAGE_DELETED','MESSAGE_SWIPED','CHARACTER_EDITED','SETTINGS_UPDATED','CHAT_CREATED'])if(events[name])ctx.eventSource.on(events[name],publish);
 if(events.GENERATION_STARTED)ctx.eventSource.on(events.GENERATION_STARTED,()=>{nativeBusy=true;});
 for(const name of ['GENERATION_ENDED','GENERATION_STOPPED'])if(events[name])ctx.eventSource.on(events[name],()=>{nativeBusy=false;publish();});
 return {
 snapshot,assert,subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);},setVisible(value){if(visible&&!value)viewEpoch++;visible=value;publish();},close(){this.onClose?.();},
 setMemoryProvider(fn){memoryProvider=fn;refreshMemory();},refreshMemory,
 async generate(messages,token,signal){assert(token);signal?.throwIfAborted();if(pending||nativeBusy||(context().streamingProcessor&&!context().streamingProcessor.isFinished&&!context().streamingProcessor.isStopped))throw Error('酒馆正在生成，请等当前请求完成后再使用终端。');if(!snapshot().connected)throw Error('请先连接酒馆的模型 API。');pending=true;
  try{const result=await context().generateRaw({prompt:messages,trimNames:false});signal?.throwIfAborted();assert(token);if(typeof result!=='string'||!result.trim())throw Error('模型没有返回有效内容。');return result;}finally{pending=false;}
 }
 };
}
