# Blender: joined shape -> light mesh with a colour and a bump picture. Run through run.sh; reads <out>.npz
import bpy, sys, numpy as np, os
out = sys.argv[sys.argv.index('--') + 1]; d = np.load(out + '.npz'); V, F, C, part = d['v'], d['f'], d['c'], d['part']; GOAL = {0: 15000, 1: 13000}; drawn = 'fuv' in d.files; from mathutils.bvhtree import BVHTree; from mathutils import Vector; low = []; high = []
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 1; S.cycles.device = 'CPU'; S.render.threads_mode = 'FIXED'; S.render.threads = 8
def mesh(name, v, f): m = bpy.data.meshes.new(name); m.from_pydata(v.tolist(), [], f.tolist()); m.validate(); o = bpy.data.objects.new(name, m); S.collection.objects.link(o); m.shade_smooth(); return o
def only(*o): bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in o]; bpy.context.view_layer.objects.active = o[-1]
mat = bpy.data.materials.new('paint'); mat.use_nodes = True; T = mat.node_tree; T.nodes.clear(); a = T.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'col'; e = T.nodes.new('ShaderNodeEmission'); u = T.nodes.new('ShaderNodeOutputMaterial'); T.links.new(a.outputs[0], e.inputs[0]); T.links.new(e.outputs[0], u.inputs[0])
if drawn:  # paintings over the shape's own colour, each where it faces the painter
    def img(k): q = T.nodes.new('ShaderNodeTexImage'); q.image = bpy.data.images.load(f'{out}-{k}-skin.png'); q.image.colorspace_settings.name = 'Non-Color'; q.interpolation = 'Cubic'; q.extension = 'EXTEND'; return q
    last = a.outputs[0]
    for k, nm in (('fuv', 'front'), ('buv', 'back')): at = T.nodes.new('ShaderNodeVertexColor'); at.layer_name = k; sp = T.nodes.new('ShaderNodeSeparateColor'); im = img(nm); mx = T.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; T.links.new(at.outputs[0], im.inputs[0]); T.links.new(at.outputs[0], sp.inputs[0]); T.links.new(sp.outputs[2], mx.inputs[0]); T.links.new(last, mx.inputs[6]); T.links.new(im.outputs[0], mx.inputs[7]); last = mx.outputs[2]
    T.links.new(last, e.inputs[0])
flat = bpy.data.materials.new('target'); flat.use_nodes = True; N = flat.node_tree.nodes; tx = N.new('ShaderNodeTexImage'); N.active = tx
for k in (0, 1):
    m = (V[:, 2] > 1.475 if k else V[:, 2] < 1.515) if drawn else part == k; i = np.cumsum(m) - 1; f = i[F[m[F].all(1)]]; h = mesh(f'high{k}', V[m], f); at = h.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[C[m], np.ones(m.sum())].astype(np.float32).ravel()); h.data.materials.append(mat); high.append(h)
    if drawn:
        for q in ('fuv', 'buv'): at = h.data.color_attributes.new(q, 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[d[q][m], np.ones(m.sum())].astype(np.float32).ravel())
    l = h.copy(); l.data = h.data.copy(); l.name = f'low{k}'; S.collection.objects.link(l); only(l); w = l.modifiers.new('weld', 'WELD'); w.merge_threshold = 1e-5; g = l.modifiers.new('less', 'DECIMATE'); g.ratio = GOAL[k] / len(f); [bpy.ops.object.modifier_apply(modifier=x) for x in ('weld', 'less')]
    l.data.materials.clear(); l.data.materials.append(flat); me = l.data; co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); tri = np.array([p.vertices[:] for p in me.polygons]); flat_face = np.zeros(len(tri), bool)
    if k:  # the front of the face is laid out in one piece, straight on
        x0, x1, z0, z1 = d['face']; tree = BVHTree.FromPolygons(co.tolist(), tri.tolist()); T3 = co[tri]; ce = T3.mean(1); nn = np.cross(T3[:, 1] - T3[:, 0], T3[:, 2] - T3[:, 0]); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-12
        for t in np.where((ce[:, 0] > x0) & (ce[:, 0] < x1) & (ce[:, 2] > z0) & (ce[:, 2] < z1) & (nn[:, 1] < -.3))[0]: flat_face[t] = all(tree.ray_cast(Vector((q[0], -2, q[2])), Vector((0, 1, 0)))[2] == t for q in [ce[t]] + [ce[t] * .15 + T3[t, a] * .85 for a in range(3)])
        print('face triangles', flat_face.sum(), flush=True)
    me.polygons.foreach_set('select', ~flat_face); me.vertices.foreach_set('select', np.zeros(len(co), bool)); me.uv_layers.new(name='uv') if not me.uv_layers else None
    bpy.ops.object.mode_set(mode='EDIT'); bpy.context.tool_settings.mesh_select_mode = (False, False, True); bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=.003, area_weight=.4); bpy.ops.object.mode_set(mode='OBJECT')
    uv = me.uv_layers.active.data; q = np.empty(len(uv) * 2, np.float32); uv.foreach_get('uv', q); q = q.reshape(-1, 2); q[:, 0] = q[:, 0] * .494 + .003 + .5 * k; ls = np.repeat(flat_face, 3); q[:, 1] = q[:, 1] * ((.585 if drawn else .655) if k else .994) + ((.412 if drawn else .342) if k else .003); vi = np.empty(len(q), np.int32); me.loops.foreach_get('vertex_index', vi)
    if k: w = co[vi]; q[ls, 0] = .51 + (w[ls, 0] - x0 + .012) * 1.95; q[ls, 1] = .012 + (w[ls, 2] - z0 + .012) * 1.95
    uv.foreach_set('uv', q.ravel()); low.append(l); print('part', k, len(me.polygons), 'triangles', flush=True)
