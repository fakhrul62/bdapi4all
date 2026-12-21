"use client";

/**
 * Bangladeshi address form: division → district → upazila → union, with postcode lookup.
 * Drop into any Next.js (or React) app. No API key needed.
 */
import { useEffect, useState } from "react";

const API = "https://bdapi4all.vercel.app/api/v1";
type Place = { id: number; name_en: string; name_bn: string };

async function list(path: string): Promise<Place[]> {
  const response = await fetch(`${API}${path}`);
  const body = await response.json();
  return body.success ? body.data : [];
}

export function AddressForm({ lang = "en", onChange }: { lang?: "en" | "bn"; onChange?: (value: Record<string, Place | null>) => void }) {
  const [divisions, setDivisions] = useState<Place[]>([]);
  const [districts, setDistricts] = useState<Place[]>([]);
  const [upazilas, setUpazilas] = useState<Place[]>([]);
  const [unions, setUnions] = useState<Place[]>([]);
  const [selected, setSelected] = useState<Record<string, Place | null>>({ division: null, district: null, upazila: null, union: null });
  const [postcodes, setPostcodes] = useState<Array<{ postcode: string; post_office: string }>>([]);
  const label = (place: Place) => (lang === "bn" ? place.name_bn : place.name_en);

  useEffect(() => { list("/divisions?limit=100").then(setDivisions); }, []);

  function choose(level: string, items: Place[], id: string) {
    const place = items.find((item) => String(item.id) === id) ?? null;
    const next = { ...selected, [level]: place };
    const order = ["division", "district", "upazila", "union"];
    for (const lower of order.slice(order.indexOf(level) + 1)) next[lower] = null;
    setSelected(next);
    onChange?.(next);
    if (level === "division") { setDistricts([]); setUpazilas([]); setUnions([]); if (place) list(`/districts?division_id=${place.id}&limit=100`).then(setDistricts); }
    if (level === "district") {
      setUpazilas([]); setUnions([]); setPostcodes([]);
      if (place) {
        list(`/upazilas?district_id=${place.id}&limit=100`).then(setUpazilas);
        fetch(`${API}/post-offices?district=${encodeURIComponent(place.name_en)}&limit=500`).then((r) => r.json()).then((b) => setPostcodes(b.data ?? []));
      }
    }
    if (level === "upazila") { setUnions([]); if (place) list(`/unions?upazila_id=${place.id}&limit=100`).then(setUnions); }
  }

  const select = (level: string, items: Place[], placeholder: string) => (
    <select value={selected[level]?.id ?? ""} disabled={!items.length} onChange={(event) => choose(level, items, event.target.value)}>
      <option value="">{placeholder}</option>
      {items.map((item) => <option key={item.id} value={item.id}>{label(item)}</option>)}
    </select>
  );

  return (
    <fieldset style={{ display: "grid", gap: 8, maxWidth: 360 }}>
      {select("division", divisions, lang === "bn" ? "বিভাগ" : "Division")}
      {select("district", districts, lang === "bn" ? "জেলা" : "District")}
      {select("upazila", upazilas, lang === "bn" ? "উপজেলা" : "Upazila")}
      {select("union", unions, lang === "bn" ? "ইউনিয়ন" : "Union")}
      <input list="bd-postcodes" placeholder={lang === "bn" ? "পোস্টকোড" : "Postcode"} pattern="\d{4}" />
      <datalist id="bd-postcodes">{postcodes.map((p) => <option key={p.postcode} value={p.postcode}>{p.post_office}</option>)}</datalist>
    </fieldset>
  );
}
