# Picture(s) -> coloured shape. Uses only TRELLIS's MIT/Apache core: no nvdiffrast, diff_gaussian_rasterization or diffoctreerast.
import sys, os, types, json, time, gc
os.environ.update(ATTN_BACKEND='sdpa', SPARSE_ATTN_BACKEND='xformers', SPCONV_ALGO='native')
import numpy as np, torch
from PIL import Image
R = 'D:/Devtech/trellis'; sys.path.insert(0, R + '/app/code')
class Absent(types.ModuleType):
    def __getattr__(s, k):
        if k.startswith('__'): raise AttributeError(k)
        return lambda *a, **k2: None
for n in ('kaolin', 'kaolin.utils', 'kaolin.utils.testing', 'utils3d', 'rembg'): sys.modules[n] = Absent(n)
sys.modules['kaolin.utils.testing'].check_tensor = lambda t, shape=None, dtype=None, device=None, throw=True: shape is None or (t.ndim == len(shape) and all(b is None or a == b for a, b in zip(t.shape, shape)))
for n, d in (('trellis', ''), ('trellis.representations', '/representations'), ('trellis.pipelines', '/pipelines'), ('trellis.utils', '/utils')):  # skip the package start-up code, which pulls in the renderers
    m = types.ModuleType(n); m.__path__ = [R + '/app/code/trellis' + d]; sys.modules[n] = m
from trellis.representations.mesh import MeshExtractResult, SparseFeatures2Mesh
_r = sys.modules['trellis.representations']; _r.MeshExtractResult = MeshExtractResult
for k in ('Gaussian', 'Strivec', 'Octree'): setattr(_r, k, type(k, (), {}))  # other output kinds, never used here
ex = types.ModuleType('api_spz.core.exceptions'); ex.CancelledException = type('C', (Exception,), {}); sys.modules.update({'api_spz': types.ModuleType('api_spz'), 'api_spz.core': types.ModuleType('api_spz.core'), 'api_spz.core.exceptions': ex})
from trellis import models
from trellis.modules import sparse as sp
from trellis.pipelines import samplers
out, seeds, pics = sys.argv[1], [int(x) for x in sys.argv[2].split(',')], sys.argv[3:]
cfg = json.load(open(R + '/model/pipeline.json'))['args']; t0 = time.time(); say = lambda *a: print(f'[{time.time() - t0:5.1f}s]', *a, f'gpu peak {torch.cuda.max_memory_allocated() / 1e9:.1f} GB', flush=True)
def load(k): m = models.from_pretrained(f"{R}/model/{cfg['models'][k]}").eval().cuda(); return m
def drop(): gc.collect(); torch.cuda.empty_cache()
def prep(f):
    im = np.array(Image.open(f).convert('RGBA')).astype(np.float32); a = im[..., 3]; ys, xs = np.where(a > 200); cx, cy, s = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, int(max(np.ptp(xs), np.ptp(ys)) * 1.2)
    c = Image.fromarray(im.astype(np.uint8)).crop((int(cx - s / 2), int(cy - s / 2), int(cx + s / 2), int(cy + s / 2))).resize((518, 518), Image.LANCZOS); c = np.array(c).astype(np.float32) / 255; return torch.from_numpy(c[..., :3] * c[..., 3:]).permute(2, 0, 1)
def shapes_from_pictures():
    sys.path.insert(0, R + '/dino/code'); from dinov2.hub.backbones import dinov2_vitl14_reg
    dino = dinov2_vitl14_reg(pretrained=False); dino.load_state_dict(torch.load(R + '/dino/dinov2_vitl14_reg4_pretrain.pth', map_location='cpu', weights_only=True)); dino.eval().cuda()
    x = torch.stack([prep(f) for f in pics]).cuda(); mu, sd = (torch.tensor(v, device='cuda')[None, :, None, None] for v in ([.485, .456, .406], [.229, .224, .225])); cond = dino((x - mu) / sd, is_training=True)['x_prenorm']; cond = torch.nn.functional.layer_norm(cond, cond.shape[-1:]); del dino; drop(); say('pictures read')
    def sampler(kind, turns):
        c = cfg[kind + '_sampler']; s = getattr(samplers, c['name'])(**c['args']); base = s._inference_model; n = [0]
        def step(model, x_t, t, cond, **k): i = n[0] % len(cond); n[0] += 1; return base(model, x_t, t, cond=cond[i:i + 1], **k)
        if turns > 1: s._inference_model = step
        return s, c['params']
    neg = torch.zeros_like(cond[:1]); shapes = {}; flow, dec = load('sparse_structure_flow_model'), load('sparse_structure_decoder'); dt = next(flow.parameters()).dtype
    for sd_ in seeds:
        torch.manual_seed(sd_); s, p = sampler('sparse_structure', len(pics)); r = flow.resolution; z = s.sample(flow, torch.randn(1, flow.in_channels, r, r, r).cuda(), cond=cond, neg_cond=neg, **{**p, 'steps': 24}, verbose=False).samples; shapes[sd_] = torch.argwhere(dec(z) > 0)[:, [0, 2, 3, 4]].int()
    del flow, dec, z; drop(); say('rough shapes', {k: len(v) for k, v in shapes.items()}); flow = load('slat_flow_model'); lat = {}
    for sd_, co in shapes.items():
        torch.manual_seed(sd_); s, p = sampler('slat', len(pics)); l = s.sample(flow, sp.SparseTensor(feats=torch.randn(co.shape[0], flow.in_channels).cuda(), coords=co), cond=cond, neg_cond=neg, **{**p, 'steps': 24}, verbose=False).samples; nz = cfg['slat_normalization']; lat[sd_] = l * torch.tensor(nz['std'])[None].cuda() + torch.tensor(nz['mean'])[None].cuda()
    del flow; drop(); torch.save({k: (l.feats.cpu(), l.coords.cpu()) for k, l in lat.items()}, out + '-latent.pt'); say('detail')
if pics:
    with torch.no_grad(): shapes_from_pictures()
with torch.no_grad():
    lat = {k: sp.SparseTensor(feats=f.cuda(), coords=c.cuda()) for k, (f, c) in torch.load(out + '-latent.pt').items() if k in seeds}; dec = load('slat_decoder_mesh')
    for sd_, l in lat.items():
        m = dec(l)[0]; np.savez_compressed(f'{out}-{sd_}.npz', v=m.vertices.float().cpu().numpy(), f=m.faces.cpu().numpy(), c=m.vertex_attrs[:, :3].float().cpu().numpy()); say('seed', sd_, 'points', len(m.vertices), 'faces', len(m.faces)); del m; drop()
