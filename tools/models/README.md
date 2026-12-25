# 3D models and animations

`build.py` turns Microsoft Rocketbox avatars and Quaternius animations into the files of the 3D mode:

- `public/tenkaichi/fighters/<model>.glb`, one per model named in `roster.json`, without animations
- `public/tenkaichi/anims.glb`, the clips every model shares: moving, fighting and reacting

Clips come from three places:

- copied from the two Quaternius libraries: `LIBRARIES` in `build.py` (a `Cut` takes a stretch of one; frames are at 30 a second)
- floating, which the libraries lack: `float_clips.py` poses `hover` and `fly` from the idle stance; change the angles in `FLOATS`
- the kick, the hook, the smash, the reactions, the entrance, victory, defeat and the rest: key poses in `fight_poses.py`, turned into clips by `fight_clips.py`
- the steps sideways and backwards: `GAITS` in `step_clips.py`, worked out frame by frame so that planted feet do not slide

`src/tenkaichi/view/fighter/clips.js` says when each plays. A blow's row there gives the stretch of the clip in which the limb is out, so look at it again after retiming a blow; `tests/tenkaichi-animation.test.js` fails when it no longer fits.

The sources are large and stay outside the repository.

## Download once

Into one folder, `E:\ntp-3d-tools` unless `NTP_3D_TOOLS` says otherwise:

| What | From | To |
|---|---|---|
| Blender 4.5.9, portable zip | https://download.blender.org/release/Blender4.5/ | `blender\` |
| `Export/` and `Textures/` of every model in `roster.json`: under `Adults/` `Male_Adult_01`, `Male_Adult_02`, `Male_Adult_05`, `Male_Adult_06`, `Male_Adult_07`, `Male_Adult_08`, `Male_Adult_10`, `Male_Adult_11`, `Male_Adult_13`, `Male_Adult_14`, `Male_Adult_16`, `Male_Adult_20`; under `Professions/` `Business_Male_01`, `Business_Male_03`, `Business_Male_04`, `Business_Male_06`, `Sports_Male_02`, `Sports_Male_04` | https://github.com/microsoft/Microsoft-Rocketbox, under `Assets/Avatars/` | `rocketbox\<model>\Export\` and `rocketbox\<model>\Textures\` |
| Universal Animation Library, Standard (the Godot `.glb` is used) | https://quaternius.com | `anims\ual1\` |
| Universal Animation Library 2, Standard (`Unreal-Godot\UAL2_Standard.glb` is used) | https://quaternius.com | `anims\ual2\` |

From `Export/` only `<model>.fbx` is needed, not the `_facial` one, and from `Textures/` only the `_color.tga` and `_normal.tga` files, not the `_specular.tga` ones.

## Rebuild

From the repository root, in PowerShell:

```powershell
E:\ntp-3d-tools\blender\blender-4.5.9-windows-x64\blender.exe --background --factory-startup --python-exit-code 3 --python tools\models\build.py
```

It takes about a minute. After a change to the clips only, add `-- --anims-only` to the command: it rebuilds `anims.glb` and leaves the fighter files alone. Then run `npm test`: `tests/tenkaichi-assets.test.js` checks the result.

## Not built here

The arena textures in `public/tenkaichi/arena/` are Poly Haven downloads at 1k, committed as they are: the HDR of `kloofendal_48d_partly_cloudy_puresky` (saved as `sky.hdr`) and the diffuse, OpenGL normal and ARM JPGs of `rocky_terrain_02` (saved as `ground_Diffuse.jpg`, `ground_nor_gl.jpg`, `ground_arm.jpg`). `public/tenkaichi/LICENSES.md` is written by hand; update it when a source changes.

## Which fighter wears which model

`roster.json` maps a fighter's key (the lower-case name) to a model. A new model needs its folder under `rocketbox\`, an entry there and a line in `LICENSES.md`. `anims.glb` is made on the armature of `Sports_Male_04`; a model must have the same bone names and rest pose, so only the male adult bodies fit (`Male_Adult_*`, `Business_Male_*`, `Sports_Male_*` and the other male professions), not the female or child ones. `rocketbox.py` knows the body, head and hair materials, so a model with a helmet, a weapon or other equipment will not build. The mask covers the face but not the head, so pick hair of the fighter's colour: the player mostly sees it from behind.
