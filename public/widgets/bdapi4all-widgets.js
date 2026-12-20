/* eslint-disable @typescript-eslint/no-this-alias -- plain ES5-style browser script, shipped unbundled */
/*!
 * BDApi4All widgets (MIT). One script, four custom elements:
 *   <bd-address-picker lang="bn" name="address"></bd-address-picker>
 *   <bd-prayer-times district-id="47" lang="bn"></bd-prayer-times>
 *   <bd-holidays year="2027" lang="en"></bd-holidays>
 *   <bd-bangla-date></bd-bangla-date>
 * Optional attribute on any element: api-base="https://your-mirror/api/v1"
 */
(function () {
  "use strict";
  var DEFAULT_BASE = "https://bdapi4all.vercel.app/api/v1";
  var cache = new Map();

  function api(el, path, params) {
    var base = (el.getAttribute("api-base") || DEFAULT_BASE).replace(/\/$/, "");
    var url = new URL(base + path);
    Object.keys(params || {}).forEach(function (key) {
      if (params[key] !== undefined && params[key] !== null && params[key] !== "") url.searchParams.set(key, params[key]);
    });
    var key = url.toString();
    if (!cache.has(key)) {
      cache.set(key, fetch(key, { headers: { Accept: "application/json" } }).then(function (response) {
        return response.json().then(function (body) {
          if (!body.success) throw new Error((body.error && body.error.message) || "Request failed");
          return body;
        });
      }));
    }
    return cache.get(key);
  }

  var STYLE =
    ":host{display:block;font:14px/1.5 system-ui,-apple-system,'Noto Sans Bengali',sans-serif;color:inherit}" +
    ".card{border:1px solid rgba(127,127,127,.3);border-radius:10px;padding:12px 14px}" +
    "h3{margin:0 0 8px;font-size:15px}table{width:100%;border-collapse:collapse}" +
    "td{padding:4px 0;border-bottom:1px solid rgba(127,127,127,.15)}td:last-child{text-align:right;font-variant-numeric:tabular-nums}" +
    "select{width:100%;margin:4px 0;padding:6px 8px;border-radius:8px;border:1px solid rgba(127,127,127,.4);font:inherit;background:inherit;color:inherit}" +
    ".muted{opacity:.7;font-size:12px}.err{color:#c62828}a{color:inherit}";

  function shell(el, html) {
    var root = el.shadowRoot || el.attachShadow({ mode: "open" });
    root.innerHTML = "<style>" + STYLE + "</style>" + html;
    return root;
  }
  function esc(text) {
    return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function label(item, lang) {
    return lang === "bn" ? item.name_bn || item.name_en : item.name_en;
  }
  var credit = '<div class="muted">Data: <a href="https://bdapi4all.vercel.app" target="_blank" rel="noopener">BDApi4All</a></div>';

  /* ---- <bd-address-picker> ---- */
  class AddressPicker extends HTMLElement {
    connectedCallback() {
      var lang = this.getAttribute("lang") || "en";
      var bn = lang === "bn";
      var root = shell(this,
        '<div part="picker">' +
        '<select data-level="division"><option value="">' + (bn ? "বিভাগ" : "Division") + "</option></select>" +
        '<select data-level="district" disabled><option value="">' + (bn ? "জেলা" : "District") + "</option></select>" +
        '<select data-level="upazila" disabled><option value="">' + (bn ? "উপজেলা" : "Upazila") + "</option></select>" +
        '<select data-level="union" disabled><option value="">' + (bn ? "ইউনিয়ন" : "Union") + "</option></select></div>");
      var selects = {};
      root.querySelectorAll("select").forEach(function (select) { selects[select.dataset.level] = select; });
      var self = this;
      var order = ["division", "district", "upazila", "union"];
      var endpoints = { district: ["/districts", "division_id"], upazila: ["/upazilas", "district_id"], union: ["/unions", "upazila_id"] };

      function fill(level, items) {
        var select = selects[level];
        select.length = 1;
        items.forEach(function (item) {
          var option = document.createElement("option");
          option.value = item.id;
          option.textContent = label(item, lang);
          select.appendChild(option);
        });
        select.disabled = items.length === 0;
      }
      function reset(fromIndex) {
        order.slice(fromIndex).forEach(function (level) { selects[level].length = 1; selects[level].disabled = true; });
      }
      function emit() {
        var value = {};
        order.forEach(function (level) {
          var select = selects[level];
          value[level] = select.value ? { id: Number(select.value), name: select.options[select.selectedIndex].textContent } : null;
        });
        self.value = value;
        self.dispatchEvent(new CustomEvent("change", { detail: value, bubbles: true, composed: true }));
        var name = self.getAttribute("name");
        if (name) {
          order.forEach(function (level) {
            var input = self.querySelector('input[name="' + name + "[" + level + ']"]');
            if (!input) { input = document.createElement("input"); input.type = "hidden"; input.name = name + "[" + level + "]"; self.appendChild(input); }
            input.value = value[level] ? value[level].id : "";
          });
        }
      }
      api(this, "/divisions", { limit: 100 }).then(function (body) { fill("division", body.data); });
      order.forEach(function (level, index) {
        selects[level].addEventListener("change", function () {
          reset(index + 1);
          var next = order[index + 1];
          if (next && selects[level].value) {
            var endpoint = endpoints[next];
            var params = { limit: 100 };
            params[endpoint[1]] = selects[level].value;
            api(self, endpoint[0], params).then(function (body) { fill(next, body.data); });
          }
          emit();
        });
      });
    }
  }

  /* ---- <bd-prayer-times> ---- */
  class PrayerTimes extends HTMLElement {
    connectedCallback() {
      var el = this;
      var bn = this.getAttribute("lang") === "bn";
      var names = bn ? { fajr: "ফজর", sunrise: "সূর্যোদয়", dhuhr: "যোহর", asr: "আসর", maghrib: "মাগরিব", isha: "এশা" }
        : { fajr: "Fajr", sunrise: "Sunrise", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" };
      shell(this, '<div class="card">' + (bn ? "লোড হচ্ছে…" : "Loading…") + "</div>");
      api(this, "/prayer-times", { district_id: this.getAttribute("district-id") || 47, date: this.getAttribute("date") }).then(function (body) {
        var data = body.data;
        var times = data.times || data.prayer_times || data;
        var rows = Object.keys(names).filter(function (key) { return times[key]; }).map(function (key) {
          return "<tr><td>" + names[key] + "</td><td>" + esc(times[key]) + "</td></tr>";
        }).join("");
        var place = data.district ? (bn ? data.district.name_bn : data.district.name_en) : "";
        shell(el, '<div class="card" part="card"><h3>' + esc(place) + " · " + esc(data.date) + "</h3><table>" + rows + "</table>" + credit + "</div>");
      }).catch(function (error) { shell(el, '<div class="card err">' + esc(error.message) + "</div>"); });
    }
  }

  /* ---- <bd-holidays> ---- */
  class Holidays extends HTMLElement {
    connectedCallback() {
      var el = this;
      var bn = this.getAttribute("lang") === "bn";
      var limit = Number(this.getAttribute("limit") || 0);
      var upcoming = this.hasAttribute("upcoming");
      shell(this, '<div class="card">' + (bn ? "লোড হচ্ছে…" : "Loading…") + "</div>");
      api(this, "/holidays", { year: this.getAttribute("year") }).then(function (body) {
        var today = new Date().toISOString().slice(0, 10);
        var list = body.data.holidays.filter(function (holiday) { return !upcoming || holiday.date.slice(0, 10) >= today; });
        if (limit) list = list.slice(0, limit);
        var rows = list.map(function (holiday) {
          var date = new Date(holiday.date).toLocaleDateString(bn ? "bn-BD" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
          return "<tr><td>" + esc(bn ? holiday.name_bn : holiday.name_en) + (holiday.moon_dependent ? " *" : "") + "</td><td>" + esc(date) + "</td></tr>";
        }).join("");
        shell(el, '<div class="card" part="card"><h3>' + (bn ? "সরকারি ছুটি " : "Public holidays ") + esc(body.data.year) + "</h3><table>" + rows + "</table>" +
          '<div class="muted">' + (bn ? "* চাঁদ দেখার উপর নির্ভরশীল" : "* depends on moon sighting") + "</div>" + credit + "</div>");
      }).catch(function (error) { shell(el, '<div class="card err">' + esc(error.message) + "</div>"); });
    }
  }

  /* ---- <bd-bangla-date> ---- */
  class BanglaDate extends HTMLElement {
    connectedCallback() {
      var el = this;
      api(this, "/bn/calendar", { date: this.getAttribute("date") }).then(function (body) {
        var root = el.shadowRoot || el.attachShadow({ mode: "open" });
        root.textContent = el.getAttribute("lang") === "en" ? body.data.bangla.formatted_en : body.data.bangla.formatted_bn;
      });
    }
  }

  [["bd-address-picker", AddressPicker], ["bd-prayer-times", PrayerTimes], ["bd-holidays", Holidays], ["bd-bangla-date", BanglaDate]].forEach(function (pair) {
    if (!customElements.get(pair[0])) customElements.define(pair[0], pair[1]);
  });
})();
