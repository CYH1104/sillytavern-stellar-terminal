import {createHost} from './host/bridge.mjs';
const key='__STELLAR_TERMINAL_HOST_V1__';
if(!window[key]){
 const host=createHost(()=>window.SillyTavern?.getContext());window[key]=host;host.setVisible(false);
 const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('./style.css',import.meta.url).href;document.head.append(style);
 const button=document.createElement('button');button.id='stellar-terminal-launcher';button.textContent='终端';button.title='打开个人终端';
 let frame;
 function ensureFrame(){if(frame)return;frame=document.createElement('iframe');frame.id='stellar-terminal-frame';frame.title='个人终端';frame.hidden=true;frame.src=new URL('./ui/index.html',import.meta.url).href;document.body.append(frame);}
 // Load saved knowledge when a chat opens, even before the user opens the phone.
 // The hidden UI has inactive game timers and does not generate model requests.
 host.subscribe(snapshot=>{if(snapshot)ensureFrame();});
 try{host.snapshot();ensureFrame();}catch{/* A chat has not been selected yet. */}
 button.onclick=()=>{try{host.snapshot();ensureFrame();frame.hidden=false;host.setVisible(true);}catch(e){window.toastr?.error(e.message);}};
 host.onClose=()=>{if(frame)frame.hidden=true;host.setVisible(false);button.focus();};document.body.append(button);
}
