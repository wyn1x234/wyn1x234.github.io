const CONFIG = {
  seatsInVan: 7,
  bookedBase: 2,
  groupShown: 3,
  launchRoute: "burlington",
  email: "uppercanadaexpress@gmail.com",
  formAction: "https://formsubmit.co/uppercanadaexpress@gmail.com",
  subject: "SaveOnCab — website enquiry"
};

const ROUTES = {
  burlington: {
    label: "Niagara Falls — Burlington GO",
    departure: "6:45 AM",
    pickup: "Niagara Falls 6:45 AM · St. Catharines 7:05 AM",
    fares: { 7: 34.9, 6: 39.9, 5: 49.9, 4: 49.9, 3: 59.9 }
  },
  welland: {
    label: "Niagara Falls — Niagara College, Welland",
    departure: "7:30 AM",
    pickup: "Morrison @ Dorchester hub 7:30 AM",
    fares: { 7: 9.5, 6: 11, 5: 13, 4: 16, 3: 22 }
  },
  brock: {
    label: "Niagara Falls — Brock University, Thorold",
    departure: "7:30 AM",
    pickup: "Morrison @ Dorchester hub 7:30 AM",
    fares: { 7: 8, 6: 10, 5: 11, 4: 12.5, 3: 17 }
  },
  stoney: {
    label: "Niagara Falls — Confederation GO, Stoney Creek",
    departure: "7:30 AM",
    pickup: "Stanley @ Hwy 420 7:30 AM",
    fares: { 7: 19.5, 6: 23, 5: 27.5, 4: 34, 3: 45 }
  }
};

const $ = (id) => document.getElementById(id);

const dateEl = $("date");
const seatsEl = $("seats");
const bookedEl = $("booked");
const fareEl = $("fare");
const hintEl = $("fareHint");
const totalEl = $("totalHint");
const labelEl = $("departureLabel");

function money(value) {
  return "$" + value.toFixed(2);
}

function fareFor(total, routeKey) {
  const fares = ROUTES[routeKey].fares;
  const key = Math.min(CONFIG.seatsInVan, Math.max(3, total));
  return fares[key];
}

function isoDate(d) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

const LAUNCH_DATE = new Date(2026, 11, 15);
const BOOK_OPEN_DATE = new Date(LAUNCH_DATE.getTime() - 3 * 86400000);

function fillDates() {
  const now = new Date();
  const options = [];
  for (let i = 0; i <= 45 && options.length < 5; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (d < LAUNCH_DATE) continue;
    const weekday = d.getDay();
    if (weekday === 0 || weekday === 6) continue;
    const cutoff = new Date(d.getTime() - 86400000);
    cutoff.setHours(18, 45, 0, 0);
    if (now >= cutoff) continue;
    if (d.getTime() - now.getTime() > 72 * 3600000) continue;
    const label = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    options.push(`<option value="${isoDate(d)}">${label}</option>`);
  }
  if (options.length) {
    dateEl.innerHTML = options.join("");
  } else {
    const open = BOOK_OPEN_DATE.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
    dateEl.innerHTML = `<option value="">Bookings open ${open}</option>`;
  }
}

function render() {
  const route = ROUTES[CONFIG.launchRoute];
  const seats = Number(seatsEl.value) || 1;
  const total = CONFIG.bookedBase + seats;
  const shown = Math.min(total, CONFIG.groupShown);
  const fare = fareFor(CONFIG.groupShown, CONFIG.launchRoute);

  bookedEl.textContent = shown;
  fareEl.textContent = money(fare);
  totalEl.textContent = "Total for " + seats + (seats === 1 ? " seat: " : " seats: ") + money(fare * seats) + ".";

  const chosen = dateEl.options[dateEl.selectedIndex];
  const day = chosen && chosen.value ? chosen.textContent : "";
  labelEl.textContent = day ? day + " · " + route.departure : route.departure;

  hintEl.textContent = total > CONFIG.groupShown
    ? "More than three want in. At 6:45 PM we finalise the groups — everyone rides, and no one pays more than this."
    : "At 6:45 PM we finalise the groups. If more passengers join, your fare goes down — it never goes up.";
  hintEl.classList.remove("hint--warn");
}

function validEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function setStatus(form, text, ok) {
  const el = form.querySelector("[data-status]");
  if (!el) return;
  el.textContent = text;
  el.classList.remove("status--ok", "status--err");
  el.classList.add(ok ? "status--ok" : "status--err");
}

function ensureFrame() {
  let frame = $("sendFrame");
  if (!frame) {
    frame = document.createElement("iframe");
    frame.id = "sendFrame";
    frame.name = "sendFrame";
    frame.style.display = "none";
    frame.setAttribute("aria-hidden", "true");
    document.body.appendChild(frame);
  }
  return frame;
}

