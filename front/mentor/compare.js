const get=id=>document.getElementById(id);
const track=get('track'), clips=[get('hey'),get('our')], seek=get('seek');
const query = new URLSearchParams(location.search);
const adam = query.get('character') === 'adam';
const saved = adam || (query.get('version') || 's') === 's';
if (saved) {
  get('our').src = adam ? './assets/adam-s-smooth.mp4' : './assets/noura-s-final.mp4';
  get('our').previousElementSibling.textContent = 'نسخة Beyond Letters s';
  get('saved').hidden = true;
  get('previous').querySelector('a').href = './assets/noura-local-v3.mp4';
}
if (adam) {
  document.title='مقارنة حركة آدم';
  document.querySelector('h1').textContent='آدم بيقرأ «باب»';
  get('hey').src='./assets/adam-heygen.mp4';
  get('previous').querySelector('a').href='./assets/adam-s-timed.mp4';
}
function position(t){
  track.currentTime=t;
  clips.forEach(v=>v.currentTime=Math.min(t,v.duration||t));
  seek.value=t;
  get('time').textContent=t.toFixed(2)+' s';
}
function pause(){track.pause();clips.forEach(v=>v.pause());get('play').textContent='تشغيل';}
async function play(rate){
  clips.forEach(v=>{v.currentTime=track.currentTime;v.playbackRate=rate});
  track.playbackRate=rate;
  try{
    await Promise.all([...clips,track].map(v=>v.play()));
    get('play').textContent='وقفة';
  }catch{pause();}
}
get('play').onclick=()=>track.paused?play(1):pause();
get('gesture')?.addEventListener('click',()=>{pause();position(.58);play(.75)});
get('eyes')?.addEventListener('click',()=>{pause();position(.68);play(.5)});
get('last').onclick=()=>{pause();position(8.15);play(.5)};
get('step').onclick=()=>{
  pause();
  const next = comparingMuseTalk ? (Math.floor(track.currentTime * 25 + 1e-5) + 1) / 25
    : track.currentTime + 1/30;
  position(Math.min(track.duration||8.98,next));
};
seek.oninput=()=>{pause();position(Number(seek.value))};
track.ontimeupdate=()=>{seek.value=track.currentTime;get('time').textContent=track.currentTime.toFixed(2)+' s';if(!track.paused)clips.forEach(v=>{if(Math.abs(v.currentTime-track.currentTime)>.09)v.currentTime=track.currentTime})};
track.onended=pause;

const testCharacter = adam ? 'adam' : 'noura';
const reference = get('hey');
const referenceTitle = reference.previousElementSibling;
const heygenSource = reference.src;
const museSource = './assets/' + testCharacter + '-musetalk-ar.mp4';
const comparisonToggle = get('musetalk-compare');
let comparingMuseTalk = false;
comparisonToggle.onclick = () => {
  const time = track.currentTime;
  pause();
  comparingMuseTalk = !comparingMuseTalk;
  reference.addEventListener('loadedmetadata', () => position(time), {once:true});
  reference.src = comparingMuseTalk ? museSource : heygenSource;
  referenceTitle.textContent = comparingMuseTalk ? 'MuseTalk 1.5' : 'HeyGen';
  comparisonToggle.textContent = comparingMuseTalk ? 'قارن مع HeyGen' : 'قارن مع MuseTalk';
};

get('musetalk-character').textContent = adam ? 'آدم' : 'نورا';
for (const language of ['ar', 'en']) {
  const preview = get('musetalk-' + language);
  const status = get('musetalk-' + language + '-status');
  preview.addEventListener('loadedmetadata', () => {
    preview.hidden = false;
    status.hidden = true;
    if (language === 'ar') {
      get('musetalk-last').hidden = false;
      comparisonToggle.hidden = false;
    }
  }, {once: true});
  preview.addEventListener('play', () => {
    pause();
    get('musetalk-' + (language === 'ar' ? 'en' : 'ar')).pause();
    get('musetalk-jessica').pause();
  });
  preview.addEventListener('error', () => {
    status.textContent = 'فيديو MuseTalk لسه مش متاح.';
    if (language === 'en') get('musetalk-jessica').hidden = false;
  }, {once: true});
  preview.src = './assets/' + testCharacter + '-musetalk-' + language + '.mp4';
}
get('musetalk-last').onclick = () => {
  const preview = get('musetalk-ar');
  preview.currentTime = 8.15;
  preview.playbackRate = .5;
  void preview.play();
};
get('musetalk-jessica').onplay = () => {
  pause();
  get('musetalk-ar').pause();
  get('musetalk-en').pause();
};
track.addEventListener('play', () => {
  get('musetalk-ar').pause();
  get('musetalk-en').pause();
  get('musetalk-jessica').pause();
});
