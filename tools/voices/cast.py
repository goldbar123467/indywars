"""Circle City casting and pronunciation for Kokoro v1.0, en-us."""

import re

# Primary and secondary style IDs, primary share, speech rate multiplier.
# Keep each host's blend consistent across live segments and story scenes.
CAST: dict[str, tuple[str, str, float, float]] = {
    "dez": ("am_michael", "am_puck", 0.75, 0.98),
    "kit": ("af_heart", "af_kore", 0.71, 1.04),
    "mags": ("af_bella", "af_nova", 0.78, 1.10),
    "nell": ("af_kore", "af_sarah", 0.82, 0.97),
    "bea": ("af_sarah", "af_heart", 0.72, 1.01),
    "victor": ("am_fenrir", "am_onyx", 0.76, 0.94),
    "cass": ("am_puck", "am_echo", 0.80, 1.08),
    "sonny": ("am_liam", "am_fenrir", 0.60, 0.95),
    "loop": ("af_nicole", "af_heart", 0.63, 0.96),
    "narrator": ("af_aoede", "af_bella", 0.68, 1.05),
    "passenger": ("am_eric", "am_michael", 0.58, 1.03),
}

# Absolute tempo for moments that break a character's usual cadence.
DELIVERY = {
    "scene-6-0": 0.93,   # Kit admits taking the money.
    "scene-8-4": 0.91,   # Mags notices the fix.
    "scene-10-2": 0.89,  # Dez has explicitly asked Kit to say it slowly.
    "scene-12-0": 0.90,  # Nell goes on record.
    "scene-14-3": 0.89,  # Dez answers Victor's offer.
}

_READINGS = {
    "Monon": "Moe-non",
    "Mass Ave": "Mass Av",
    # eSpeak treats both verbs in Cass's tip about the studio as nouns.
    "records pit radio": "recoards pit radio",
    "producer lives": "producer livz",
    "on bass": "on base",
    "CircleGo": "Circle Go",
    "SalesFarce": "Sales Farce",
    "GrubHoosier": "Grub Hoosier",
    "St. Ember": "Saint Ember",
    "CCPD": "C C P D",
    "WRPL": "W R P L",
    "WREV": "W R E V",
    "WFLD": "W F L D",
    "WLOP": "W L O P",
    "WBRK": "W B R K",
}
_TERMS = re.compile(r"\b(?:" + "|".join(map(re.escape, _READINGS)) + r")\b")


def spoken_text(text: str) -> str:
    """Expand whole terms only for synthesis. Time cues use the original caption."""
    return _TERMS.sub(lambda match: _READINGS[match[0]], text.replace("’", "'"))
