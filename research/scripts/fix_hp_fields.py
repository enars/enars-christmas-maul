"""Restores two fields build_data.py missed, straight from the map's unit data:
tower hit points (uhpm), and creep regeneration, which is off when the regeneration type (uhrt) is "none".
Wave 6 inherits the Ghoul's type "blight": it heals only on blight, and the map has none.
Usage: python3 -I fix_hp_fields.py w3u.json builders.json waves.json"""
import json, sys

raw = {u['id']: u['mods'] for u in json.load(open(sys.argv[1]))}

def rewrite(path, change):
    data = json.load(open(path))
    change(data)
    json.dump(data, open(path, 'w'), indent=1, ensure_ascii=False)

def towers(data):
    for element in data['elements']:
        for tower in element['towers']:
            hp = raw.get(tower['id'], {}).get('uhpm')
            if hp is not None:
                tower['hp'] = hp

def waves(data):
    for wave in data['waves']:
        kind = raw.get(wave['unitId'], {}).get('uhrt') or ('blight' if wave['baseUnit'] == 'ugho' else None)
        if kind in ('none', 'blight'):
            wave['hpRegen'] = 0
            wave['inheritedFromStock127a'] = [f for f in wave['inheritedFromStock127a'] if f != 'hpRegen']

rewrite(sys.argv[2], towers)
rewrite(sys.argv[3], waves)
