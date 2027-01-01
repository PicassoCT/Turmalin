'use strict';
// Tutorial lines follow the lesson instance, including retries of the same
// step. Playback never owns the input or advances the lesson.
function TutorialVoice(ac,mix,bank,decode,resistance=[]){
 const clips=['01-move','02-jump','03-fire','04-fang','05-sweep','06-huntjump',
  '07-wall','08-dropin','09-build','10-score','11-ready'];
 const buffers={};
 let current=null,voice=null,kicked=false,dropReady=false;
 function stop(){
  dropReady=false;
  if(!voice)return;
  voice.level.gain.setTargetAtTime(0,ac.currentTime,.012);
  voice.source.stop(ac.currentTime+.06);
  voice=null
 }
 function play(key,prelude=false){
  stop();
  const data=prelude?resistance[current.step]:bank[key];
  const cache=prelude?'resist-'+key:key;
  if(!data)return;
  const source=ac.createBufferSource(),level=ac.createGain();
  source.buffer=buffers[cache]||(buffers[cache]=decode(data,16000));
  level.gain.value=prelude?.51:.56;
  source.connect(level);level.connect(mix);
  voice={source,level};
  source.onended=()=>{
   if(voice?.source!==source)return;
   voice=null;
   if(prelude){if(current&&!current.done)play(key);return}
   dropReady=key==='09-build'
  };
  source.start(ac.currentTime+.065)
 }
 function update(lesson,audible,onWall,placingFirst){
  const entered=current!==lesson;
  if(entered){stop();current=lesson;kicked=false}
  if(!lesson||!audible||lesson.done){stop();return}
  if(lesson.step===6&&onWall&&!kicked){
   kicked=true;play('07-kick')
  }else if(entered)play(clips[lesson.step],!!resistance[lesson.step]);
  if(lesson.step===8&&dropReady){
   dropReady=false;
   if(placingFirst)play('09-drop')
  }
 }
 return {update,stop,active:()=>!!voice}
}
if(typeof module!=='undefined')module.exports=TutorialVoice;
