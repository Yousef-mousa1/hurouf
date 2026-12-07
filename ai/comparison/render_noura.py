"""Render the Hurouf portrait with the original Roger narration, at 30 fps."""
from pathlib import Path
import argparse
import math
import os
import subprocess
import numpy as np
from tracked_lips import render as render_lips
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'front/mentor/assets'
FF = os.environ.get('FFMPEG', 'ffmpeg')
parser=argparse.ArgumentParser()
parser.add_argument('--character',choices=['noura','adam'],default='noura')
parser.add_argument('--adam-s',action='store_true',help='Render Adam with a single mouth plate at 60 fps')
args=parser.parse_args()
character='adam' if args.adam_s else args.character
FPS = 60 if args.adam_s else 30
SIZE = 720
S = SIZE / 880
im = Image.open(ASSETS/(character+'.webp')).convert('RGB').resize((SIZE,SIZE),Image.Resampling.LANCZOS)
samples = np.frombuffer(subprocess.check_output([FF,'-v','error','-i',str(ASSETS/'lesson-ar.mp3'),'-ar','16000','-ac','1','-f','f32le','-']),dtype='<f4')
y,x = np.mgrid[:SIZE,:SIZE].astype('float32') / S
head = np.exp(-(((x-451)/244)**4+((y-280)/245)**4))
shoulder = np.exp(-(((x-650)/150)**2+((y-645)/130)**2))
source=np.asarray(im)
def sample(xx,yy,texture=source):
    xx=np.clip(xx*S,0,SIZE-1.001); yy=np.clip(yy*S,0,SIZE-1.001)
    i=xx.astype(int); j=yy.astype(int)
    a=(xx-i)[...,None]; b=(yy-j)[...,None]
    return (texture[j,i]*(1-a)+texture[j,i+1]*a)*(1-b)+(texture[j+1,i]*(1-a)+texture[j+1,i+1]*a)*b

def smooth(start, end, t):
    u = float(np.clip((t-start)/(end-start), 0, 1))
    return u*u*(3-2*u)

def beat(t, start, peak, hold, end):
    return smooth(start, peak, t) * (1-smooth(hold, end, t))

expression = np.asarray(Image.open(Path(__file__).with_name(character+'-expression.webp')).convert('RGB').resize((SIZE,SIZE),Image.Resampling.LANCZOS))
# Lip tracks are stored in the portrait coordinate system (880 x 880).
roi = np.s_[int(345*S):int(450*S),int(375*S):int(545*S)]
mx,my = x[roi],y[roi]
lip_mask = np.clip((1-((mx-460)/83)**4-((my-388)/55)**4)*4,0,1)
oo = Image.open(Path(__file__).with_name(character+'-rounded.webp')).convert('RGB').resize((round(195*S),round(125*S)),Image.Resampling.LANCZOS)
oo_texture=source.copy()
oy,ox=round(330*S),round(360*S)
oo_texture[oy:oy+oo.height,ox:ox+oo.width]=np.asarray(oo)
def animate_eyes(frame,t):
    # Protect the eye corners while moving the irises. During a blink the
    # upper lid travels to the lower lash line; only uncovered iris is sampled.
    for cx,cy,delay in [(392,269,0),(511,260,.012)]:
        rows=slice(int((cy-26)*S),int((cy+36)*S))
        cols=slice(int((cx-45)*S),int((cx+45)*S))
        ex,ey=x[rows,cols],y[rows,cols]
        shape=np.clip(1-((ex-cx)/33)**2,0,1)
        close=max(beat(t-delay,b,b+.088,b+.12,b+.255) for b in [1.86,4.53,7.72])
        # Look toward the raised hand briefly, then settle back on the listener.
        glance=beat(t,.74,.85,1.36,1.49)+.72*beat(t,4.68,4.80,5.26,5.40)
        gaze=-5.3*glance + 1.25*beat(t,2.82,2.92,3.38,3.51)
        down=2.3*glance+.7*beat(t,6.52,6.63,6.91,7.04)
        center=cy-(ex-cx)*.09
        top=center-9*shape
        floor=center+13*shape
        moving=top+(floor-top)*close
        pupil=np.exp(-((ex-cx)/20)**4-((ey-center)/12)**4)
        open_y=np.where((ey>moving)&(ey<floor),top+(ey-moving)/max(.025,1-close),ey)
        eye=sample(ex-gaze*pupil,open_y-down*pupil*(1-close))
        closed_y=ey+(floor-moving)*np.exp(-((ey-moving)/17)**2)
        lid=sample(ex,closed_y,expression)
        use_lid=np.clip((moving-ey+1.2)/2.4,0,1)*min(1,close*4)
        # By full closure the original iris and lower rim are both occluded.
        use_lid=np.maximum(use_lid,smooth(.76,1,close))
        eye=eye*(1-use_lid[...,None])+lid*use_lid[...,None]
        mask=np.clip((1-((ex-cx)/40)**4-((ey-center)/27)**4)*4,0,1)*max(close,min(1,abs(gaze)+abs(down)))
        frame[rows,cols]=frame[rows,cols]*(1-mask[...,None])+eye*mask[...,None]

