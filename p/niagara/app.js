const CONFIG = {
  seatsInVan: 7,
  groupShown: 3,
  launchRoute: "burlington",
  email: "uppercanadaexpress@gmail.com",
  formId: "", // Optional FormSubmit identifier from the activated inbox.
  subject: "SaveOnCab — website enquiry"
};

const ROUTES = {
  burlington: {
    label: "Niagara Falls — Burlington GO",
    departure: "6:45 AM",
    fares: { 7: 34.9, 6: 39.9, 5: 44.9, 4: 49.9, 3: 59.9 }
  },
  welland: {
    label: "Niagara Falls — Niagara College, Welland",
    departure: "7:30 AM",
    fares: { 7: 9.5, 6: 11, 5: 13, 4: 16, 3: 22 }
  },
  brock: {
    label: "Niagara Falls — Brock University, Thorold",
    departure: "7:30 AM",
    fares: { 7: 8, 6: 10, 5: 11, 4: 12.5, 3: 17 }
  },
  stoney: {
    label: "Niagara Falls — Confederation GO, Stoney Creek",
    departure: "7:30 AM",
    fares: { 7: 19.5, 6: 23, 5: 27.5, 4: 34, 3: 45 }
  }
};

const $ = (id) => document.getElementById(id);

const dateEl = $("date");
const seatsEl = $("seats");
const bookedEl = $("booked");
const fareEl = $("fare");
const labelEl = $("departureLabel");

function money(value) {
  return "$" + value.toFixed(2);
}

function fareFor(total, routeKey) {
  const fares = ROUTES[routeKey].fares;
  const key = Math.min(CONFIG.seatsInVan, Math.max(3, total));
  return fares[key];
}

// Use UTC for calendar arithmetic and Niagara's offset on each departure day.
const hour = 3600000;
const launchDay = Date.UTC(2026, 11, 15);
const timeZone = "America/Toronto";
const localHour = new Intl.DateTimeFormat("en-CA", { timeZone, hour: "numeric", hourCycle: "h23" });
const dayLabel = new Intl.DateTimeFormat("en-CA", {
  timeZone, weekday: "short", month: "short", day: "numeric"
});
const openingLabel = new Intl.DateTimeFormat("en-CA", {
  timeZone, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit"
});

function departureTime(day) {
  const noonUTC = day + 12 * hour;
  const offset = Number(localHour.format(noonUTC)) - 12;
  return day + (6.75 - offset) * hour;
}

const firstOpening = departureTime(launchDay) - 72 * hour;

function fillDates() {
  const now = Date.now();
  const todayUTC = new Date(now).setUTCHours(0, 0, 0, 0);
  const dates = [];
  let nextOpening;
  for (let day = Math.max(todayUTC, launchDay); ; day += 24 * hour) {
    const weekday = new Date(day).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const departure = departureTime(day);
    if (now < departure - 72 * hour) {
      nextOpening = departure - 72 * hour;
      break;
    }
    if (now < departure - 12 * hour) {
      dates.push({ value: new Date(day).toISOString().slice(0, 10), label: dayLabel.format(departure) });
    }
  }

  const available = dates.length > 0;
  const waitlist = $("waitlist");
  const reservation = $("reservation");
  const previous = dateEl.value;
  const expired = previous && !dates.some(day => day.value === previous);
  const needsChoice = expired || (dateEl.options.length > 0 && !previous);
  const signature = dates.map(day => day.value).join(",");
  if (signature !== dateEl.dataset.dates) {
    const options = dates.map(day => new Option(day.label, day.value));
    if (needsChoice) options.unshift(new Option("Choose date", ""));
    dateEl.replaceChildren(...options);
    dateEl.dataset.dates = signature;
    if (previous && !expired) dateEl.value = previous;
    if (expired && !reservation.inert) {
      markInvalid(dateEl, true);
      setStatus(reservation, "Booking closed for your selected date. Please choose another.", false, dateEl);
    }
  }

  reservation.hidden = !available && !reservation.inert;
  waitlist.hidden = now >= firstOpening && !waitlist.inert;
  const closed = $("bookingClosed");
  closed.hidden = available || !waitlist.hidden;
  if (!closed.hidden) {
    closed.textContent = "The next booking window opens " + openingLabel.format(nextOpening) + " Eastern time.";
  }
  const label = available ? "Reserve a seat" : waitlist.hidden ? "Booking hours" : "Get a reminder";
  document.querySelectorAll("[data-book-link]").forEach(link => {
    if (link.textContent !== label) link.textContent = label;
  });
  render();
}