function postPayload(payload) {
  ensureFrame();
  const form = document.createElement("form");
  form.action = CONFIG.formAction;
  form.method = "POST";
  form.target = "sendFrame";
  form.style.display = "none";

  const data = Object.assign({}, payload, {
    _subject: CONFIG.subject,
    _captcha: "false",
    _template: "table"
  });

  Object.entries(data).forEach(([name, value]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
  setTimeout(() => form.remove(), 5000);
}

function submitForm(form, payload) {
  if (!CONFIG.formAction) {
    setStatus(form, "Demo mode: the form is not connected to an inbox yet.", false);
    return;
  }
  postPayload(payload);
  form.reset();
  if (form.id === "book") {
    fillDates();
    render();
  }
  setStatus(form, "Thanks — your message is on its way. We will reply to your email.", true);
}

function wireBooking() {
  const form = $("book");
  if (!form) return;
  const petsEl = $("pets");
  const serviceNote = $("serviceNote");
  const bagsLargeEl = $("bagsLarge");
  const bagsSmallEl = $("bagsSmall");
  const childrenEl = $("children");
  const luggageHint = $("luggageHint");
  const syncLuggage = () => {
    if (!luggageHint) return;
    const used = Number(bagsLargeEl.value) + Number(bagsSmallEl.value) / 2;
    luggageHint.textContent = "Luggage space used: " + used + " of 4.";
    luggageHint.classList.toggle("hint--warn", used > 4);
  };
  if (bagsLargeEl && bagsSmallEl) {
    bagsLargeEl.addEventListener("change", syncLuggage);
    bagsSmallEl.addEventListener("change", syncLuggage);
    syncLuggage();
  }
  if (petsEl && serviceNote) {
    const syncService = () => { serviceNote.hidden = petsEl.value !== "Service animal"; };
    petsEl.addEventListener("change", syncService);
    syncService();
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const email = form.querySelector('[name="email"]');
    const phone = form.querySelector('[name="phone"]');
    if (!email.value.trim()) {
      setStatus(form, "We need an email to confirm your seat.", false);
      email.focus();
      return;
    }
    if (!validEmail(email.value)) {
      setStatus(form, "That email does not look right.", false);
      email.focus();
      return;
    }
    const consentBox = form.querySelector('input[name="consent"]');
    if (consentBox && !consentBox.checked) {
      setStatus(form, "Please accept the Terms of Use and Privacy Policy.", false);
      consentBox.focus();
      return;
    }
    if (!dateEl.value) {
      setStatus(form, "The first rides leave on 15 December, and booking opens 12 December. Leave your email in the contact form and we'll remind you.", false);
      return;
    }
    const seats = Number(seatsEl.value) || 1;
    const large = Number(bagsLargeEl.value) || 0;
    const small = Number(bagsSmallEl.value) || 0;
    if (large + small / 2 > 4) {
      setStatus(form, "The luggage space on this van is full: four large bags or eight small ones. Write to us and we'll arrange a second vehicle.", false);
      return;
    }
    const kids = Number(childrenEl.value) || 0;
    if (kids > 0 && seats < kids + 1) {
      setStatus(form, "Add a seat for the adult travelling with the child — children ride with an adult.", false);
      return;
    }
    if (kids > 1) {
      setStatus(form, "Two or more children per adult are arranged by phone: call +1 437-227-8865 and we'll sort out the seats.", false);
      return;
    }
    const petChoice = $("pets").value;
    const route = ROUTES[CONFIG.launchRoute];
    submitForm(form, {
      type: "booking",
      route: route.label,
      pickup: route.pickup,
      date: dateEl.value,
      time: route.departure,
      seats: seats,
      children: kids,
      baggage: large + " large, " + small + " small",
      pets: petChoice,
      serviceAnimal: petChoice === "Service animal" ? "yes" : "no",
      email: email.value.trim(),
      phone: phone.value.trim(),
      fare: fareFor(CONFIG.groupShown, CONFIG.launchRoute),
      passengers: CONFIG.bookedBase + seats,
      consented_at: new Date().toISOString()
    });
  });
}

function wireCalc() {
  const route = $("calcRoute");
  const range = $("calcRange");
  const countEl = $("calcCount");
  const fareOut = $("calcFare");
  const totalOut = $("calcTotal");
  const timeOut = $("calcTime");
  if (!route || !range) return;

  const update = () => {
    const count = Number(range.value);
    const fare = fareFor(count, route.value);
    countEl.textContent = count;
    fareOut.textContent = money(fare);
    totalOut.textContent = money(fare * count);
    timeOut.textContent = ROUTES[route.value].departure;
  };

  range.addEventListener("input", update);
  route.addEventListener("change", update);
  update();
}

function wireForms() {
  document.querySelectorAll("form[data-form]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const missing = [...form.querySelectorAll("[required]")].some((field) => !field.value.trim());
      if (missing) {
        setStatus(form, "Fill in the required fields, please.", false);
        return;
      }
      const email = form.querySelector('input[type="email"]');
      if (email && !validEmail(email.value)) {
        setStatus(form, "That email does not look right.", false);
        return;
      }

      const consentBox = form.querySelector('input[name="consent"]');
      if (consentBox && !consentBox.checked) {
        setStatus(form, "Please accept the Terms of Use and Privacy Policy.", false);
        consentBox.focus();
        return;
      }

      const values = Object.fromEntries(new FormData(form).entries());
      submitForm(form, { type: form.dataset.form, ...values, consented_at: new Date().toISOString() });
    });
  });
}

if (dateEl) fillDates();
if (seatsEl) seatsEl.addEventListener("change", render);
wireBooking();
wireForms();
wireCalc();
if (dateEl) render();
