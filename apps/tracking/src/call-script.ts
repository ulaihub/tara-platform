/**
 * Appel gratuit de la page de suivi (A2), sans bibliothèque : WebRTC du navigateur.
 *
 * - La page relit `/t/{jeton}/appel` toutes les 3 s (toutes les secondes pendant un appel) :
 *   appel en cours et messages du livreur (offre, réponse, candidats, décroché, fin).
 * - Le destinataire appelle (« Appel gratuit ») ou décroche ; ses messages partent par
 *   `/t/{jeton}/appel/{id}/signal`. Celui qui appelle envoie l'offre une fois décroché,
 *   comme les apps (paquet `tara_call`).
 * - Sans WebRTC (vieux navigateur), le bouton mène à l'appel normal.
 * La voix n'est jamais enregistrée ; rien n'est gardé dans le navigateur.
 */
export const CALL_SCRIPT = String.raw`(function(){
var root=document.getElementById("appel"),btn=document.getElementById("appel-gratuit");
if(!root)return;
var normal=root.querySelector(".call-normal a");
if(!window.RTCPeerConnection||!navigator.mediaDevices){
  if(btn){if(normal){btn.addEventListener("click",function(){location.href=normal.href})}else{btn.hidden=true}}
  return;
}
var base=location.pathname.replace(/\/$/,"")+"/appel",state=document.getElementById("appel-etat"),sound=document.getElementById("appel-son");
var call=null,ice=[],after=0,pc=null,stream=null,queue=[],phase="idle",started=0,clock=null,ring=null,audio=null,timer=null,busy=false;
function api(method,path,body){
  return fetch(base+path,{method:method,cache:"no-store",headers:body?{"content-type":"application/json"}:{},body:body?JSON.stringify(body):undefined})
  .then(function(r){return r.status===204?{}:r.json().then(function(j){if(!r.ok)throw j;return j})});
}
function say(text){state.textContent=text}
function show(p){
  phase=p;root.setAttribute("data-phase",p);
  if(p==="idle"){root.hidden=true;document.body.removeAttribute("data-call")}
  else{root.hidden=false;document.body.setAttribute("data-call","1")}
  if(p!=="incoming")stopRing();
  if(p==="connecting"){var c=call;setTimeout(function(){if(call===c&&phase==="connecting")finish("failed")},25000)}
}
function tone(){
  try{
    audio=audio||new (window.AudioContext||window.webkitAudioContext)();
    var o=audio.createOscillator(),g=audio.createGain();o.frequency.value=440;g.gain.value=0.08;
    o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+1);
  }catch(e){}
  if(navigator.vibrate)navigator.vibrate([400,200,400]);
}
function startRing(){if(ring)return;tone();ring=setInterval(tone,2500)}
function stopRing(){if(ring){clearInterval(ring);ring=null}if(navigator.vibrate)navigator.vibrate(0)}
function tick(){var s=Math.floor((Date.now()-started)/1000),m=Math.floor(s/60);s=s%60;say((m<10?"0":"")+m+":"+(s<10?"0":"")+s)}
function media(){
  return navigator.mediaDevices.getUserMedia({audio:true,video:false}).then(function(st){
    stream=st;
    pc=new RTCPeerConnection({iceServers:ice});
    st.getTracks().forEach(function(t){pc.addTrack(t,st)});
    pc.ontrack=function(e){sound.srcObject=e.streams[0];var p=sound.play();if(p&&p.catch)p.catch(function(){})};
    pc.onicecandidate=function(e){if(e.candidate&&call)send({type:"candidate",candidate:{candidate:e.candidate.candidate,sdpMid:e.candidate.sdpMid,sdpMLineIndex:e.candidate.sdpMLineIndex}})};
    pc.onconnectionstatechange=function(){
      var s=pc&&pc.connectionState;
      if(s==="connected"&&phase!=="talk"){started=Date.now();show("talk");tick();clock=setInterval(tick,1000)}
      if(s==="failed")finish("failed");
    };
  });
}
function send(body){if(call)api("POST","/"+call.id+"/signal",body).catch(function(){})}
function flush(){var q=queue;queue=[];q.forEach(function(c){pc.addIceCandidate(c).catch(function(){})})}
function onSignal(p){
  if(!call||p.callId!==call.id||!pc)return;
  if(p.type==="offer"){
    pc.setRemoteDescription({type:"offer",sdp:p.sdp}).then(function(){flush();return pc.createAnswer()})
    .then(function(a){return pc.setLocalDescription(a).then(function(){send({type:"answer",sdp:a.sdp})})}).catch(function(){finish("failed")});
  }else if(p.type==="answer"){
    pc.setRemoteDescription({type:"answer",sdp:p.sdp}).then(flush).catch(function(){finish("failed")});
  }else if(p.type==="candidate"&&p.candidate){
    if(pc.remoteDescription)pc.addIceCandidate(p.candidate).catch(function(){});else queue.push(p.candidate);
  }
}
function onEvent(e){
  var p=e.payload||{};
  if(e.event==="call.signal")onSignal(p);
  else if(e.event==="call.answered"&&call&&p.call&&p.call.id===call.id&&pc){
    show("connecting");say(root.getAttribute("data-connecting"));
    pc.createOffer().then(function(o){return pc.setLocalDescription(o).then(function(){send({type:"offer",sdp:o.sdp})})}).catch(function(){finish("failed")});
  }else if(e.event==="call.ended"&&call&&p.call&&p.call.id===call.id){
    var s=p.call.status;close();
    if(p.call.mine&&(s==="MISSED"||s==="DECLINED")){show("over");say(root.getAttribute("data-noanswer"))}
    else if(s==="FAILED"){show("over");say(root.getAttribute("data-cut"))}
    else show("idle");
  }
}
function close(){
  stopRing();if(clock){clearInterval(clock);clock=null}
  if(pc){pc.close();pc=null}
  if(stream){stream.getTracks().forEach(function(t){t.stop()});stream=null}
  sound.srcObject=null;queue=[];call=null;after=0;
}
function finish(reason){
  var c=call;close();
  if(c)api("POST","/"+c.id+"/end",{reason:reason==="failed"?"failed":"hangup"}).catch(function(){});
  if(reason==="failed"){show("over");say(root.getAttribute("data-cut"))}else show("idle");
}
function poll(){
  if(busy||document.hidden&&phase==="idle")return schedule();
  busy=true;
  api("GET","?after="+after).then(function(j){
    after=j.next||after;
    var s=j.session;
    if(s&&!call&&phase!=="over"&&!s.call.mine&&s.call.status==="RINGING"){
      call=s.call;ice=s.iceServers;
      root.querySelector(".call-name").textContent=s.peerName||root.querySelector(".call-name").textContent;
      show("incoming");say(root.getAttribute("data-incoming"));startRing();
    }
    (j.signals||[]).forEach(onEvent);
    if(call&&!s){var was=phase;close();if(was==="calling"){show("over");say(root.getAttribute("data-noanswer"))}else show("idle")}
  }).catch(function(){}).then(function(){busy=false;schedule()});
}
function schedule(){clearTimeout(timer);timer=setTimeout(poll,phase==="idle"||phase==="over"?3000:1000)}
if(btn)btn.addEventListener("click",function(){
  if(phase!=="idle")return;
  show("calling");say(root.getAttribute("data-ringing"));
  api("POST","").then(function(s){
    call=s.call;ice=s.iceServers;after=0;
    return media();
  }).then(function(){schedule()}).catch(function(e){
    var c=call;close();
    if(c)api("POST","/"+c.id+"/end",{reason:"hangup"}).catch(function(){});
    show("over");say(e&&e.name==="NotAllowedError"?root.getAttribute("data-mic"):root.getAttribute("data-noanswer"));
  });
});
document.getElementById("appel-decrocher").addEventListener("click",function(){
  if(phase!=="incoming"||!call)return;
  stopRing();show("connecting");say(root.getAttribute("data-connecting"));
  media().then(function(){return api("POST","/"+call.id+"/answer")}).then(function(){schedule()}).catch(function(e){
    var c=call;close();
    if(c)api("POST","/"+c.id+"/decline").catch(function(){});
    show("over");say(e&&e.name==="NotAllowedError"?root.getAttribute("data-mic"):root.getAttribute("data-cut"));
  });
});
document.getElementById("appel-refuser").addEventListener("click",function(){
  var c=call;close();show("idle");
  if(c)api("POST","/"+c.id+"/decline").catch(function(){});
});
document.getElementById("appel-raccrocher").addEventListener("click",function(){finish("hangup")});
document.getElementById("appel-fermer").addEventListener("click",function(){show("idle")});
var mic=document.getElementById("appel-micro");
mic.addEventListener("click",function(){
  if(!stream)return;var on=mic.getAttribute("aria-pressed")!=="true";mic.setAttribute("aria-pressed",on?"true":"false");
  stream.getAudioTracks().forEach(function(t){t.enabled=!on});
});
window.addEventListener("pagehide",function(){if(call)navigator.sendBeacon&&navigator.sendBeacon(base+"/"+call.id+"/end",new Blob(["{}"],{type:"application/json"}))});
poll();
})();`;