function render() {
  const fare = fareFor(CONFIG.groupShown, CONFIG.launchRoute);
  bookedEl.textContent = CONFIG.groupShown;
  fareEl.textContent = money(fare);
  const pickupTime = $("pickup").selectedOptions[0].dataset.time;
  labelEl.textContent = dateEl.value ? dateEl.selectedOptions[0].textContent + " · " + pickupTime : pickupTime;
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function setStatus(form, text, ok, field) {
  const el = form.querySelector("[data-status]");
  const anchor = field
    ? field.closest(".field-row") || field.closest("label")
    : form.querySelector('button[type="submit"]');
  if (anchor.nextElementSibling !== el) anchor.after(el);
  el.textContent = text;
  el.classList.remove("status--ok", "status--err");
  el.classList.add(ok ? "status--ok" : "status--err");
  form.nextElementSibling.textContent = text;
}

function markInvalid(field, invalid) {
  if (invalid) {
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", field.form.querySelector("[data-status]").id);
  } else {
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
  }
}

async function postPayload(payload) {
  const data = Object.assign({}, payload, {
    _subject: CONFIG.subject,
    _template: "table"
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  const recipient = CONFIG.formId || CONFIG.email;
  try {
    const response = await fetch("https://formsubmit.co/ajax/" + recipient, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data),
      signal: controller.signal
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const result = await response.json();
    if (result?.success !== true && result?.success !== "true") throw new Error("rejected");
  } finally {
    clearTimeout(timer);
  }
}

async function submitForm(form, payload) {
  if (form.inert) return;
  const button = form.querySelector('button[type="submit"]');
  const label = button.textContent;
  form.inert = true;
  button.disabled = true;
  button.textContent = "Sending…";
  setStatus(form, "", true);
  try {
    await postPayload(payload);
    form.reset();
    form.querySelectorAll("[aria-invalid]").forEach(field => markInvalid(field, false));
    if (form.id === "reservation") {
      syncBags();
      syncService();
      fillDates();
    }
    const messages = {
      waitlist: "Reminder request sent. Return here to book when reservations open.",
      booking: "Request sent. Your seat is confirmed when you receive our confirmation email.",
      feedback: "Thanks for your feedback! We’ll email your discount code.",
      contact: "Message sent. We’ll reply by email."
    };
    setStatus(form, messages[payload.type], true);
  } catch {
    setStatus(form, "We couldn’t confirm delivery. Please contact " + CONFIG.email + ".", false);
  } finally {
    form.inert = false;
    button.disabled = false;
    button.textContent = label;
  }
}

function syncBags() {
  const large = $("bagsLarge");
  const small = $("bagsSmall");
  const used = Number(large.value) + Number(small.value) / 2;
  for (const option of large.options) {
    option.disabled = Number(option.value) + Number(small.value) / 2 > 4;
  }
  for (const option of small.options) {
    option.disabled = Number(option.value) / 2 + Number(large.value) > 4;
  }
  const hint = $("luggageHint");
  hint.classList.toggle("hint--warn", used >= 4);
  hint.textContent = "Luggage space used: " + used + " of 4. " +
    (used >= 4 ? "Van limit reached. Contact us for more room." : "Two small bags count as one large suitcase.");
}

function syncService() {
  $("serviceNote").hidden = $("pets").value !== "Service animal";
}

function invalid(form, field, message) {
  markInvalid(field, true);
  setStatus(form, message, false, field);
  field.focus();
}

function book(form, values) {
  fillDates();
  if (form.hidden) return;
  if (!dateEl.value || values.date !== dateEl.value || !dateEl.dataset.dates.split(",").includes(values.date)) {
    invalid(form, dateEl, "Please choose an available date.");
    return;
  }
  const seats = Number(values.seats);
  const kids = Number(values.children);
  if (kids > 1) {
    invalid(form, $("children"), "For two or more children, call +1 437-227-8865 to arrange your ride.");
    return;
  }
  if (seats <= kids) {
    invalid(form, seatsEl, "Include a seat for the adult travelling with the child.");
    return;
  }
  const large = Number(values.bagsLarge);
  const small = Number(values.bagsSmall);
  if (!(large + small / 2 <= 4)) {
    invalid(form, $("bagsLarge"), "Reduce your luggage or contact us to arrange another vehicle.");
    return;
  }
  const fare = fareFor(CONFIG.groupShown, CONFIG.launchRoute);
  submitForm(form, {
    type: "booking",
    _honey: values._honey,
    route: ROUTES[CONFIG.launchRoute].label,
    pickup: values.pickup,
    date: values.date,
    time: $("pickup").selectedOptions[0].dataset.time,
    seats,
    group_shown: CONFIG.groupShown,
    children: kids,
    baggage: large + " large, " + small + " small",
    pets: values.pets,
    serviceAnimal: values.pets === "Service animal" ? "yes" : "no",
    email: values.email,
    phone: values.phone.trim(),
    fare_per_seat: money(fare),
    fare_total: money(fare * seats),
    consented_at: values.consented_at
  });
}

function wireCalc() {
  const route = $("calcRoute");
  const range = $("calcRange");
  const countEl = $("calcCount");
  const fareOut = $("calcFare");
  const timeOut = $("calcTime");
  if (!route || !range) return;

  const update = () => {
    const count = Number(range.value);
    const fare = fareFor(count, route.value);
    countEl.textContent = count;
    fareOut.textContent = money(fare);
    timeOut.textContent = ROUTES[route.value].departure;
  };

  range.addEventListener("input", update);
  route.addEventListener("change", update);
  update();
}

function wireForms() {
  document.querySelectorAll("form").forEach(form => {
    form.querySelector("[data-status]").id = (form.id || form.dataset.form) + "Status";
    const announcement = document.createElement("p");
    announcement.className = "form-announcement";
    announcement.setAttribute("role", "status");
    form.after(announcement);
    form.addEventListener("input", event => {
      if (event.target.hasAttribute("aria-invalid")) {
        markInvalid(event.target, false);
        setStatus(form, "", true);
      }
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (form.inert || form.hidden || form.elements._honey.value) return;
      form.querySelectorAll("[aria-invalid]").forEach(field => markInvalid(field, false));
      const required = [...form.querySelectorAll("[required]")];
      const first = required.find(field => field.type === "checkbox" ? !field.checked : !field.value.trim());
      if (first) {
        invalid(form, first, first.type === "checkbox"
          ? "Please check the consent box to continue."
          : "Please fill in the required fields.");
        return;
      }
      const email = form.elements.email;
      if (!email.validity.valid || !validEmail(email.value)) {
        invalid(form, email, "Please enter a valid email address.");
        return;
      }
      const values = Object.fromEntries(new FormData(form));
      values.email = email.value.trim();
      values.consented_at = new Date().toISOString();
      if (form.id === "reservation") {
        book(form, values);
        return;
      }
      if (form.id === "waitlist") {
        fillDates();
        if (form.hidden) return;
        values.route = ROUTES[CONFIG.launchRoute].label;
      }
      submitForm(form, { type: form.dataset.form, ...values });
    });
    form.querySelector('button[type="submit"]').disabled = false;
  });
}

function wireSurvey() {
  const form = document.querySelector('[data-form="feedback"]');
  const interest = form.elements.namedItem("return");
  const origin = form.elements.namedItem("returnFrom");
  const originField = origin.closest("label");

  function syncOriginField() {
    const hideOrigin = interest.value === "No";
    origin.disabled = hideOrigin;
    originField.hidden = hideOrigin;
  }

  interest.addEventListener("change", syncOriginField);
  form.addEventListener("reset", () => queueMicrotask(syncOriginField));
  syncOriginField();
}

function wireNavigation() {
  const toggle = document.querySelector(".menu-toggle");
  const nav = $("sections");
  function expand(open) {
    toggle.setAttribute("aria-expanded", String(open));
  }
  toggle.addEventListener("click", () => expand(toggle.getAttribute("aria-expanded") === "false"));
  for (const link of nav.querySelectorAll('a[href^="#"]')) {
    $(link.hash.slice(1)).tabIndex = -1;
  }
  nav.addEventListener("click", () => expand(false));
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      expand(false);
      toggle.focus();
    }
  });
  function closeOutside(event) {
    if (!nav.contains(event.target) && !toggle.contains(event.target)) expand(false);
  }
  document.addEventListener("click", closeOutside);
  document.addEventListener("focusin", closeOutside);
  matchMedia("(max-width: 1039px)").addEventListener("change", () => expand(false));

  const visible = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    document.querySelector(".mobilebar").hidden = visible.size > 0;
  });
  document.querySelectorAll(".hero__actions, #book, #feedback, #contact, footer").forEach(el => observer.observe(el));
}

