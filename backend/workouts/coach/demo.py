import json
import math
import random
import re
import zlib
from collections import defaultdict
from datetime import datetime

from django.utils import timezone

from .base import RecommendationDraft, VersionDraft
from .moves import AREA_PATTERNS, AVAILABLE, GEAR_WORDS, MOVES, REGISTRY

STYLE = {
    "strength": "lift",
    "hypertrophy": "lift",
    "circuit": "cond",
    "hiit": "cond",
    "mobility": "mobility",
    "yoga": "yoga",
    "cardio": "cardio",
}
TYPE_LABEL = {
    "strength": "Strength",
    "hypertrophy": "Hypertrophy",
    "cardio": "Cardio",
    "hiit": "HIIT",
    "circuit": "Circuit",
    "mobility": "Mobility Flow",
    "yoga": "Yoga Flow",
}
AREA_LABEL = {
    "full": "Full-Body",
    "upper": "Upper-Body",
    "lower": "Lower-Body",
    "core": "Core",
    "arms": "Arm and Shoulder",
}
STYLE_LINE = {
    ("strength", "easy"): "Moderate loads and crisp technique to build a base.",
    ("strength", "medium"): "Heavy sets of five with long rests to build maximal strength.",
    ("strength", "hard"): "Heavy triples with full recoveries; every rep should be sharp.",
    ("hypertrophy", "easy"): "Controlled sets of 12 to learn the movements and build muscle.",
    ("hypertrophy", "medium"): "Sets of 10 close to failure with short rests for muscle growth.",
    ("hypertrophy", "hard"): "Heavy sets of eight with high volume and tight rests.",
    ("circuit", "easy"): "Easy rounds with generous rests to keep your form clean.",
    ("circuit", "medium"): "Steady rounds that keep your heart rate up while you build strength.",
    ("circuit", "hard"): "Fast rounds with minimal rest that test your conditioning.",
    ("hiit", "easy"): "Short work intervals with long rests to build your engine safely.",
    ("hiit", "medium"): "Intervals of hard work with brief recoveries.",
    ("hiit", "hard"): "All-out intervals with short recoveries.",
    ("cardio", "easy"): "Conversational pace throughout to build your aerobic base.",
    ("cardio", "medium"): "Steady effort at a pace where you can speak in short sentences.",
    ("cardio", "hard"): "Hold a hard but sustainable pace and breathe rhythmically.",
    ("mobility", "easy"): "Gentle holds to open up stiff areas.",
    ("mobility", "medium"): "Longer holds that target the tightest areas.",
    ("mobility", "hard"): "Deep, slow holds for range you can use under load.",
    ("yoga", "easy"): "Short, supported holds with calm breathing.",
    ("yoga", "medium"): "Steady holds that build strength and flexibility.",
    ("yoga", "hard"): "Long holds that challenge balance and endurance.",
}
SCALE = {"easy": 0.75, "medium": 1.0, "hard": 1.25}
LIFT_RX = {
    "strength": {
        "sets": {"easy": 3, "medium": 4, "hard": 5},
        "reps": {"easy": "8", "medium": "5", "hard": "3"},
        "rest": {"easy": 120, "medium": 150, "hard": 180},
    },
    "hypertrophy": {
        "sets": {"easy": 3, "medium": 3, "hard": 4},
        "reps": {"easy": "12", "medium": "10", "hard": "8"},
        "rest": {"easy": 60, "medium": 75, "hard": 90},
    },
}
CIRCUIT_RX = {
    "sets": {"easy": 2, "medium": 3, "hard": 4},
    "reps": {"easy": "10", "medium": "12", "hard": "15"},
    "rest": {"easy": 30, "medium": 20, "hard": 15},
}
HIIT_RX = {
    "sets": {"easy": 3, "medium": 4, "hard": 5},
    "work": {"easy": 30, "medium": 40, "hard": 45},
    "rest": {"easy": 30, "medium": 20, "hard": 15},
}
NOUN = {
    "lift": "exercises",
    "cond": "exercises",
    "cardio": "blocks",
    "mobility": "stretches",
    "yoga": "poses",
}
STEPS = ["easy", "medium", "hard"]
PREFERRED = {
    "full_gym": {"gym"},
    "dumbbells": {"dumbbell"},
    "home_basic": {"dumbbell", "band"},
    "bodyweight": {"body"},
}

