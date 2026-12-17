"""Animate the stills of the two promotional films with LTX (local app, LTX Desktop Remote), one shot at a time under the shared heavy lock.
~/AI-Studio/.venv/bin/python video/clips.py [ids…] [--force]  -> clips/<id>.mp4, clips/<id>/0001.jpg…, clips/clips.json"""
import json, os, subprocess, sys, time, zlib
from pathlib import Path
sys.path.insert(0, str(Path.home() / 'AI-Studio/adapters'))
from aistudio.ltx import LtxRemoteClient
from aistudio.heavy_lock import heavy_job
H = Path(__file__).resolve().parent; CL = H / 'clips'; CL.mkdir(exist_ok=True); FF = str(Path.home() / 'AI-Studio/bin/ffmpeg')
A = ' Warm 3D animated feature film, soft golden light, characters keep their exact design and faces, gentle subtle acting, smooth slow motion, one continuous shot. Nobody new enters. No text.'
B = ' Cinematic film, navy and gold light, natural subtle human motion, shallow depth of field, slow and dignified, one continuous shot. Nobody new enters. No text.'
NEG = 'camera shake, cut, morphing, extra limbs, extra fingers, distorted face, melting, blurry, text, letters, subtitles, flicker, fast motion, logo, watermark'
S = {
 'a1': (6, 'static', 'The boy slowly turns the glass of water in his hand and looks through it with wonder, then blinks. The mother looks down at the glowing golden envelope in her hands and smiles softly. The light of the envelope pulses gently.' + A),
 'a2': (5, 'static', 'The old man on the bench turns his head slowly and looks along the empty street, waiting, then looks down at the glowing envelope in his hand. Leaves move a little in the evening wind.' + A),
 'a2b': (5, 'static', 'The young woman has just let go of the glowing golden envelope; it floats away through the open window into the night, leaving small sparks of light. She follows it with her eyes and smiles.' + A),
 'a4': (6, 'dolly_in', 'Thousands of small glowing envelopes rise from the houses and flow like a river of light across the evening sky towards the horizon, drifting gently. The windows of the town glow, the sea shimmers.' + A),
 'a5': (6, 'dolly_in', 'Glowing envelopes fly out of the open drawers, trailing threads of light, and settle one after another on the bright stack in the middle of the round table. The stack glows stronger.' + A),
 'a6': (6, 'static', 'The four people stand together and look up at the constellation of golden lights in the evening sky; the lights twinkle and the thin lines between them draw themselves slowly. The boy points. Hair and clothes move a little in the breeze.' + A),
 'b1': (5, 'static', 'The woman writes slowly on the paper under the warm desk lamp, pauses, lifts her eyes slightly in thought, and goes on writing. Small golden specks of light float above the paper.' + B),
 'b2': (5, 'static', 'The man on the ladder gently pulls a file from the shelf, opens it a little and looks inside with attention. Golden specks of light float through the sun beams of the archive.' + B),
 'b3': (5, 'dolly_in', 'Streams of golden lights rise from the shelves on both sides and flow along the great hall towards the bright arch at its end. The small person in the middle stands and watches.' + B),
 'b4': (8, 'static', 'The group stands still at the railing and looks over the hills at night; waves of golden lights slowly light up across the hills, one hill after another. Clothes move a little in the wind.' + B),
 'b5': (8, 'static', 'Close portrait of the woman with glasses: she breathes, blinks, and her eyes move slowly as if reading something in the air, then a thoughtful calm look. Golden specks of light drift slowly around her.' + B),
 'b6': (5, 'static', 'People of all ages walk calmly towards the wide open doors of the bright stone building at golden hour. The doors glow from the inside, the leaves of the tree move.' + B),
}
jf = CL / 'jobs.json'; jobs = json.loads(jf.read_text()) if jf.exists() else {}; cf = CL / 'clips.json'; force = '--force' in sys.argv; only = [a for a in sys.argv[1:] if not a.startswith('--')]
c = LtxRemoteClient()
for k, (d, cam, text) in S.items():
    out = CL / f'{k}.mp4'
    if (only and k not in only) or (out.exists() and not force): continue
    t0 = time.time()
    with heavy_job(f'foi film {k}', wait_seconds=6 * 3600):
        inp = CL / f'.{k}.jpg'; subprocess.run([FF, '-v', 'error', '-y', '-i', str(H / f'art/img/{k}.png'), '-vf', 'scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080', '-q:v', '2', str(inp)], check=True)
        p = c.build_i2v_params(prompt=text, resolution='720p', duration=d, fps=24, aspect_ratio='16:9', camera_motion=cam, seed=zlib.crc32(k.encode()) % 100000 + (int(time.time()) % 97 if force else 0), negative_prompt=NEG)
        g = c._json('POST', '/api/generations/image-to-video', {'params': p, 'inputs': {'startFrame': {'assetId': c.upload_image(inp)['id']}}}); jobs[k] = {'id': g['id'], 'seed': p.get('seed')}; jf.write_text(json.dumps(jobs, indent=1))
        f = c.wait(g['id'])
        if f.status != 'succeeded': print('FAIL', k, f.status, f.raw.get('error'), flush=True); continue
        c.download_output(g['id'], out)
    dr = CL / k; dr.mkdir(exist_ok=True)
    for x in dr.glob('*.jpg'): x.unlink()
    subprocess.run([FF, '-v', 'error', '-y', '-i', str(out), '-vf', 'scale=1920:1080:flags=lanczos', '-q:v', '2', str(dr / '%04d.jpg')], check=True)
    n = json.loads(cf.read_text()) if cf.exists() else {}; n[k] = len(list(dr.glob('*.jpg'))); cf.write_text(json.dumps(n)); print('ok', k, n[k], 'frames', round(time.time() - t0), 's', flush=True); time.sleep(15)