hand = Image.open(Path(__file__).with_name('noura-hand.png')).convert('RGBA')
hand.thumbnail((232, 356), Image.Resampling.LANCZOS)
def articulate_hand(t, reach):
    # Skinning weights taper down the index so the wrist stays fixed.
    gx,gy=np.meshgrid(np.arange(0,hand.width+8,6),np.arange(0,hand.height+8,6))
    bend=1-reach+.40*beat(t,1.27,1.43,1.48,1.77)+.64*beat(t,5.06,5.24,5.36,5.65)
    xx=gx.astype(float); yy=gy.astype(float)
    for joint,angle in [(80,17),(47,14),(24,8)]:
        weight=np.clip((joint+12-gy)/17,0,1)*np.exp(-((gx-158)/31)**4)
        theta=np.radians(angle*bend)*weight
        dx,dy=xx-158,yy-joint
        xx=158+dx*np.cos(theta)-dy*np.sin(theta)
        yy=joint+dx*np.sin(theta)+dy*np.cos(theta)
    thumb=np.exp(-((gx-174)/15)**2-((gy-109)/17)**2)
    curled=np.exp(-((gx-132)/21)**2-((gy-104)/24)**2)
    xx+=thumb*(7.1*bend-2.0*reach)-curled*2.6*bend
    yy+=thumb*3.6*bend+curled*5.4*bend
    cells=[]
    for j in range(len(gy)-1):
        for k in range(gx.shape[1]-1):
            corners=[(j,k),(j+1,k),(j+1,k+1),(j,k+1)]
            coords=tuple(v for row,col in corners for v in (xx[row,col],yy[row,col]))
            cells.append(((6*k,6*j,6*k+6,6*j+6),coords))
    return hand.transform(hand.size,Image.Transform.MESH,cells,Image.Resampling.BICUBIC)

motion=np.load(Path(__file__).with_name(character+'-lip-motion.npz'))
motion_poses,motion_targets=motion['poses'],motion['target']
dest=ASSETS/('adam-s-final.mp4' if args.adam_s else character+'-local-v5.mp4')
cmd=[FF,'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','720x720','-r',str(FPS),'-i','-','-i',str(ASSETS/'lesson-ar.mp3'),'-map','0:v','-map','1:a','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart',str(dest)]
def articulation(t):
    # A short overlapping window separates high-frequency consonants from vowels.
    center=round(t*16000)
    window=samples[max(0,center-400):min(len(samples),center+400)]
    if len(window)<8:
        return 0.,0.
    rms=np.mean(window**2)**.5
    energy=np.abs(np.fft.rfft(window*np.hanning(len(window)),n=1024))**2
    high=energy[150:420].sum()/(energy[6:420].sum()+1e-12)
    rounded=energy[25:65].sum()/(energy[25:140].sum()+1e-12)
    return float(np.clip((rms-.006)/.11,0,1)**.72*(1-.54*high)),float(rounded)
frame_count=math.ceil(len(samples)/16000*FPS)
raw=np.array([articulation(i/FPS) for i in range(frame_count)])
def soften(values):
    return np.convolve(np.pad(values,(1,1),mode='edge'),[.21,.58,.21],mode='valid')