_ACHE = (
    r"(?:tight\w*|sore\w*|stiff\w*|achy|aching|aches?|pain\w*|hurt\w*|injur\w+|strain\w*"
    r"|tweak\w*|spasm\w*|on fire|killing me)"
)
# "back is tight", "back's sore", "back pain": the back, a linking word, then the complaint.
_BACK_STATE = (
    r"(?:['\u2019]s| (?:is|feels?|was|has been|keeps|gets))?"
    rf"(?: (?:a bit|a little|really|very|so|too))? {_ACHE}"
)
# "tight lower back", "tweaked my back", "bad back": the complaint, then the back.
_BACK_DESCRIBED = (
    rf"\b(?:{_ACHE}|bad|pulled)(?: in)?(?: (?:my|the|a))?(?: (?:lower|upper|mid))? back\b"
)
FLAG_PATTERNS = {
    "jump": re.compile(r"\bjump\w*|\bplyo\w*|\bhop\w*|\bimpact\b|\bbound\w*"),
    "knee": re.compile(r"\bknees?\b"),
    "shoulder": re.compile(r"\bshoulders?\b|\boverhead\b"),
    "back": re.compile(rf"\bback{_BACK_STATE}\b|{_BACK_DESCRIBED}"),
}
LOOSE_BACK = re.compile(r"\bback\b|\blumbar\b|\bdisc\b|\bsciatica\b|\bspine\b")
_WORD = r"(?!(?:and|or|but|please|for|because|on|my|the|any|more)\b)[a-z\-]+"
AVOID = re.compile(
    rf"\b(?:no|without|skip|avoid|remove|drop|ditch)\s+(?:the |any )?"
    rf"({_WORD}(?: {_WORD}){{0,2}})"
)
SHORTER = re.compile(r"\bshorter\b|\bless time\b|\bquick(?:er)?\b|\bfewer\b|\bcut it down\b")
HARDER = re.compile(
    r"\bharder\b|\btougher\b|\bmore intense\b|\bchalleng\w+|\bheavier\b|\bstep it up\b"
)
EASIER = re.compile(
    r"\beasier\b|\blighter\b|\btoo hard\b|\btoo much\b|\bgentler\b|\bscale (?:it )?back\b"
)
LOW_IMPACT = re.compile(r"\blow[- ]impact\b")

BY_PATTERN = defaultdict(list)
for _move in MOVES:
    BY_PATTERN[_move.pattern].append(_move)

FAMILY = {
    **dict.fromkeys(["squat", "hinge", "lunge", "legacc"], "lower"),
    **dict.fromkeys(["push", "press", "pull", "arms"], "upper"),
}
PATTERN_STYLE = {}
for _style, _areas in AREA_PATTERNS.items():
    for _patterns in _areas.values():
        for _p in _patterns:
            PATTERN_STYLE[_p] = _style


def _family(pattern):
    return FAMILY.get(pattern, pattern)


def _flags_in(text, loose_back=False):
    text = text.lower()
    found = {flag for flag, rx in FLAG_PATTERNS.items() if rx.search(text)}
    if loose_back and LOOSE_BACK.search(text):
        found.add("back")
    return found


def _singular(phrase):
    return " ".join(word.rstrip("s") for word in phrase.split())


def _phrases(text):
    parts = re.split(r"[,;\n]", text.lower())
    return [part.strip() for part in parts if part.strip()]


