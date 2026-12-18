import {recordView,saveRecordView} from './catalog-view.mjs';
const sessionKey='asaas-friends-session';

export function openPublicChat(root,{api,exit,createAccount,officeSignup}) {
  root.innerHTML='<main class="friends-chat" aria-label="Asaas Friends Chat"></main>';
  const shell=root.firstElementChild;
  let session=null,profile=null,thread=null,timer=null;
  let codeEmail='',messageRetry=null;
  const call=(action,input={})=>api(action,input,session?.token??null);
  const alive=()=>shell.isConnected;
  const node=(tag,text='')=>{
    const result=document.createElement(tag);
    result.textContent=text;
    return result;
  };
  const button=(label,run)=>{
    const result=node('button',label);
    result.type='button';
    result.onclick=run;
    return result;
  };
  const notice=node('p');
  notice.setAttribute('role','status');
  const formField=(form,label,type='text')=>{
    const box=node('label',label),input=node('input');
    input.type=type;input.required=true;
    box.append(input);form.append(box);
    return input;
  };
  const busy=(control,work)=>{
    control.disabled=true;
    notice.textContent='';
    return Promise.resolve().then(work).catch(error=>{
      if (alive()) notice.textContent=error.message;
    }).finally(()=>{control.disabled=false;});
  };
  function clearSession() {
    session=null;profile=null;thread=null;messageRetry=null;
    try {sessionStorage.removeItem(sessionKey);} catch {}
  }
  function goOffice() {
    clearInterval(timer);
    exit();
  }
  function frame(title,...content) {
    const header=node('header');
    header.append(node('h1',title),button('Office login',goOffice));
    notice.textContent='';
    shell.replaceChildren(header,...content,notice);
  }
  function auth(create) {
    clearInterval(timer);
    thread=null;
    const form=node('form');
    const email=formField(form,'Gmail address','email');
    email.autocomplete='email';
    email.value=codeEmail;
    const send=node('button','Email me a code');
    send.type='submit';
    form.append(send);
    const toggle=button(create?'Already have an account? Sign in':'Create account',()=>auth(!create));
    const options=[toggle];
    if (create && officeSignup) options.push(button('Office staff signup',()=>{
      clearInterval(timer);
      officeSignup(email.value.trim().toLowerCase());
    }));
    frame(create?'Create Friends Chat account':'Sign in to Friends Chat',form,...options);
    form.onsubmit=event=>{
      event.preventDefault();
      void busy(send,async()=>{
        const requested=email.value.trim().toLowerCase();
        try {
          await call('publicChatCode',{email:requested});
          if (form.isConnected) verify(requested,create);
        } catch(error) {
          if (error.name!=='TimeoutError') throw error;
          if (form.isConnected) {
            verify(requested,create);
            notice.textContent='Server confirmation timed out. If a code arrives, enter it here.';
          }
        }
      });
    };
  }
  function verify(email,create) {
    codeEmail=email;
    const form=node('form');
    const code=formField(form,'6-digit email code');
    code.inputMode='numeric';code.autocomplete='one-time-code';code.pattern='[0-9]{6}';code.maxLength=6;
    const name=create?formField(form,'Display name'):null;
    const handle=create?formField(form,'Username'):null;
    if (name) name.maxLength=60;
    if (handle) {handle.maxLength=24;handle.pattern='[a-zA-Z][a-zA-Z0-9_]{2,23}';}
    const submit=node('button',create?'Create account':'Sign in');
    submit.type='submit';
    form.append(submit);
    const resend=button('Resend code',()=>void busy(resend,async()=>{
      await call('publicChatCode',{email});
      if(form.isConnected) notice.textContent='Another code was requested. Check Gmail and Spam.';
    }));
    frame('Verify your email',node('p',email),form,resend,button('Change email',()=>auth(create)));
    form.onsubmit=event=>{
      event.preventDefault();
      void busy(submit,async()=>{
        const result=await call('publicChatVerify',{email,code:code.value,
          ...(create?{name:name.value,handle:handle.value}:{})});
        if (!form.isConnected) return;
        session={token:result.token,until:result.until};profile=result.profile;
        try {sessionStorage.setItem(sessionKey,JSON.stringify(session));} catch {}
        inbox();
      });
    };
    notice.textContent='Check Gmail and Spam for your Asaas code.';
  }
  function inbox() {
    clearInterval(timer);
    const searchForm=node('form');
    const query=formField(searchForm,'Friend’s exact username or Gmail','search');
    query.maxLength=180;
    const search=node('button','Find friend');
    search.type='submit';
    searchForm.append(search);
    const result=node('div'),list=node('nav'),conversation=node('section');
    list.setAttribute('aria-label','Conversations');
    const logout=button('Sign out',()=>void busy(logout,async()=>{
      try {await call('publicChatLogout');}
      finally {clearSession();auth(false);}
    }));
    const directory=node('aside');
    const viewSwitch=node('div');
    viewSwitch.className='record-view-switch';
    viewSwitch.setAttribute('role','group');
    viewSwitch.setAttribute('aria-label','Conversation view');
    const setView=(view)=>{
      directory.dataset.recordView=view;
      for (const control of viewSwitch.children) control.setAttribute('aria-pressed',String(control.dataset.mode===view));
    };
    for (const [mode,label] of [['catalog','Catalog view'],['list','List view']]) {
      const control=button(label,()=>{saveRecordView('friendsChat',mode);setView(mode);});
      control.dataset.mode=mode;
      viewSwitch.append(control);
    }
    setView(recordView('friendsChat'));
    directory.append(searchForm,result,viewSwitch,list);
    const layout=node('div');layout.className='friends-chat-layout';layout.append(directory,conversation);
    frame('Friends Chat',node('p',profile.name+' · @'+profile.handle),logout,layout);
    function showThread(value) {
      thread=value;messageRetry=null;
      conversation.replaceChildren(node('h2',value.friend?.name||'Friend'));
      const messages=node('ol');
      messages.setAttribute('aria-label','Messages');
      messages.className='friends-messages';
      const form=node('form'),input=formField(form,'Message');
      input.maxLength=2000;
      const send=node('button','Send');
      send.type='submit';form.append(send);
      let oldest=null;
      const older=button('Load earlier messages',()=>void busy(older,async()=>{
        if (oldest===null) return;
        const data=await call('publicChatRead',{threadId:value.id,before:oldest});
        if(thread!==value||!messages.isConnected) return;
        messages.prepend(...data.messages.map(renderMessage));
        oldest=data.olderBefore;older.hidden=oldest===null;
      }));
      older.hidden=true;
      const block=button('Block',()=>void busy(block,async()=>{
        await call('publicChatBlock',{threadId:value.id,block:block.textContent==='Block'});
        await refreshMessages();
      }));
      conversation.append(block,older,messages,form);
      function renderMessage(message) {
        const item=node('li',message.body);
        item.className=message.from===profile.id?'mine':'';
        const stamp=node('small',new Date(message.at).toLocaleString());
        item.append(stamp);
        return item;
      }
      let signature='',expanded=false,reading=false;
      older.addEventListener('click',()=>{expanded=true;});
      async function refreshMessages() {
        if(reading || thread!==value || !messages.isConnected) return;
        reading=true;
        try {
          const data=await call('publicChatRead',{threadId:value.id});
          if(thread!==value||!messages.isConnected) return;
          block.textContent=data.blocked?'Unblock':'Block';
          form.hidden=!data.canSend;
          const next=JSON.stringify(data.messages.map(message=>message.id));
          if(signature!==next) {
            signature=next;expanded=false;
            messages.replaceChildren(...data.messages.map(renderMessage));
          }
          if(!expanded) {oldest=data.olderBefore;older.hidden=oldest===null;}
        } finally {reading=false;}
      }
      form.onsubmit=event=>{
        event.preventDefault();
        void busy(send,async()=>{
          const body=input.value.trim();
          if(!body) return;
          if(!messageRetry || messageRetry.body!==body) messageRetry={body,messageId:crypto.randomUUID()};
          await call('publicChatSend',{threadId:value.id,...messageRetry});
          if(thread!==value || !form.isConnected) return;
          messageRetry=null;input.value='';
          await refreshMessages();
        });
      };
      clearInterval(timer);
      timer=setInterval(()=>{
        if(!alive()) {clearInterval(timer);return;}
        if(!document.hidden) void refreshMessages().catch(error=>{if(alive()) notice.textContent=error.message;});
      },12000);
      void refreshMessages().catch(error=>{if(alive()) notice.textContent=error.message;});
    }
    async function loadList() {
      const rows=await call('publicChatList');
      if(!list.isConnected) return;
      list.replaceChildren(...rows.map(value=>button(value.friend?.name||'Friend',()=>showThread(value))));
    }
    searchForm.onsubmit=event=>{
      event.preventDefault();
      void busy(search,async()=>{
        const target=await call('publicChatSearch',{query:query.value});
        if(!result.isConnected) return;
        if(!target) {result.replaceChildren(node('p','No matching friend.'));return;}
        const open=button('Message '+target.name+' · @'+target.handle,()=>void busy(open,async()=>{
          const value=await call('publicChatOpen',{friendId:target.id});
          if(!result.isConnected)return;
          result.replaceChildren();showThread(value);await loadList();
        }));
        result.replaceChildren(open);
      });
    };
    const refresh=button('Refresh conversations',()=>void busy(refresh,loadList));
    directory.append(refresh);
    void loadList().catch(error=>{if(alive()) notice.textContent=error.message;});
  }
  try {session=JSON.parse(sessionStorage.getItem(sessionKey));} catch {}
  if(session?.until>Date.now()) {
    frame('Friends Chat',node('p','Opening conversations…'));
    void call('publicChatProfile').then(result=>{
      if(alive()){profile=result;inbox();}
    }).catch(error=>{
      if(alive()){clearSession();auth(createAccount);notice.textContent=error.message;}
    });
  } else {clearSession();auth(createAccount);}
}