function refreshBooking() {
  fillDates();
  syncBags();
  syncService();
}

for (const field of [dateEl, $("pickup")]) field.addEventListener("change", render);
for (const field of [$("bagsLarge"), $("bagsSmall")]) field.addEventListener("change", syncBags);
$("pets").addEventListener("change", syncService);
wireForms();
wireSurvey();
wireCalc();
wireNavigation();
const trip = $("qew-trip");
const routeMap = trip.ownerSVGElement;
const marker = trip.closest("g");
const playback = $("qew-playback");
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
if (typeof trip.beginElement === "function") {
  let visible = false;
  let started = false;
  let paused = false;

  function updateRouteMotion() {
    playback.hidden = motionPreference.matches;
    const playing = visible && !paused && !motionPreference.matches;
    if (playing && !started) {
      // Start at the first frame before showing the marker.
      routeMap.pauseAnimations();
      routeMap.setCurrentTime(0);
      trip.beginElement();
      routeMap.setCurrentTime(0);
      started = true;
    }
    marker.setAttribute("visibility", started && !motionPreference.matches ? "visible" : "hidden");
    if (playing) routeMap.unpauseAnimations();
    else routeMap.pauseAnimations();
  }

  playback.addEventListener("click", () => {
    paused = !paused;
    playback.textContent = paused ? "Resume animation" : "Pause animation";
    updateRouteMotion();
  });
  const routeObserver = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= 0.3;
    updateRouteMotion();
  }, { threshold: 0.3 });
  routeObserver.observe(routeMap);
  motionPreference.addEventListener("change", updateRouteMotion);
}
refreshBooking();
window.addEventListener("pageshow", refreshBooking);
document.addEventListener("visibilitychange", () => { if (!document.hidden) fillDates(); });
setInterval(fillDates, 30000);