def _area_of(target_area):
    text = target_area.lower().replace("lower back", "back")
    for area, words in (
        ("core", ("core", "abs", "ab ", "midsection")),
        ("arms", ("arm", "bicep", "tricep")),
        ("lower", ("leg", "glute", "quad", "hamstring", "calf", "calves", "lower")),
        ("upper", ("upper", "chest", "back", "shoulder", "lat", "push", "pull")),
    ):
        if any(word in f"{text} " for word in words):
            return area
    return "full"


def _round5(value):
    return max(15, int(round(value / 5) * 5))


def _reps_text(reps, per_side):
    return f"{reps} each side" if per_side else reps


def _exercise(move, section, sets=None, reps=None, duration=None, rest=None):
    return {
        "name": move.name,
        "section": section,
        "sets": sets,
        "reps": reps,
        "duration_seconds": duration,
        "rest_seconds": rest,
        "cue": move.cue,
    }


def _seconds(ex):
    sets = ex["sets"] or 1
    work = ex["duration_seconds"] or 0
    if not work and ex["reps"]:
        numbers = [int(n) for n in re.findall(r"\d+", ex["reps"])]
        work = max(numbers, default=10) * 4 * (2 if "each side" in ex["reps"] else 1)
    return sets * (work + (ex["rest_seconds"] or 0))


def _main_rx(move, section_type, difficulty, length):
    if section_type in LIFT_RX:
        table = LIFT_RX[section_type]
        sets = table["sets"][difficulty] + (1 if length >= 75 else -1 if length <= 30 else 0)
        sets = min(6, max(2, sets))
        if move.timed:
            return _exercise(move, "main", sets, None, _round5(move.timed * SCALE[difficulty]), 60)
        if move.tier == "a":
            return _exercise(
                move, "main", max(2, sets - 1), _reps_text("12-15", move.per_side), None, 60
            )
        reps = _reps_text(table["reps"][difficulty], move.per_side)
        return _exercise(move, "main", sets, reps, None, table["rest"][difficulty])
    if section_type == "circuit":
        sets = CIRCUIT_RX["sets"][difficulty] + (1 if length >= 50 else 0)
        rest = CIRCUIT_RX["rest"][difficulty]
        if move.timed:
            return _exercise(
                move, "main", sets, None, _round5(move.timed * SCALE[difficulty]), rest
            )
        reps = _reps_text(CIRCUIT_RX["reps"][difficulty], move.per_side)
        return _exercise(move, "main", sets, reps, None, rest)
    if section_type == "hiit":
        sets = HIIT_RX["sets"][difficulty] + (1 if length >= 45 else 0)
        work = HIIT_RX["work"][difficulty]
        return _exercise(move, "main", sets, None, work, HIIT_RX["rest"][difficulty])
    if section_type == "mobility":
        return _exercise(move, "main", 2, None, _round5(move.timed * SCALE[difficulty]), 15)
    return _exercise(move, "main", 1, None, _round5(move.timed * SCALE[difficulty]), None)


def _support_rx(move, section):
    reps = "each side" if move.per_side else None
    return _exercise(move, section, 1, reps, move.timed, None)


class _Plan:
    def __init__(self, profile, request, recent):
        self.request = request
        self.wtype = request["workout_type"]
        self.difficulty = request["difficulty"]
        self.length = request["length_minutes"]
        self.style = STYLE[self.wtype]
        self.area = _area_of(request.get("target_area", ""))
        self.equipment = request["equipment"]
        self.available = AVAILABLE[self.equipment]
        exclude = request.get("exclude", "")
        self.flags = _flags_in(exclude) | _flags_in(profile.injuries or "", loose_back=True)
        self.profile_flags = _flags_in(profile.injuries or "", loose_back=True)
        self.keywords = [_singular(p) for p in _phrases(exclude) if not _flags_in(p) and len(p) > 2]
        self.includes = [p.rstrip("s") for p in _phrases(request.get("include", "")) if len(p) > 2]
        self.recent_names = (
            {e["name"] for e in recent[0]["version"]["exercises"]} if recent else set()
        )
        seed = zlib.crc32(json.dumps(request, sort_keys=True).encode())
        self.rng = random.Random(seed)
        self.used = set()

    def ok(self, move):
        return (
            move.equip in self.available
            and not (move.flags & self.flags)
            and move.name not in self.used
            and not _avoided(move, self.keywords)
        )

    def queue(self, pattern, strict_tier=False):
        pool = [m for m in BY_PATTERN[pattern] if self.ok(m)]
        if strict_tier:
            pool = [m for m in pool if m.tier == "c"]
        self.rng.shuffle(pool)
        pool.sort(key=self._rank)
        return pool

    def _rank(self, move):
        lifting = self.style == "lift"
        return (
            not self._included(move),
            move.equip not in PREFERRED[self.equipment],
            move.name in self.recent_names,
            lifting and move.tier != "c",
            lifting and bool(move.timed),
        )

    def _included(self, move):
        return any(word in move.name.lower() for word in self.includes)

    def support(self, patterns, section, count):
        picked = []
        for pattern in patterns:
            if len(picked) == count:
                break
            queue = self.queue(pattern)
            if queue:
                self.used.add(queue[0].name)
                picked.append(_support_rx(queue[0], section))
        return picked


