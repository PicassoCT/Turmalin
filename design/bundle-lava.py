"""Pack the matching camera views for offline review."""
from pathlib import Path
import base64,sys
root=Path(__file__).parent/'visual-review/lava'
s=(root/'index.html').read_text()
for f in ['../lava-target.jpg','gallery.jpg','surface.jpg','pier.jpg','high.jpg','previous.jpg','motion.mp4']:
    data=base64.b64encode((root/f).read_bytes()).decode()
    s=s.replace(f,'data:'+('video/mp4' if f.endswith('mp4') else 'image/jpeg')+';base64,'+data)
target=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]/'exports'/'viewers'/'Turmalin-Lava-Comparison.html'
target.parent.mkdir(parents=True,exist_ok=True)
target.write_text(s)
