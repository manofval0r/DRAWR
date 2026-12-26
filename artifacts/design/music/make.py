# Three original loops, played with CC0 recordings (VSCO-2-CE and VCSL by Sam Gossner).
# pip install numpy; python3 make.py <folder with the unpacked npm packages> <output folder>
import subprocess,numpy as np,glob,re,sys,os
SR=44100;B=sys.argv[1];OUT=sys.argv[2];rng=np.random.default_rng(7)
def load(f): 
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).copy()
    i=int(np.argmax(np.abs(x)>0.04*np.abs(x).max()));x=x[max(0,i-60):];return x/np.abs(x).max()
f=lambda g:sorted(glob.glob(B+'/minicut*/package/**/'+g,recursive=True))
N=dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)
def note(n): m=re.match(r'([A-G])(#?)(\d)',n);return N[m[1]]+(m[2]=='#')+12*(int(m[3])+1)
piano={21+2*int(re.search(r'_(\d{3})\.wav',p)[1]):load(p) for p in f('Player_dyn2*.wav') if 6<=int(re.search(r'_(\d{3})\.wav',p)[1])<=36}
def bank(g,rx,shift=0): return {note(re.search(rx,p)[1])+shift:load(p) for p in f(g)}
# VSCO names its lowest octave one below concert pitch
spic=bank('spic_*_v2_RR1.wav',r'spic_([A-G]#?\d)',12);cello=bank('susvib_*_v1_1.wav',r'susvib_([A-G]#?\d)',12);vln=bank('VlnEns_susVib_*_v1.wav',r'susVib_([A-G]#?\d)',12)
wood=load(f('wood_click_pp_rr1.wav')[0]);wood2=load(f('wood_click_pp_rr3.wav')[0]);clave=load(f('Claves*.wav')[0]);kick=load(f('bdrum_mp_1.wav')[0]);timp=load(f('Timpani3_Hit_v3_rr1*.wav')[0])
def pitchof(x):
    s=x[4000:4000+32768]*np.hanning(len(x[4000:4000+32768]));S=np.abs(np.fft.rfft(s,1<<17));fr=np.fft.rfftfreq(1<<17,1/SR)
    return max(np.arange(24,96,.25),key=lambda m:sum(np.interp(440*2**((m-69)/12)*k,fr,S)**.5/k**.5 for k in range(1,7))-.6*sum(np.interp(440*2**((m-69)/12)*(k-.5),fr,S)**.5/k**.5 for k in range(1,7)))
for nm,b in (('spic',spic),('cello',cello),('vln',vln)): print(nm,[(k,float(pitchof(x))) for k,x in sorted(b.items())])
def play(bank,m,dur,rel=.12,att=0):
    k=min(bank,key=lambda k:abs(k-m));x=bank[k];r=2**((m-k)/12);n=int(min(len(x)/r-2,(dur+rel)*SR));y=np.interp(np.arange(n)*r,np.arange(len(x)),x).astype(np.float32)
    e=np.ones(n);h=min(n,int(rel*SR));e[-h:]*=np.linspace(1,0,h)**1.5
    if att: a=min(n,int(att*SR));e[:a]*=np.linspace(0,1,a)
    return y*e
class Track:
    def __init__(s,bpm,bars): s.b=60/bpm;s.n=int(round(bars*4*s.b*SR));s.x=np.zeros((s.n,2))
    def put(s,y,beat,vol,pan=0):
        i=int(beat*s.b*SR);idx=(i+np.arange(len(y)))%s.n  # tails wrap round, so the loop has no seam
        np.add.at(s.x[:,0],idx,y*vol*np.cos((pan+1)*np.pi/4));np.add.at(s.x[:,1],idx,y*vol*np.sin((pan+1)*np.pi/4))
    def save(s,name,wet=.2,peak=.5):
        t=np.arange(int(1.6*SR))/SR;F=np.fft.rfft(s.x,axis=0)
        ir=np.zeros((s.n,2));ir[:len(t)]=rng.normal(size=(len(t),2))*np.exp(-t*4.2)[:,None];ir[:len(t)]=np.cumsum(ir[:len(t)]-np.roll(ir[:len(t)],24,0),0)/24;ir/=np.sqrt((ir**2).sum(0))
        y=s.x+wet*np.fft.irfft(F*np.fft.rfft(ir,axis=0),s.n,axis=0);y=np.tanh(y/np.abs(y).max()*1.25)*peak
        z=y.astype(np.float32)
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-ac','1','-c:a','libmp3lame','-b:a','56k',f'{OUT}/{name}.mp3'],input=z.tobytes(),check=True)
        rms=np.sqrt((y**2).mean());print(name,round(s.n/SR,3),'s rms',round(20*np.log10(rms),1),'seam',float(np.abs(y[0]-y[-1]).max()),os.path.getsize(f'{OUT}/{name}.mp3'))
