"""Items tracked in DAM's weekly Dhaka retail price report, with English names."""
import difflib
import re

CATALOG = [
    ("rice-fine", "চাল (সরু)", "Rice (fine)"),
    ("rice-medium", "চাল (মাঝারী)", "Rice (medium)"),
    ("rice-coarse", "চাল (মোটা)", "Rice (coarse)"),
    ("atta-packaged", "আটা (প্যাকেট)", "Atta flour (packaged)"),
    ("atta-loose", "আটা (খোলা)", "Atta flour (loose)"),
    ("lentil-masur-fine", "মসুর ডাল (উন্নত)", "Red lentil (fine)"),
    ("lentil-masur-coarse", "মসুর ডাল (মোটা)", "Red lentil (coarse)"),
    ("lentil-khesari", "খেসারী ডাল", "Grass pea lentil"),
    ("lentil-mung", "মুগ ডাল", "Mung lentil"),
    ("chickpea", "ছোলা", "Chickpea"),
    ("oil-soybean-loose", "তেল-সয়াবিন (খোলা)", "Soybean oil (loose)"),
    ("oil-palm-loose", "তেল-পাম (খোলা)", "Palm oil (loose)"),
    ("onion-local", "পেঁয়াজ (দেশি)", "Onion (local)"),
    ("garlic-local", "রসুন (দেশি)", "Garlic (local)"),
    ("garlic-imported", "রসুন (আমদানীকৃত)", "Garlic (imported)"),
    ("ginger-imported", "আদা (আমদানীকৃত)", "Ginger (imported)"),
    ("chilli-dried-local", "শুকনা মরিচ (দেশি)", "Dried chilli (local)"),
    ("chilli-green", "কাঁচা মরিচ", "Green chilli"),
    ("fish-rohu-farmed", "রুই মাছ (চাষের)", "Rohu fish (farmed)"),
    ("fish-catla-farmed", "কাতল মাছ (চাষের)", "Catla fish (farmed)"),
    ("fish-hilsa", "ইলিশ মাছ", "Hilsa fish"),
    ("chicken-local", "মোরগ-মুরগি-(দেশি)", "Chicken (local breed)"),
    ("chicken-sonali", "মোরগ-মুরগি (কক/সোনালী)", "Chicken (Sonali)"),
    ("chicken-broiler", "মোরগ-মুরগি ফার্ম (ব্রয়লার)", "Chicken (broiler)"),
    ("eggs-sonali", "ডিম মুরগি (সোনালী)", "Eggs (Sonali chicken)"),
    ("eggs-farm", "ডিম মুরগি (ফার্ম)", "Eggs (farm chicken)"),
    ("sugar-white-loose", "চিনি (সাদা-খোলা)", "Sugar (white, loose)"),
    ("salt-packaged", "লবণ (প্যাকেট)", "Salt (packaged)"),
    ("potato-old", "আলু (পুরাতন)", "Potato (old crop)"),
    ("potato", "আলু", "Potato"),
    ("eggplant", "সবজিঃ বেগুন", "Eggplant (brinjal)"),
    ("papaya-green", "সবজিঃ কাঁচা পেঁপে", "Green papaya"),
    ("pumpkin", "সবজিঃ মিষ্টি কুমড়া", "Pumpkin"),
]

UNITS = {"প্রতি কেজি": "per kg", "প্রতি লিটার": "per litre", "প্রতি ৪টি": "per 4 (one hali)", "প্রতি হালি": "per 4 (one hali)"}


def _key(name):
    return re.sub(r"\s|\u09b0\u09cd", "", name)


def match(name):
    """Best catalogue entry for a parsed name, or None when nothing is close enough."""
    key = _key(name)
    exact = [entry for entry in CATALOG if _key(entry[1]) == key]
    if exact:
        return exact[0]
    scored = max(CATALOG, key=lambda entry: difflib.SequenceMatcher(None, key, _key(entry[1])).ratio())
    return scored if difflib.SequenceMatcher(None, key, _key(scored[1])).ratio() >= 0.8 else None