def bake(kind, size, name, **kw):
    im = bpy.data.images.new(name, size, size, float_buffer=False, is_data=True); im.generated_color = (.5, .5, 1, 1) if kind == 'NORMAL' else (0, 0, 0, 1); tx.image = im
    for k in (0, 1): only(high[k], low[k]); bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=.012, max_ray_distance=.03, margin=10, use_clear=False, **kw)
    im.filepath_raw = f'{out}-{name}.png'; im.file_format = 'PNG'; im.save(); print('baked', name, flush=True)
bake('EMIT', 2048, 'colour'); bake('NORMAL', 2048, 'bump')
P, Nn, U, I, K = [], [], [], [], []; base = 0
for k, l in enumerate(low):
    m = l.data; m.calc_loop_triangles(); n = len(m.loops); vi = np.empty(n, np.int32); m.loops.foreach_get('vertex_index', vi); co = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', co); no = np.empty(n * 3, np.float32); m.corner_normals.foreach_get('vector', no); uv = np.empty(n * 2, np.float32); m.uv_layers.active.data.foreach_get('uv', uv); t = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('loops', t)
    r = np.c_[co.reshape(-1, 3)[vi], no.reshape(-1, 3), uv.reshape(-1, 2)]; key, first, inv = np.unique(np.round(r, 5), axis=0, return_index=True, return_inverse=True); r = r[first]; P.append(r[:, :3]); Nn.append(r[:, 3:6]); U.append(r[:, 6:]); I.append(inv.ravel()[t] + base); K.append(np.full(len(r), k)); base += len(r)
far = {}
for lod, goal in ((1, (5200, 4300)), (2, (1700, 1300))):
    P2, I2, K2, b2 = [], [], [], 0
    for k in (0, 1):
        l = high[k].copy(); l.data = high[k].data.copy(); S.collection.objects.link(l); only(l); g = l.modifiers.new('less', 'DECIMATE'); g.ratio = goal[k] / len(l.data.polygons); bpy.ops.object.modifier_apply(modifier='less'); m = l.data; m.calc_loop_triangles(); co = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get('co', co); t = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('vertices', t); P2.append(co.reshape(-1, 3)); I2.append(t.reshape(-1, 3) + b2); K2.append(np.full(len(co) // 3, k)); b2 += len(co) // 3; bpy.data.objects.remove(l)
    far.update({f'v{lod}': np.vstack(P2), f'f{lod}': np.vstack(I2), f'part{lod}': np.concatenate(K2)}); print('far', lod, len(far[f'f{lod}']), 'triangles', flush=True)
np.savez(out + '-low.npz', **far, v=np.vstack(P), n=np.vstack(Nn), uv=np.vstack(U), f=np.concatenate(I).reshape(-1, 3), part=np.concatenate(K))
for o in high: bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath=out + '.blend', compress=True); print('ok', base, 'points')