WARM_PATTERNS = {
    "lift": {
        "full": ["warm_gen", "warm_upper", "warm_lower"],
        "upper": ["warm_gen", "warm_upper", "warm_upper"],
        "lower": ["warm_gen", "warm_lower", "warm_lower"],
        "core": ["warm_gen", "warm_lower", "warm_upper"],
        "arms": ["warm_gen", "warm_upper", "warm_upper"],
    },
    "mobility": {"*": ["warm_gen", "warm_lower", "warm_upper"]},
    "yoga": {"*": ["mobility_spine", "mobility_spine"]},
    "cardio": {"*": ["warm_gen", "warm_lower", "warm_upper"]},
}
WARM_PATTERNS["cond"] = WARM_PATTERNS["lift"]
COOL_PATTERNS = {
    "lift": {
        "full": ["cool_upper", "cool_lower", "cool_gen"],
        "upper": ["cool_upper", "cool_gen", "cool_upper"],
        "lower": ["cool_lower", "cool_gen", "cool_lower"],
        "core": ["cool_lower", "cool_gen", "cool_upper"],
        "arms": ["cool_upper", "cool_gen", "cool_upper"],
    },
    "mobility": {"*": ["cool_gen"]},
    "yoga": {"*": ["mobility_spine", "cool_gen"]},
    "cardio": {"*": ["cool_lower", "cool_gen", "cool_upper"]},
}
COOL_PATTERNS["cond"] = COOL_PATTERNS["lift"]


def _support_patterns(table, style, area):
    by_area = table[style]
    return by_area.get(area) or by_area["*"]


