"""Check public PCM and visemes independently of the synthesis environment.

Run the voice library's provenance checks at synthesis time. The theatre gets
only the resulting dialogue and timing files, never references or embeddings.
"""

import json
from pathlib import Path
import sys
import wave

import numpy as np


def validate(path, start, finish):
    manifest = path.with_suffix('.json')
    assert not path.is_symlink() and not manifest.is_symlink()
    rows = json.loads(manifest.read_bytes())
    assert rows[0]['start'] == start and rows[-1]['end'] + 1500 == finish
    with wave.open(str(path)) as reader:
        assert (reader.getnchannels(), reader.getsampwidth(), reader.getframerate()) == (1, 2, 24000)
        assert reader.getnframes() == (finish - start) * 24
        samples = np.frombuffer(reader.readframes(reader.getnframes()), '<i2')
        assert len(samples) == reader.getnframes()
    cursor = silent = voiced = 0
    for row in rows:
        key = row['id']
        if row['source'] == 'subtitle':
            assert not row['jaw'] and row['mixed_ms'] == 0, key
            silent += 1
            continue
        assert row['source'] == 'synthetic' and row.get('reference') != key, key
        assert all(type(row[k]) is int for k in ['mix_start', 'mixed_ms']), key
        assert abs(row['mix_start'] - row['start']) <= 160, key
        first = (row['mix_start'] - start) * 24
        end = first + 24 * row['mixed_ms']
        assert cursor - 24 <= first < end <= len(samples) and first >= 0, key
        assert not samples[cursor:first].any() and samples[first:end].any(), key
        jaw = row['jaw']
        assert all(type(v) is int and 0 <= v <= 15 for v in jaw) and max(jaw) > 0, key
        assert abs(len(jaw) * 40 - row['mixed_ms']) <= 40, key
        chunk = samples[first:min(end, first + len(jaw)*960)].astype('float64') / 32768
        padded = np.pad(chunk, (0, len(jaw)*960 - len(chunk)))
        rms = np.sqrt(np.mean(padded.reshape(-1, 960)**2, axis=1))
        derived = np.clip(np.rint((rms-.009)*110), 0, 15)
        assert np.max(np.abs(derived - np.array(jaw))) <= 1, (key, 'jaw envelope')
        voiced += 1
        # Older masters round take lengths to the nearest millisecond.
        cursor = end + (0 if 'mode' in row else 24)
    assert voiced and not samples[cursor:].any()
    print(path.name, voiced, 'synthesized,', silent, 'caption-only')


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('This verification requires assertions')
    validate(Path(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]))