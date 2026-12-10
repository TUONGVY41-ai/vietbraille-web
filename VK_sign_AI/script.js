const $=id=>document.getElementById(id);
const video=$('camera'), canvas=$('handCanvas'), ctx=canvas.getContext('2d');
const alphabet=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',...'0123456789'...];
const STORE='vksign_training_v2';
let storeData=loadStore(), samples=storeData.samples||{}, sequences=storeData.sequences||{}, customLabels=storeData.customLabels||[], handsAI=null, stream=null, running=false, processing=false, latestFeature=null, latestLabel=null, history=[], collecting=false, collectStart=0, collected=0, sentence='';
function loadStore(){try{const d=JSON.parse(localStorage.getItem(STORE)||'{}');return d.samples?d:{samples:d,sequences:{},customLabels:[]}}catch{return {samples:{},sequences:{},customLabels:[]}}}
function saveSamples(){localStorage.setItem(STORE,JSON.stringify({samples,sequences,customLabels}));updateTrainingUI()}
function normalize(landmarks){
 if(!landmarks||landmarks.length!==21)return null;
 const ox=landmarks[0].x,oy=landmarks[0].y,oz=landmarks[0].z;
 const pts=landmarks.map(p=>[p.x-ox,p.y-oy,p.z-oz]);
 let scale=Math.max(...pts.map(p=>Math.hypot(p[0],p[1],p[2])));
 if(!scale||!Number.isFinite(scale))return null;
 return [...pts.flatMap(p=>p.map(v=>v/scale)), landmarks[0].x, landmarks[0].y];
}
function drawHand(points){
 const links=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
 ctx.lineWidth=2;ctx.strokeStyle='#51e0d0';ctx.fillStyle='#ffffff';
 ctx.beginPath();
 for(const [a,b] of links){ctx.moveTo(points[a].x*canvas.width,points[a].y*canvas.height);ctx.lineTo(points[b].x*canvas.width,points[b].y*canvas.height)}
 ctx.stroke();
 ctx.beginPath();
 for(const p of points){ctx.moveTo(p.x*canvas.width+2.5,p.y*canvas.height);ctx.arc(p.x*canvas.width,p.y*canvas.height,2.5,0,Math.PI*2)}
 ctx.fill();
}
function distance(a,b){const n=Math.min(a.length,b.length,63);let s=0;for(let i=0;i<n;i++){let d=a[i]-b[i];s+=d*d}return Math.sqrt(s/n)}
function sequenceDistance(a,b){if(!a?.length||!b?.length)return Infinity;const n=Math.min(a.length,b.length),m=Math.min(65,a[0].length,b[0].length);let total=0;for(let i=0;i<n;i++){let d=0;for(let j=0;j<m;j++){let delta=a[Math.round(i*(a.length-1)/Math.max(1,n-1))][j]-b[Math.round(i*(b.length-1)/Math.max(1,n-1))][j];d+=delta*delta}total+=Math.sqrt(d/m)}return total/n}
function predict(feature){
 const pool=[];for(const [label,arr] of Object.entries(samples))for(const f of arr||[])if(Array.isArray(f)&&(f.length===65||f.length===63))pool.push({label,d:distance(feature,f)});
 if(pool.length<3)return null;
 pool.sort((a,b)=>a.d-b.d);const k= Math.min(5,pool.length), votes={};
 for(let i=0;i<k;i++){const x=pool[i];votes[x.label]=(votes[x.label]||0)+1/(x.d+.04)}
 const sorted=Object.entries(votes).sort((a,b)=>b[1]-a[1]);const [label,score]=sorted[0];
 const same=pool.slice(0,k).filter(x=>x.label===label).length;
 const avg=pool.filter(x=>x.label===label).slice(0,3).reduce((s,x)=>s+x.d,0)/Math.min(3,pool.filter(x=>x.label===label).length);
 const confidence=Math.round((same/k)*100);
 if(same<3||avg>.32)return {label:null,confidence:0};
 return {label,confidence:Math.min(99,Math.round(confidence*(1-Math.min(avg,.3)*.55))),distance:avg};
}
function handleResults(results){
 const w=video.videoWidth||640,h=video.videoHeight||480;
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 ctx.clearRect(0,0,w,h);
 const hands=results.multiHandLandmarks||[];$('handCount').textContent=hands.length+' HAND'+(hands.length===1?'':'S');
 if(!hands.length){latestFeature=null;$('cameraStatus').textContent='Chưa thấy bàn tay — hãy đưa trọn bàn tay vào khung hình.';if(!collecting){$('prediction').textContent='—';$('predictionName').textContent='Đang chờ bàn tay'}return}
 const points=hands[0];drawHand(points);latestFeature=normalize(points);if(latestFeature){liveSequence.push(latestFeature);if(liveSequence.length>35)liveSequence.shift()}
 $('cameraStatus').textContent='Đã phát hiện bàn tay • Đang phân tích 21 điểm khớp.';
 if(collecting&&latestFeature){const now=Date.now();if(now-collectStart<3000){if(now-lastCollectAt>95){collectedFrames.push(latestFeature);collected++;lastCollectAt=now}$('recordBar').style.width=Math.min(100,(now-collectStart)/3000*100)+'%';$('recordStatus').textContent=`Đang ghi chuyển động “${$('labelSelect').value}”… ${collected} khung hình`;}else finishCollect()}
 if(!collecting&&latestFeature){
 const now=Date.now(); if(now-lastClassifyAt<250)return; lastClassifyAt=now;
 if(now-customPredictionCooldown>900&&liveSequence.length>=18){let best=null,bestD=Infinity;for(const label of customLabels){for(const seq of (sequences[label]||[])){const d=sequenceDistance(liveSequence.slice(-20),seq);if(d<bestD){bestD=d;best=label}}}if(best&&bestD<0.20){latestLabel=best;$('prediction').textContent=best;$('predictionName').textContent='Đã nhận diện câu ký hiệu';const conf=Math.max(55,Math.min(98,Math.round((1-bestD/.20)*100)));$('confidence').textContent=conf+'%';$('confidenceBar').style.width=conf+'%';$('addLetter').disabled=false;customPredictionCooldown=now;history=[];return}}
 const p=predict(latestFeature);if(p&&p.label){history.push(p.label);if(history.length>8)history.shift();const counts={};history.forEach(x=>counts[x]=(counts[x]||0)+1);const winner=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];if(winner&&winner[1]>=5){latestLabel=winner[0];$('prediction').textContent=latestLabel;$('predictionName').textContent='Đã nhận diện ký hiệu';$('confidence').textContent=p.confidence+'%';$('confidenceBar').style.width=p.confidence+'%';$('addLetter').disabled=false}}else{history=[];$('confidence').textContent='—';$('confidenceBar').style.width='0%';$('predictionName').textContent='Chưa đủ dữ liệu phù hợp';$('addLetter').disabled=true}}
}
let lastCollectAt=0, collectedFrames=[], liveSequence=[], customPredictionCooldown=0, lastClassifyAt=0;
async function initAI(){
 if(typeof Hands==='undefined')throw new Error('Không tải được MediaPipe. Hãy kiểm tra Internet rồi tải lại trang.');
 handsAI=new Hands({locateFile:f=>`https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`});
 handsAI.setOptions({maxNumHands:1,modelComplexity:0,minDetectionConfidence:.60,minTrackingConfidence:.60});
 handsAI.onResults(handleResults);await handsAI.initialize();
}
async function startCamera(){
 try{$('cameraStatus').textContent='Đang khởi động AI và xin quyền camera…';if(!handsAI)await initAI();
 stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}}});
 video.srcObject=stream;await video.play();running=true;$('cameraPlaceholder').classList.add('hidden');$('cameraPill').textContent='● CAMERA LIVE';$('cameraPill').style.color='#51e0d0';$('startCamera').disabled=true;$('stopCamera').disabled=false;$('recordSamples').disabled=false;$('systemStatus').textContent='Camera đang hoạt động';detectLoop();
 }catch(e){console.error(e);$('cameraStatus').textContent= e.name==='NotAllowedError'?'Bạn chưa cấp quyền camera. Hãy cho phép Camera trong cài đặt trình duyệt.':e.name==='NotFoundError'?'Không tìm thấy webcam trên thiết bị.':'Không mở được camera: '+e.message;$('systemStatus').textContent='Không thể khởi động camera';}
}
async function detectLoop(){
 if(!running||processing)return;
 processing=true;
 try{if(video.readyState>=2)await handsAI.send({image:video})}
 catch(e){console.error(e)}
 finally{processing=false;if(running)setTimeout(detectLoop,45)}
}
function stopCamera(){running=false;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;ctx.clearRect(0,0,canvas.width,canvas.height);$('cameraPlaceholder').classList.remove('hidden');$('cameraPill').textContent='● CAMERA OFF';$('cameraPill').style.color='';$('startCamera').disabled=false;$('stopCamera').disabled=true;$('recordSamples').disabled=true;$('systemStatus').textContent='Hệ thống sẵn sàng';$('cameraStatus').textContent='Camera đã tắt.';if(collecting)finishCollect()}
function startCollect(){if(!running)return;const label=$('labelSelect').value;if(!label)return;$('recordStatus').textContent='Thực hiện trọn vẹn ký hiệu/câu trước camera trong 3 giây.';collecting=true;collectStart=Date.now();lastCollectAt=0;collected=0;collectedFrames=[];$('recordSamples').disabled=true;$('recordSamples').textContent='Đang ghi…';$('recordBar').style.width='0%'}
function finishCollect(){if(!collecting)return;collecting=false;const label=$('labelSelect').value;if(customLabels.includes(label)){if(collectedFrames.length>=8){sequences[label]=sequences[label]||[];sequences[label].push(collectedFrames.slice(0,30));$('recordStatus').textContent=`Đã lưu 1 chuỗi chuyển động “${label}” (${collectedFrames.length} khung hình). Hãy ghi thêm nhiều lần.`}else{$('recordStatus').textContent='Chưa ghi đủ khung hình. Hãy thử lại.'}}else{samples[label]=samples[label]||[];samples[label].push(...collectedFrames);$('recordStatus').textContent=`Đã ghi ${collectedFrames.length} khung hình cho ký hiệu ${label}. Hãy đổi góc tay và ghi thêm.`}$('recordSamples').disabled=!running;$('recordSamples').textContent='● Ghi chuyển động (3 giây)';saveSamples();$('recordBar').style.width='100%'}
function updateTrainingUI(){const total=Object.values(samples).reduce((s,a)=>s+(a?.length||0),0)+Object.values(sequences).reduce((s,a)=>s+(a?.length||0),0);$('sampleCount').textContent=total+' mẫu đã lưu';document.querySelectorAll('.letter-key').forEach(b=>{const n=(samples[b.dataset.label]||[]).length;b.classList.toggle('trained',n>0);b.title=n+' mẫu'});$('recordStatus').textContent=$('recordStatus').textContent||'Bật camera, chọn ký hiệu rồi ghi mẫu.'}
function setupLabels(){const sel=$('labelSelect'),grid=$('alphabetGrid');alphabet.forEach(label=>{const o=document.createElement('option');o.value=label;o.textContent=label;sel.appendChild(o);const b=document.createElement('button');b.className='letter-key';b.textContent=label;b.dataset.label=label;b.onclick=()=>{sel.value=label;document.querySelectorAll('.letter-key').forEach(x=>x.classList.toggle('active',x===b))};grid.appendChild(b)});grid.firstChild.classList.add('active');sel.onchange=()=>document.querySelectorAll('.letter-key').forEach(b=>b.classList.toggle('active',b.dataset.label===sel.value));customLabels.forEach(addLabelOption)}
function addLabelOption(label){if([...$('labelSelect').options].some(o=>o.value===label))return;const o=document.createElement('option');o.value=label;o.textContent='★ '+label+' (tự tạo)';$('labelSelect').appendChild(o)}
function createCustomLabel(){const label=$('customLabelInput').value.trim().replace(/\s+/g,' ');if(!label){alert('Vui lòng nhập tên ký hiệu, ví dụ: Xin chào.');return}if(alphabet.includes(label.toUpperCase())){alert('Tên này trùng với chữ cái/chữ số có sẵn.');return}if(!customLabels.includes(label))customLabels.push(label);addLabelOption(label);$('labelSelect').value=label;$('customLabelInput').value='';document.querySelectorAll('.letter-key').forEach(b=>b.classList.remove('active'));$('recordStatus').textContent=`Đã tạo nhãn “${label}”. Bật camera rồi ghi chuyển động để AI học.`;saveSamples()}
$('startCamera').onclick=startCamera;$('stopCamera').onclick=stopCamera;$('recordSamples').onclick=startCollect;
$('deleteLabel').onclick=()=>{const l=$('labelSelect').value;if(confirm('Xóa toàn bộ mẫu đã ghi cho ký hiệu '+l+'?')){delete samples[l];saveSamples();$('recordStatus').textContent='Đã xóa mẫu '+l+'.'}};
$('addLetter').onclick=()=>{if(latestLabel){sentence+=latestLabel;$('sentence').textContent=sentence;$('sentence').classList.remove('sentence');$('sentence').classList.add('sentence');$('addLetter').disabled=true;history=[]}};
$('clearSentence').onclick=()=>{sentence='';$('sentence').textContent='Kết quả của bạn sẽ xuất hiện ở đây';$('addLetter').disabled=true};
$('speakButton').onclick=()=>{if(!sentence){$('cameraStatus').textContent='Chưa có chuỗi ký tự để đọc.';return}const u=new SpeechSynthesisUtterance(sentence.split('').join(' '));u.lang='vi-VN';speechSynthesis.speak(u)};
$('exportData').onclick=()=>{const blob=new Blob([JSON.stringify({format:'vksign-landmarks-v3',samples,sequences,customLabels},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='vksign_training_data.json';a.click();URL.revokeObjectURL(a.href)};
$('importData').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());const incoming=d.samples||d;if(!incoming||typeof incoming!=='object')throw Error('Sai định dạng');for(const [label,arr] of Object.entries(incoming)){if(!Array.isArray(arr))continue;samples[label]=[...(samples[label]||[]),...arr.filter(x=>Array.isArray(x)&&(x.length===63||x.length===65))]}if(d.sequences&&typeof d.sequences==='object'){for(const [label,arr] of Object.entries(d.sequences)){if(!Array.isArray(arr))continue;if(!customLabels.includes(label))customLabels.push(label);sequences[label]=[...(sequences[label]||[]),...arr.filter(seq=>Array.isArray(seq)&&seq.length>=8)];addLabelOption(label)}}saveSamples();$('recordStatus').textContent='Đã nhập dữ liệu huấn luyện.'}catch(err){alert('Không thể nhập dữ liệu: '+err.message)}e.target.value=''};
$('resetData').onclick=()=>{if(confirm('Bạn có chắc muốn xóa toàn bộ dữ liệu huấn luyện đã lưu trên trình duyệt?')){samples={};sequences={};customLabels=[];[...$('labelSelect').options].forEach(o=>{if(!alphabet.includes(o.value))o.remove()});saveSamples();$('recordStatus').textContent='Đã đặt lại dữ liệu.'}};
window.addEventListener('beforeunload',stopCamera);
$('addCustomLabel').onclick=createCustomLabel;$('customLabelInput').addEventListener('keydown',e=>{if(e.key==='Enter')createCustomLabel()});$('deleteLabel').onclick=()=>{const l=$('labelSelect').value;if(!confirm('Xóa toàn bộ mẫu đã ghi cho “'+l+'”?'))return;if(customLabels.includes(l)){delete sequences[l];customLabels=customLabels.filter(x=>x!==l);const o=[...$('labelSelect').options].find(x=>x.value===l);if(o)o.remove();$('labelSelect').value=alphabet[0]}else delete samples[l];saveSamples();$('recordStatus').textContent='Đã xóa dữ liệu mẫu.'};setupLabels();updateTrainingUI();