def _build_main(plan, budget):
    wtype = plan.wtype
    if plan.style == "cardio":
        queue = plan.queue("cardio")
        blocks = min(len(queue), 4, max(2, int(budget // 480)))
        seconds = max(120, int(round(budget / max(blocks, 1) / 30)) * 30)
        return [
            _exercise(m, "main", 1, None, seconds, 30 if i < blocks - 1 else None)
            for i, m in enumerate(queue[:blocks])
        ]
    patterns = AREA_PATTERNS[plan.style][plan.area]
    max_n = 12 if plan.style == "cond" else 10
    for strict in (wtype == "strength", False):
        plan_used = set(plan.used)
        queues = {p: plan.queue(p, strict) for p in dict.fromkeys(patterns)}
        main, spent, turn = [], 0, 0
        for move in _included_first(plan):
            main.append(_main_rx(move, wtype, plan.difficulty, plan.length))
            plan.used.add(move.name)
            spent += _seconds(main[-1])
        while len(main) < max_n and turn < len(patterns) * max_n:
            queue = queues[patterns[turn % len(patterns)]]
            turn += 1
            while queue and queue[0].name in plan.used:
                queue.pop(0)
            if not queue:
                continue
            ex = _main_rx(queue[0], wtype, plan.difficulty, plan.length)
            if len(main) >= 3 and spent + _seconds(ex) > budget:
                break
            plan.used.add(queue.pop(0).name)
            main.append(ex)
            spent += _seconds(ex)
        if len(main) >= 3 or not strict:
            return _fill_holds(plan, main, budget)
        plan.used = plan_used
    return main


def _fill_holds(plan, main, budget):
    if plan.style not in ("yoga", "mobility"):
        return main
    spent = sum(_seconds(e) for e in main)
    factor = min(2.5, budget / spent) if spent else 1
    for ex in main:
        ex["duration_seconds"] = _round5(ex["duration_seconds"] * max(factor, 1))
    return main


def _included_first(plan):
    if not plan.includes:
        return []
    pool = [m for m in MOVES if PATTERN_STYLE.get(m.pattern) == plan.style and plan.ok(m)]
    pool = [
        m for m in pool if plan._included(m) and m.pattern in AREA_PATTERNS[plan.style][plan.area]
    ]
    return pool[:2]


def _estimate_minutes(exercises):
    return int(round(sum(_seconds(e) for e in exercises) / 60 / 5) * 5) or 5


def _summary(plan, exercises):
    mains = [e for e in exercises if e["section"] == "main"]
    text = (
        f"{STYLE_LINE[(plan.wtype, plan.difficulty)]} {len(mains)} {NOUN[plan.style]}, "
        f"about {_estimate_minutes(exercises)} minutes."
    )
    if plan.profile_flags:
        text += f" Works around your {' and '.join(sorted(plan.profile_flags))} issue."
    return text


def _title(plan):
    if plan.style == "cardio":
        return {"easy": "Easy Aerobic Cardio", "medium": "Steady-State Cardio"}.get(
            plan.difficulty, "Tempo Cardio"
        )
    return f"{AREA_LABEL[plan.area]} {TYPE_LABEL[plan.wtype]}"


class DemoCoach:
    def generate(self, profile, request, recent):
        plan = _Plan(profile, request, recent)
        warm_count = 2 if plan.length < 35 else 3
        cool_count = 2 if plan.length < 45 else 3
        warm = plan.support(
            _support_patterns(WARM_PATTERNS, plan.style, plan.area), "warmup", warm_count
        )
        cool_patterns = _support_patterns(COOL_PATTERNS, plan.style, plan.area)
        cool = plan.support(cool_patterns, "cooldown", cool_count)
        budget = plan.length * 60 - sum(_seconds(e) for e in warm + cool)
        main = _build_main(plan, budget)
        exercises = warm + main + cool
        return VersionDraft(
            title=_title(plan), summary=_summary(plan, exercises), exercises=exercises
        )

    def adjust(self, profile, request, versions, change_request):
        plan = _Plan(profile, request, [])
        base = versions[-1]
        exercises = [dict(e) for e in base["exercises"]]
        plan.used = {e["name"] for e in exercises}
        text = change_request.lower()
        notes = []

        flags = {f for f in _flags_in(text) if f != "jump"}
        if LOW_IMPACT.search(text):
            flags.add("jump")
        keywords = []
        for phrase in AVOID.findall(text):
            phrase_flags = _flags_in(phrase)
            if phrase_flags:
                flags |= phrase_flags
            else:
                keywords.append(_singular(phrase))
        plan.flags = plan.flags | flags
        plan.keywords = plan.keywords + keywords

        if flags or keywords:
            notes += _swap(
                plan, exercises, lambda m: bool(m.flags & flags) or _avoided(m, keywords)
            )
        if SHORTER.search(text):
            notes.append(_shorten(exercises))
        if EASIER.search(text):
            notes.append(_scale(plan, exercises, -1))
        elif HARDER.search(text):
            notes.append(_scale(plan, exercises, +1))
        notes = [n for n in notes if n]
        recognised = flags or keywords or SHORTER.search(text) or EASIER.search(text)
        recognised = recognised or HARDER.search(text)
        if not notes and recognised:
            notes = ["Nothing in this session conflicts with that, so every movement stays."]
        if not notes:
            mains = [e for e in exercises if e["section"] == "main"][:2]
            names = {e["name"] for e in mains}
            notes = ["I couldn't match that to a specific change, so I refreshed two exercises."]
            notes += _swap(plan, exercises, lambda m: m.name in names)
        summary = " ".join(notes)[:300]
        return VersionDraft(title=base["title"], summary=summary, exercises=exercises)

    def recommend(self, profile, recent):
        last = recent[0]
        req = last["request"]
        area = _area_of(req.get("target_area", ""))
        next_area = {"lower": "upper body", "upper": "lower body", "arms": "lower body"}.get(
            area, "full body"
        )
        types = [item["request"]["workout_type"] for item in recent[:2]]
        wtype = profile.favourite_type or req["workout_type"]
        if len(types) == 2 and types[0] == types[1] == wtype:
            wtype = "mobility" if req["difficulty"] == "hard" else "circuit"
        if STYLE[wtype] == "cardio":
            next_area = ""
        difficulty = req["difficulty"]
        rating = last.get("rating")
        step = STEPS.index(difficulty)
        if rating and rating >= 4 and wtype == req["workout_type"]:
            step = min(2, step + 1)
        elif rating and rating <= 2:
            step = max(0, step - 1)
        lengths = [item["request"]["length_minutes"] for item in recent]
        length = min(90, max(20, int(round(sum(lengths) / len(lengths) / 5) * 5)))
        if wtype == "mobility":
            length = min(length, 30)
        new_request = {
            "length_minutes": length,
            "difficulty": STEPS[step],
            "workout_type": wtype,
            "target_area": next_area,
            "equipment": req["equipment"],
            "include": "",
            "exclude": req.get("exclude", ""),
            "notes": "",
        }
        label = f"{next_area} {'HIIT' if wtype == 'hiit' else wtype}".strip()
        label = label[0].upper() + label[1:]
        headline = f"{label}, {length} minutes"
        reason = _reason(last, area, wtype, STEPS[step])
        return RecommendationDraft(headline=headline, reason=reason, request=new_request)


def _names_a_move(word):
    return any(word in move.name.lower() for move in MOVES)


def _avoided(move, keywords):
    """A bare gear phrase ("no barbell") hits the whole gear class. Gear plus a move word
    ("no dumbbell rows") hits only moves with both. Any other phrase matches the name."""
    name = move.name.lower()
    for phrase in keywords:
        words = phrase.split()
        gear = GEAR_WORDS.intersection(words)
        if not gear:
            hit = phrase in name
        else:
            named = [w for w in words if w not in gear and _names_a_move(w)]
            hit = bool(gear & move.tools) and all(w in name for w in named)
        if hit:
            return True
    return False


def _alternative(plan, move):
    tiers = [
        BY_PATTERN[move.pattern],
        [m for m in MOVES if _family(m.pattern) == _family(move.pattern)],
    ]
    for pool in tiers:
        for candidate in pool:
            if plan.ok(candidate):
                return candidate
    return None


def _swap(plan, exercises, should_swap):
    swapped, removed, kept = [], [], []
    for index in range(len(exercises) - 1, -1, -1):
        ex = exercises[index]
        move = REGISTRY.get(ex["name"])
        if move is None or not should_swap(move):
            continue
        replacement = _alternative(plan, move)
        plan.used.discard(move.name)
        if replacement is not None:
            plan.used.add(replacement.name)
            exercises[index] = _carry_rx(ex, replacement, plan.wtype)
            swapped.append((move.name, replacement.name))
        elif sum(e["section"] == ex["section"] for e in exercises) > 2:
            del exercises[index]
            removed.append(move.name)
        else:
            plan.used.add(move.name)
            kept.append(move)
    notes = []
    if swapped:
        swapped.reverse()
        old, new = zip(*swapped, strict=True)
        notes.append(f"Swapped {_join(list(old))} for {_join(list(new))}.")
    if removed:
        removed.reverse()
        notes.append(f"Removed {_join(removed)}.")
    for move in reversed(kept):
        notes.append(_kept_note(plan, move))
    return notes


def _kept_note(plan, move):
    raised = sorted(move.flags & plan.flags)
    if raised:
        return (
            f"Kept {move.name}; there's no {' or '.join(raised)}-friendly swap with your "
            "equipment, so go light and controlled."
        )
    return f"Kept {move.name}; nothing else fits your equipment as a swap."


def _carry_rx(ex, move, wtype):
    out = {**ex, "name": move.name, "cue": move.cue}
    if wtype in ("hiit", "cardio", "yoga", "mobility") and ex["section"] == "main":
        out["reps"] = "each side" if move.per_side else None
        return out
    if move.timed and ex["reps"] and ex["section"] == "main":
        out["duration_seconds"] = move.timed if move.timed > 1 else 45
        out["reps"] = "each side" if move.per_side else None
    elif not move.timed and ex["duration_seconds"] and ex["section"] == "main":
        out["duration_seconds"] = None
        out["reps"] = _reps_text("10", move.per_side)
    return out


def _join(names):
    return ", ".join(names[:-1]) + f" and {names[-1]}" if len(names) > 1 else names[0]


def _shorten(exercises):
    mains = [i for i, e in enumerate(exercises) if e["section"] == "main"]
    keep = max(2, math.ceil(len(mains) * 0.7))
    drop = set(mains[keep:])
    before = _estimate_minutes(exercises)
    exercises[:] = [e for i, e in enumerate(exercises) if i not in drop]
    if not drop:
        return ""
    return (
        f"Trimmed the main work from {len(mains)} to {keep} exercises, "
        f"about {before} down to {_estimate_minutes(exercises)} minutes."
    )


def _scale(plan, exercises, direction):
    changed = False
    for ex in exercises:
        if ex["section"] != "main":
            continue
        changed = True
        if plan.wtype == "cardio":
            ex["duration_seconds"] = max(
                60, int(round(ex["duration_seconds"] * (1.2 if direction > 0 else 0.8) / 30)) * 30
            )
        elif plan.wtype in ("yoga", "mobility"):
            ex["duration_seconds"] = max(15, ex["duration_seconds"] + 15 * direction)
        else:
            ex["sets"] = min(6, max(2, (ex["sets"] or 2) + direction))
            if ex["rest_seconds"] is not None:
                step = 5 if plan.wtype in ("hiit", "circuit") else 15
                ex["rest_seconds"] = max(10, ex["rest_seconds"] - step * direction)
    if not changed:
        return ""
    if plan.wtype == "cardio":
        return (
            "Lengthened each block by about 20 percent."
            if direction > 0
            else "Shortened each block by about 20 percent."
        )
    if plan.wtype in ("yoga", "mobility"):
        return (
            "Held each pose 15 seconds longer." if direction > 0 else "Cut each hold by 15 seconds."
        )
    if direction > 0:
        return "Added a set to every main exercise and shortened the rests."
    return "Dropped a set from every main exercise and lengthened the rests."


def _reason(last, area, wtype, difficulty):
    days = (timezone.now() - datetime.fromisoformat(last["created"])).days
    when = "earlier today" if days == 0 else "yesterday" if days == 1 else f"{days} days ago"
    title = last["version"]["title"]
    parts = [f"Your last session was {title} {when}"]
    if last.get("rating"):
        parts[0] += f", which you rated {last['rating']}/5"
    if wtype == last["request"]["workout_type"]:
        move = "to build on it"
    else:
        move = "to mix things up"
    if last.get("rating") and last["rating"] >= 4 and difficulty != last["request"]["difficulty"]:
        move = "so today steps up a level"
    elif last.get("rating") and last["rating"] <= 2 and difficulty != last["request"]["difficulty"]:
        move = "so today eases off a level"
    elif area in ("upper", "lower", "arms"):
        move = "so today works the other half of your body"
    return f"{parts[0]}, {move}."
