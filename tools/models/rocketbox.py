"""Loads one Microsoft Rocketbox avatar into an empty Blender scene and gives it web-sized materials."""

import bpy

MAX_TEXTURE = 1024
ROUGHNESS = 0.6
# the glTF exporter writes alphaMode MASK only when a "greater than" node cuts the alpha
HAIR_ALPHA_CUTOFF = 0.45


def import_model(folder, name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(folder / 'Export' / f'{name}.fbx'))
    rig = next(item for item in bpy.data.objects if item.type == 'ARMATURE')
    reset_pose(rig)
    return rig


def reset_pose(rig):
    rig.animation_data_clear()
    for bone in rig.pose.bones:
        bone.matrix_basis.identity()


def delete_body():
    for item in list(bpy.data.objects):
        if item.type != 'ARMATURE':
            bpy.data.objects.remove(item, do_unlink=True)


def shade_materials(textures):
    for material in bpy.data.materials:
        shade_material(material, textures)


def shade_material(material, textures):
    part = name_part(material)
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    output = tree.nodes.new('ShaderNodeOutputMaterial')
    shader = tree.nodes.new('ShaderNodeBsdfPrincipled')
    shader.inputs['Roughness'].default_value = ROUGHNESS
    tree.links.new(shader.outputs['BSDF'], output.inputs['Surface'])
    color = add_texture(tree, find_texture(textures, f'{part}_color.tga'))
    tree.links.new(color.outputs['Color'], shader.inputs['Base Color'])
    # hair too: three.js turns the normal of a back face round, which lights the inside of a hair card as a grey strip
    material.use_backface_culling = True
    if part == 'opacity':
        cut_alpha(tree, color, shader)
    else:
        add_normal_map(tree, find_texture(textures, f'{part}_normal.tga'), shader)


def name_part(material):
    name = material.name.lower()
    return next(part for part in ('opacity', 'head', 'body') if part in name)


def find_texture(textures, suffix):
    return next(path for path in textures.iterdir() if path.name.endswith(suffix))


def add_texture(tree, path):
    node = tree.nodes.new('ShaderNodeTexImage')
    node.image = load_image(path)
    return node


def load_image(path):
    image = bpy.data.images.load(str(path))
    width, height = image.size
    scale = MAX_TEXTURE / max(width, height)
    if scale < 1:
        image.scale(round(width * scale), round(height * scale))
    image.pack()
    return image


def cut_alpha(tree, color, shader):
    cut = tree.nodes.new('ShaderNodeMath')
    cut.operation = 'GREATER_THAN'
    cut.inputs[1].default_value = HAIR_ALPHA_CUTOFF
    tree.links.new(color.outputs['Alpha'], cut.inputs[0])
    tree.links.new(cut.outputs['Value'], shader.inputs['Alpha'])


def add_normal_map(tree, path, shader):
    texture = add_texture(tree, path)
    texture.image.colorspace_settings.name = 'Non-Color'
    normal_map = tree.nodes.new('ShaderNodeNormalMap')
    tree.links.new(texture.outputs['Color'], normal_map.inputs['Color'])
    tree.links.new(normal_map.outputs['Normal'], shader.inputs['Normal'])
