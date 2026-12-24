# 3D models and animations

`build.py` turns Microsoft Rocketbox avatars and Quaternius animations into the files of the 3D mode:

- `public/tenkaichi/fighters/<model>.glb`, one per model named in `roster.json`, without animations
- `public/tenkaichi/anims.glb`, the clips every model shares: moving, fighting and reacting

Clips come from three places:

- copied from the two Quaternius libraries: `LIBRARIES` in `build.py` (a `Cut` takes a stretch of one; frames are at 30 a second)
- floating, which the libraries lack: `float_clips.py` poses `hover` and `fly` from the idle stance; change the angles in `FLOATS`
- the kick, the hook, the smash, the reactions and the rest: key poses in `fight_poses.py`, turned into clips by `fight_clips.py`

`src/tenkaichi/view/clips.js` says when each plays. A blow's row there gives the stretch of the clip in which the limb is out, so look at it again after retiming a blow; `tests/tenkaichi-animation.test.js` fails when it no longer fits.

The sources are large and stay outside the repository.

## Download once

Into one folder, `E:\ntp-3d-tools` unless `NTP_3D_TOOLS` says otherwise:

| What | From | To |
|---|---|---|
| Blender 4.5.9, portable zip | https://download.blender.org/release/Blender4.5/ | `blender\` |
| `Export/` and `Textures/` of `Professions/Sports_Male_04`, `Adults/Male_Adult_13`, `Adults/Male_Adult_08` | https://github.com/microsoft/Microsoft-Rocketbox, under `Assets/Avatars/` | `rocketbox\<model>\Export\` and `rocketbox\<model>\Textures\` |
| Universal Animation Library, Standard (the Godot `.glb` is used) | https://quaternius.com | `anims\ual1\` |
| Universal Animation Library 2, Standard (`Unreal-Godot\UAL2_Standard.glb` is used) | https://quaternius.com | `anims\ual2\` |

From `Export/` only `<model>.fbx` is needed, not the `_facial` one.

## Rebuild

From the repository root, in PowerShell:

```powershell
E:\ntp-3d-tools\blender\blender-4.5.9-windows-x64\blender.exe --background --factory-startup --python-exit-code 3 --python tools\models\build.py
```

It takes under a minute. Then run `npm test`: `tests/tenkaichi-assets.test.js` checks the result.

## Not built here

The arena textures in `public/tenkaichi/arena/` are Poly Haven downloads at 1k, committed as they are: the HDR of `kloofendal_48d_partly_cloudy_puresky` (saved as `sky.hdr`) and the diffuse, OpenGL normal and ARM JPGs of `rocky_terrain_02` (saved as `ground_Diffuse.jpg`, `ground_nor_gl.jpg`, `ground_arm.jpg`). `public/tenkaichi/LICENSES.md` is written by hand; update it when a source changes.

## Which fighter wears which model

`roster.json` maps a fighter's key (the lower-case name) to a model. A new model needs its folder under `rocketbox\`, an entry there and a line in `LICENSES.md`. `anims.glb` is made on the armature of `Sports_Male_04`; a model must have the same bone names and rest pose.
