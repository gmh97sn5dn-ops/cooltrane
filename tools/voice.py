"""Records the spoken position names and cues as small MP3 files.
Needs: pip install kokoro-onnx soundfile, ffmpeg, and the two Kokoro model files (Apache-2.0) from
https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0
Usage: python tools/voice.py <folder with the model files>   (only missing files are made)"""
import json,subprocess,sys,pathlib,tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
root=pathlib.Path(__file__).resolve().parent.parent; m=pathlib.Path(sys.argv[1])
k=Kokoro(str(m/'kokoro-v1.0.int8.onnx'),str(m/'voices-v1.0.bin'))
SAY={'savasana':'ʃəvˈɑːsənə.'}; PHONEMES={'ʃəvˈɑːsənə.'}
CUES={'right':'Right side.','left':'Left side.','switch':'Switch sides.','warmup':'Warm up.','practice':'Exercise.','close':'Time to rest.','next':'Next.','done':'Session complete.'}
jobs=[(root/'positions'/d.name/'name.mp3',SAY.get(d.name,json.loads((d/'position.json').read_text())['name']+'.')) for d in sorted((root/'positions').iterdir()) if d.is_dir()]
(root/'cues').mkdir(exist_ok=True)
jobs+=[(root/'cues'/(c+'.mp3'),t) for c,t in CUES.items()]
for out,text in jobs:
    if out.exists(): continue
    a,sr=k.create(text,voice='af_heart',speed=.88,lang='en-us',is_phonemes=text in PHONEMES)
    i=np.where(np.abs(a)>.01)[0]; a=a[max(0,i[0]-600):i[-1]+2400]; a=a/np.abs(a).max()*.8
    with tempfile.NamedTemporaryFile(suffix='.wav') as w:
        sf.write(w.name,a,sr)
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',w.name,'-ac','1','-ar','24000','-b:a','32k','-map_metadata','-1',str(out)],check=True)
    print(out.parent.name,round(len(a)/sr,2),k.tokenizer.phonemize(text,'en-us'))