jaw,rounding=map(soften,raw.T)
# Let brief dips in voicing pass without snapping the jaw shut.
# Preserve sustained silence, with faster attacks than releases.
for j in range(1,frame_count):
    target=jaw[j]
    response=.77 if target>jaw[j-1] else .36
    jaw[j]=jaw[j-1]+response*(target-jaw[j-1])
final_vowel=jaw[round(8.47*FPS)]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for i in range(math.ceil(len(samples)/16000*FPS)):
    t=i/FPS
    opening=jaw[i]
    # Final /b/: bring the lips together as the vowel loses energy, before release.
    if t >= 8.47:
        seal = 1-smooth(8.47,8.70,t)
        release = .28*beat(t,8.72,8.83,8.86,9.02)
        opening = final_vowel*seal + release
    sy=y.copy()
    emphasis = beat(t,.42,.75,1.06,1.55) + .8*beat(t,3.55,3.88,4.08,4.56) + .6*beat(t,6.22,6.55,6.78,7.16)
    for cx,cy,weight in [(390,239,1),(509,229,.78)]:
        sy += 5.8*weight*emphasis*np.exp(-((x-cx)/38)**2-((y-cy)/15)**2)
    cheek = np.exp(-((np.abs(x-457)-74)/23)**2-((y-350)/35)**2)
    sy += cheek*(2.4*emphasis+1.4*opening)
    # Vertical skin displacement is restricted to the face.
    face=np.s_[int(200*S):int(421*S),int(316*S):int(585*S)]
    frame=source.astype('float32')
    frame[face]=sample(x[face],sy[face])
    # Interpolate the contour coordinates, never two finished face images.
    tick=i*30/FPS
    index=min(int(tick),len(motion_targets)-1)
    next_index=min(index+1,len(motion_targets)-1)
    target=motion_targets[index]+(tick-int(tick))*(motion_targets[next_index]-motion_targets[index])
    render_lips(frame,roi,mx,my,motion_poses,target,(source,expression,oo_texture),sample,lip_mask,single_plate=args.adam_s)
    animate_eyes(frame,t)
    nod=sum(math.exp(-((t-b)/.30)**2) for b in [1.1,4.2,7.3,8.53])
    turn = .56*math.sin(t*1.45) + .62*beat(t,.56,1.05,1.38,2.05) - .48*beat(t,3.7,4.18,4.35,4.92)
    tilt = .034*math.sin(t*1.12) + .016*emphasis
    dx=head*(10.7*turn+(y-280)*tilt)
    gesture = beat(t,.62,1.30,1.83,2.65) + .74*beat(t,4.58,5.20,5.45,6.18)
    lift=4.0*math.exp(-((t-5.2)/.52)**2)
    near_shoulder=np.exp(-(((x-183)/115)**2+((y-620)/125)**2))
    yy=y-head*(9*nod+2.5*math.sin(t*1.9)-(x-451)*tilt)+shoulder*lift+near_shoulder*8*gesture
    # Smoothly resample the assembled face and clothing as one moving portrait.
    posed=Image.fromarray(frame.astype('uint8'))
    mesh=[]
    for j in range(0,SIZE,24):
        for k in range(0,SIZE,24):
            box=(k,j,k+24,j+24); coords=[]
            for u,v in [(k,j),(k,j+24),(k+24,j+24),(k+24,j)]:
                row=min(v,SIZE-1); col=min(u,SIZE-1)
                coords.extend([u-dx[row,col]*S,v+(yy[row,col]-y[row,col])*S])
            mesh.append((box,tuple(coords)))
    posed=posed.transform(posed.size,Image.Transform.MESH,mesh,Image.Resampling.BILINEAR)
    if gesture > 0:
        # The sleeve extends outside the crop throughout the arm's arc.
        angle = -15*(1-gesture) + 4*math.sin(t*4.1)*gesture
        moving_hand = articulate_hand(t,gesture).rotate(angle, Image.Resampling.BICUBIC, expand=True)
        left = round(4+32*gesture + 5*math.sin(t*4)*gesture)
        top = round(SIZE-(258+10*math.sin(t*5))*gesture)
        posed.paste(moving_hand, (left,top), moving_hand)
    p.stdin.write(posed.tobytes())
p.stdin.close()
if p.wait(): raise SystemExit('Video encode failed')
