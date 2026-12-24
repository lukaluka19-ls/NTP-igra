"""Removes animation tracks from a GLB that holds only nodes and animations."""

import json
import struct

GLTF_MAGIC = 0x46546C67
JSON_CHUNK = 0x4E4F534A
BINARY_CHUNK = 0x004E4942
HEADER_SIZE = 12
CHUNK_HEADER_SIZE = 8
FLOAT = 5126
FLOAT_SIZE = 4
COMPONENTS = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}


def strip_tracks(path, rotated, translated):
    """Keeps the rotation tracks of the nodes in `rotated` and the translation tracks of those in `translated`."""
    document, binary = read_glb(path)
    if any(document.get(key) for key in ('meshes', 'images')):
        raise ValueError(f'{path} holds more than nodes and animations')
    # the exporter writes a skin for every armature, which means nothing without a mesh
    document.pop('skins', None)
    kept = {'rotation': rotated, 'translation': translated}
    for animation in document['animations']:
        keep_channels(animation, document['nodes'], kept)
    write_glb(path, document, pack_accessors(document, binary))


def keep_channels(animation, nodes, kept):
    channels = [channel for channel in animation['channels']
                if nodes[channel['target']['node']]['name'] in kept.get(channel['target']['path'], ())]
    samplers = [animation['samplers'][channel['sampler']] for channel in channels]
    for index, channel in enumerate(channels):
        channel['sampler'] = index
    animation['channels'] = channels
    animation['samplers'] = samplers


def pack_accessors(document, binary):
    """Rebuilds the binary chunk from only the accessors the animations still use."""
    samplers = [sampler for animation in document['animations'] for sampler in animation['samplers']]
    used = sorted({sampler[end] for sampler in samplers for end in ('input', 'output')})
    packed = bytearray()
    accessors, views = [], []
    for old in used:
        accessor = document['accessors'][old]
        data = slice_accessor(accessor, document['bufferViews'], binary)
        views.append({'buffer': 0, 'byteOffset': len(packed), 'byteLength': len(data)})
        accessors.append({**accessor, 'bufferView': len(views) - 1, 'byteOffset': 0})
        packed += data
    renumbered = {old: new for new, old in enumerate(used)}
    for sampler in samplers:
        sampler['input'] = renumbered[sampler['input']]
        sampler['output'] = renumbered[sampler['output']]
    document['accessors'] = accessors
    document['bufferViews'] = views
    document['buffers'] = [{'byteLength': len(packed)}]
    return bytes(packed)


def slice_accessor(accessor, views, binary):
    view = views[accessor['bufferView']]
    if accessor['componentType'] != FLOAT or 'byteStride' in view or 'sparse' in accessor:
        raise ValueError('only tightly packed float tracks are supported')
    start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    length = accessor['count'] * COMPONENTS[accessor['type']] * FLOAT_SIZE
    return binary[start:start + length]


def read_glb(path):
    data = path.read_bytes()
    json_length = struct.unpack_from('<I', data, HEADER_SIZE)[0]
    json_start = HEADER_SIZE + CHUNK_HEADER_SIZE
    binary_start = json_start + json_length + CHUNK_HEADER_SIZE
    document = json.loads(data[json_start:json_start + json_length])
    return document, data[binary_start:]


def write_glb(path, document, binary):
    text = pad(json.dumps(document, separators=(',', ':')).encode('utf-8'), b' ')
    binary = pad(binary, b'\0')
    total = HEADER_SIZE + CHUNK_HEADER_SIZE + len(text) + CHUNK_HEADER_SIZE + len(binary)
    path.write_bytes(b''.join([
        struct.pack('<III', GLTF_MAGIC, 2, total),
        struct.pack('<II', len(text), JSON_CHUNK), text,
        struct.pack('<II', len(binary), BINARY_CHUNK), binary,
    ]))


def pad(data, filler):
    return data + filler * (-len(data) % 4)