hum=lambda a=.012:rng.normal()*a
# Calm: F major, 74 bpm. Broken piano chords, a soft cello under them, a small tune in the second half.
t=Track(74,16);ch=[(41,[57,60,64,67]),(38,[57,60,65,69]),(46,[58,62,65,69]),(36,[58,60,64,67])]
for b in range(16):
    r,c=ch[b//2%4] if b<8 else ch[(b//1)%4]
    if b>=8:r,c=[ch[0],ch[1],ch[2],ch[3],ch[1],ch[2],ch[3],ch[0]][b-8]
    for k,i in enumerate([0,1,2,3,2,1]): t.put(play(piano,c[i],2.2,.6),b*4+k*.66+hum(),.34-.02*k,-.25+.1*i)
    t.put(play(piano,r+12 if r<40 else r,4,.8),b*4+hum(),.42,-.2);t.put(play(cello,r+12,t.b*4*.95,.9,.5),b*4,.11,.3)
    for q in (1,3): t.put(wood,b*4+q,.05,.4)
for b,m,d in [(8,72,1.5),(9.5,69,.5),(10,67,2),(12,69,1.5),(13.5,72,.5),(14,74,2),(16,72,1),(17,70,1),(18,69,2),(20,67,3),(24,69,1.5),(25.5,72,.5),(26,74,2),(28,76,1.5),(29.5,72,.5),(30,69,2)]: t.put(play(piano,m,d*t.b+.8,.6),32+b+hum(),.36,.2)
t.save('calm',.32)
# Groove: D dorian, 98 bpm. Plucky short cello bass, off-beat piano, wood and a light drum.
t=Track(98,16);prog=[(38,[60,65,69]),(43,[59,65,69]),(36,[59,64,67]),(45,[60,64,67])]
for b in range(16):
    r,c=prog[b//2%4]
    for q,o in [(0,0),(1.5,0),(2,7),(3.25,12),(3.5,10)]: t.put(play(spic,r+12+o,.35),b*4+q+(.04 if q%1 else 0)+hum(.006),.5 if q==0 else .36,-.1)
    for q in ([.5,1.75,2.5] if b%2 else [.5,2.5,3.5]):
        for m in c: t.put(play(piano,m,.28,.15),b*4+q+hum(.006),.2,.25)
    for q in np.arange(0,4,.5): t.put(wood if q%1 else wood2,b*4+q+(.05 if q%1 else 0),.13 if q%1 else .07,.45)
    for q in (0,2.5): t.put(kick[:int(.5*SR)]*np.linspace(1,0,int(.5*SR)),b*4+q,.34)
    for q in (1,3): t.put(clave,b*4+q,.09,-.4)
for s in (16,48):
    for b,m,d in [(0,74,.5),(.75,77,.5),(1.5,76,.5),(2.5,72,1),(4.5,74,.5),(5,69,1.5),(8,71,.5),(8.75,74,.5),(9.5,76,1),(11,72,.5),(12.5,72,.5),(13,74,2)]: t.put(play(piano,m,d*t.b,.3),s+b+hum(.006),.34,.1)
t.save('groove',.16)
# Fast: A minor, 138 bpm. Driving short strings, drums, violins that climb.
t=Track(138,16);prog=[(45,[69,72,76]),(41,[69,72,77]),(48,[67,72,76]),(43,[67,71,74])]
for b in range(16):
    r,c=prog[b//2%4]
    for k,o in enumerate([0,0,12,0,7,0,12,7]): t.put(play(spic,r+o,.2,.08),b*4+k*.5+hum(.004),.46 if k%4==0 else .3,-.25 if k%2 else .1)
    if b%2==0: t.put(timp[:int(1.2*SR)]*np.linspace(1,0,int(1.2*SR)),b*4,.26)
    for q in (0,2): t.put(kick[:int(.35*SR)]*np.linspace(1,0,int(.35*SR)),b*4+q,.36)
    for q in (1,3): t.put(clave,b*4+q,.12,.35)
    for q in np.arange(.5,4,1): t.put(wood,b*4+q,.13,-.4)
    if b>=8: t.put(play(vln,c[[0,1,2,1][b%4]]+0,t.b*4*.9,.3,.12),b*4,.17,.3)
    if b>=4:
        for k,i in enumerate([0,1,2,1]): t.put(play(piano,c[i]+(12 if b>=12 else 0),.3,.2),b*4+k+.5+hum(.004),.24,.15)
t.save('fast',.14)
