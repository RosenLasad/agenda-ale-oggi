(function(){
    "use strict";

    var START_YEAR = 2026;
    var STORAGE_KEY = "agenda_ale_2026_v1";

    var MONTHS_IT = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
    var DOW_IT = ["Lun","Mar","Mer","Gio","Ven","Sab","Dom"];

    var CONTACT_CATEGORY_LABELS = {
      lavoro: "Lavoro",
      amici: "Amici",
      famiglia: "Famiglia",
      clienti: "Clienti",
      fornitori: "Fornitori",
      altro: "Altro"
    };

    var EVENT_CATEGORY_LABELS = {
      work: "Lavoro",
      priv: "Privato",
      sdac: "SDAC",
      other: "Altro"
    };


    function $(sel){ return document.querySelector(sel); }
    function pad2(n){ return String(n).padStart(2,"0"); }
    function isoDate(d){ return d.getFullYear()+"-"+pad2(d.getMonth()+1)+"-"+pad2(d.getDate()); }
    function clamp(n,min,max){ return Math.max(min, Math.min(max, n)); }
    function uid(){ return Math.random().toString(16).slice(2) + Date.now().toString(16); }
    function parseISO(s){
      var p = s.split("-").map(Number);
      return new Date(p[0], p[1]-1, p[2], 12,0,0,0);
    }

    function getMonthCursorDate(){
      return new Date(currentYear, currentMonth, 1, 12, 0, 0, 0);
    }

    function shiftCalendarMonth(delta){
      var base = getMonthCursorDate();
      base.setMonth(base.getMonth() + delta);
      currentYear = base.getFullYear();
      currentMonth = base.getMonth();
    }


    function normalizeEventCategory(value){
      var raw = String(value || "").trim().toLowerCase();
      var map = {
        work: "work",
        lavoro: "work",
        priv: "priv",
        private: "priv",
        privato: "priv",
        sdac: "sdac",
        other: "other",
        altro: "other"
      };
      return map[raw] || "other";
    }

    function eventCategoryLabel(value){
      return EVENT_CATEGORY_LABELS[normalizeEventCategory(value)] || "Altro";
    }

    function normalizeContactCategory(value){
      var raw = String(value || "").trim().toLowerCase();
      var map = {
        work: "lavoro",
        lavoro: "lavoro",
        friends: "amici",
        amici: "amici",
        family: "famiglia",
        famiglia: "famiglia",
        clients: "clienti",
        clienti: "clienti",
        suppliers: "fornitori",
        fornitori: "fornitori",
        other: "altro",
        altro: "altro"
      };
      return map[raw] || "altro";
    }

    function normalizeContact(contact){
      var c = contact && typeof contact === "object" ? contact : {};
      return {
        id: c.id || uid(),
        name: String(c.name || "").trim(),
        phone: String(c.phone || "").trim(),
        email: String(c.email || "").trim(),
        category: normalizeContactCategory(c.category),
        notes: String(c.notes || "").trim()
      };
    }

    function contactCategoryLabel(value){
      return CONTACT_CATEGORY_LABELS[normalizeContactCategory(value)] || "Altro";
    }

    function defaultState(){
      return { version:"v1-fix", updatedAt:new Date().toISOString(), events:{}, todos:[], notes:"", contacts:[] };
    }

    function loadState(){
      try{
        var raw = localStorage.getItem(STORAGE_KEY);
        if(!raw) return defaultState();
        var obj = JSON.parse(raw);
        if(!obj || typeof obj !== "object") return defaultState();
        if(!obj.events) obj.events = {};
        if(!Array.isArray(obj.todos)) obj.todos = [];
        if(typeof obj.notes !== "string") obj.notes = "";
        if(!Array.isArray(obj.contacts)) obj.contacts = [];
        obj.updatedAt = obj.updatedAt || new Date().toISOString();
        return obj;
      }catch(e){
        return defaultState();
      }
    }

    var state = loadState();
    Object.keys(state.events || {}).forEach(function(dateISO){
      state.events[dateISO] = (state.events[dateISO] || []).map(function(ev){
        if(!ev || typeof ev !== "object") return ev;
        ev.cat = normalizeEventCategory(ev.cat);
        return ev;
      });
    });
    var currentMonth = 0;
    var currentYear = START_YEAR;
    var selectedISO = null;
    var saveTimer = null;
    var liveTodayISO = isoDate(getTodayDate());
    var todayViewOffset = 0;

    // --- Cloud sync (Netlify Identity + Functions + Blobs) ---
    var remoteSaveTimer = null;

    function getAuthHeaders(){
      try{
        var u = window.netlifyIdentity && window.netlifyIdentity.currentUser && window.netlifyIdentity.currentUser();
        var token = u && u.token && u.token.access_token;
        return token ? { "Authorization": "Bearer " + token } : {};
      }catch(e){
        return {};
      }
    }

    async function loadRemoteState(){
      var res = await fetch("/api/agenda", { method:"GET", headers: getAuthHeaders() });
      if(res.status === 401) return null; // non loggato
      if(!res.ok) throw new Error("Remote load failed");
      var obj = await res.json();
      return obj ? obj.data : null;
    }

    async function saveRemoteState(payload){
      var res = await fetch("/api/agenda", {
        method:"PUT",
        headers: Object.assign({ "content-type":"application/json" }, getAuthHeaders()),
        body: JSON.stringify(payload)
      });
      if(res.status === 401) return; // non loggato
      if(!res.ok) throw new Error("Remote save failed");
    }

    function scheduleRemoteSave(){
      if(remoteSaveTimer) clearTimeout(remoteSaveTimer);
      remoteSaveTimer = setTimeout(function(){
        saveRemoteState(state).catch(function(e){
          console.warn("Salvataggio cloud fallito:", e);
        });
      }, 1200);
    }

    function hasLocalData(s){
      try{
        return (s && (Object.keys(s.events||{}).length || (s.todos||[]).length || (s.contacts||[]).length || (s.notes||"").trim().length));
      }catch(e){ return false; }
    }

    async function syncFromCloudOrSeed(){
      try{
        var remote = await loadRemoteState();
        if(remote && typeof remote === "object"){
          state = remote;
          state.updatedAt = new Date().toISOString();
          try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){}
          quickNotes.value = state.notes || "";
          renderAll();
          updateStorageStatus(true);
          
         
          return;
        }
        // cloud vuoto: se hai già roba in locale, semina il cloud
        if(hasLocalData(state)){
          scheduleRemoteSave();
        }
      }catch(e){
        console.warn("Sync cloud fallita:", e);
      }
    }
    // --- /Cloud sync ---


    // DOM
    var tabs = Array.prototype.slice.call(document.querySelectorAll(".tab"));
    var viewCalendar = $("#view-calendar");
    var viewNotebook = $("#view-notebook");
    var viewContacts = $("#view-contacts");
    var viewToday = $("#view-today");

    var calListGrid = $("#calListGrid");

    var monthTitle = $("#monthTitle");
    var prevMonth = $("#prevMonth");
    var nextMonth = $("#nextMonth");
    var jumpToday = $("#jumpToday");

    var storageStatus = $("#storageStatus");
    var todoMiniPanel = $("#todoMiniPanel");
    var toggleTodos = $("#toggleTodos");
    var openTodosBtn = $("#openTodosBtn");
    var todoActiveList = $("#todoActiveList");

    var agendaWeekCount = $("#agendaWeekCount");
    var agendaWeekList = $("#agendaWeekList");
    var btnExport = $("#btnExport");
    var importFile = $("#importFile");
    var btnReset = $("#btnReset");

    var todoSearch = $("#todoSearch");
    var todoFilter = $("#todoFilter");
    var todoText = $("#todoText");
    var todoPriority = $("#todoPriority");
    var todoTag = $("#todoTag");
    var addTodo = $("#addTodo");
    var todoTotalCount = $("#todoTotalCount");
    var todoList = $("#todoList");

    var quickNotes = $("#quickNotes");
    var todayPrevBtn = $("#todayPrevBtn");
    var todayNextBtn = $("#todayNextBtn");

    // Contacts
    var contactSearch = $("#contactSearch");
    var contactCategoryFilter = $("#contactCategoryFilter");
    var openContactBtn = $("#openContactBtn");
    var contactList = $("#contactList");
    var contactsMeta = $("#contactsMeta");

    var contactOverlay = $("#contactOverlay");
    var contactModalTitle = $("#contactModalTitle");
    var closeContactBtn = $("#closeContactBtn");
    var saveContactBtn = $("#saveContactBtn");
    var contactName = $("#contactName");
    var contactPhone = $("#contactPhone");
    var contactEmail = $("#contactEmail");
    var contactCategory = $("#contactCategory");
    var contactNotes = $("#contactNotes");

    var editingContactId = null;
    var expandedContactId = null;

    // Day modal
    var overlay = $("#dayOverlay");
    var dayTitle = $("#dayTitle");
    var dayEventsList = $("#dayEventsList");
    var btnCloseDay = $("#btnCloseDay");
    var btnPrintDay = $("#btnPrintDay");

    var evTime = $("#evTime");
    var evTitle = $("#evTitle");
    var evNotes = $("#evNotes");
    var evCat = $("#evCat");
    var btnAddEvent = $("#btnAddEvent");
    var btnCancelEventEdit = $("#btnCancelEventEdit");
    var addEventTitle = $("#addEventTitle");
    var editingEventId = null;

var addEventCard = document.getElementById("addEventCard");
var eventsCard   = document.getElementById("eventsCard");

function setCollapsed(card, collapsed){
  if(!card) return;
  card.classList.toggle("collapsed", collapsed);
  var header = card.querySelector(".collapsibleHeader");
  if(header) header.setAttribute("aria-expanded", collapsed ? "false" : "true");
}

function wireCollapse(card){
  if(!card) return;
  var header = card.querySelector(".collapsibleHeader");
  if(!header) return;

  function toggle(){
    var isCollapsed = card.classList.contains("collapsed");
    setCollapsed(card, !isCollapsed);

    // Se sto aprendo "Aggiungi evento", metto il focus sul titolo
    if(card.id === "addEventCard" && isCollapsed){
      setTimeout(function(){
        try{ evTitle.focus(); }catch(e){}
      }, 60);
    }
  }

  header.addEventListener("click", toggle);
  header.addEventListener("keydown", function(e){
    if(e.key === "Enter" || e.key === " "){
      e.preventDefault();
      toggle();
    }
  });
}

function resetEventForm(){
  editingEventId = null;
  if(addEventTitle) addEventTitle.textContent = "Aggiungi evento";
  if(btnAddEvent) btnAddEvent.textContent = "Aggiungi";
  if(btnCancelEventEdit) btnCancelEventEdit.hidden = true;
  if(evTime) evTime.value = "";
  if(evTitle) evTitle.value = "";
  if(evNotes) evNotes.value = "";
  if(evCat) evCat.value = "other";
}

function startEventEdit(ev){
  if(!ev) return;
  editingEventId = ev.id || null;
  if(addEventTitle) addEventTitle.textContent = "Modifica evento";
  if(btnAddEvent) btnAddEvent.textContent = "Salva modifiche";
  if(btnCancelEventEdit) btnCancelEventEdit.hidden = false;
  if(evTime) evTime.value = ev.time || "";
  if(evTitle) evTitle.value = ev.title || "";
  if(evNotes) evNotes.value = ev.notes || "";
  if(evCat) evCat.value = normalizeEventCategory(ev.cat);

  setCollapsed(addEventCard, false);
  setCollapsed(eventsCard, false);

  setTimeout(function(){
    try{ evTitle.focus(); }catch(e){}
  }, 30);
}

function cancelEventEdit(){
  resetEventForm();
  setCollapsed(addEventCard, true);
  setCollapsed(eventsCard, false);
}

function handleEventSubmit(){
  if(editingEventId) updateEvent();
  else addEvent();
}

function iconSvg(name){
  if(name === "edit") return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"/></svg>';
  if(name === "trash") return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';
  return "";
}

wireCollapse(addEventCard);
wireCollapse(eventsCard);
resetEventForm();
    function setView(view){
      tabs.forEach(function(t){ t.classList.toggle("active", t.getAttribute("data-view") === view); });
      if(viewCalendar) viewCalendar.classList.toggle("hidden", view !== "calendar");
      if(viewNotebook) viewNotebook.classList.toggle("hidden", view !== "notebook");
      if(viewContacts) viewContacts.classList.toggle("hidden", view !== "contacts");
      if(viewToday) viewToday.classList.toggle("hidden", view !== "today");

      if(view === "calendar") renderSummary();
      if(view === "notebook") renderTodos();
      if(view === "contacts") renderContacts();
      if(view === "today") renderTodayPanel();
    }

function getTodayViewDate(){
  var base = getTodayDate();
  base.setDate(base.getDate() + todayViewOffset);
  return base;
}

function renderTodayPanel(){
  if(window.renderTodayView) window.renderTodayView(getTodayViewDate(), { offset: todayViewOffset });
}

function openNotebookToAddTodo(){
  setView("notebook");
  setTimeout(function(){
    try{
      todoText.scrollIntoView({ behavior:"smooth", block:"center" });
      todoText.focus();
    }catch(e){}
  }, 50);
}


function getContactExcerpt(contact){
  var raw = String((contact && contact.notes) || "").trim();
  if(!raw) raw = String((contact && contact.phone) || (contact && contact.email) || "").trim();
  if(!raw) raw = "Nessun dettaglio aggiunto.";
  if(raw.length > 88) raw = raw.slice(0, 87) + "…";
  return raw;
}

function filteredContacts(){
  var q = String((contactSearch && contactSearch.value) || "").trim().toLowerCase();
  var cat = String((contactCategoryFilter && contactCategoryFilter.value) || "all");
  var items = (state.contacts || []).map(normalizeContact);

  if(q){
    items = items.filter(function(contact){
      return [contact.name, contact.phone, contact.email, contact.notes].some(function(value){
        return String(value || "").toLowerCase().indexOf(q) !== -1;
      });
    });
  }

  if(cat !== "all") items = items.filter(function(contact){ return contact.category === cat; });

  items.sort(function(a,b){
    return (a.name || "").localeCompare((b.name || ""), "it", { sensitivity:"base" });
  });

  return items;
}

function openContactModal(contactId){
  if(!contactOverlay) return;

  var contact = null;
  if(contactId){
    contact = (state.contacts || []).find(function(item){ return item.id === contactId; }) || null;
  }

  editingContactId = contact ? contact.id : null;
  contactModalTitle.textContent = contact ? "Modifica contatto" : "Aggiungi contatto";
  saveContactBtn.textContent = contact ? "Salva modifiche" : "Salva";

  contactName.value = contact ? (contact.name || "") : "";
  contactPhone.value = contact ? (contact.phone || "") : "";
  contactEmail.value = contact ? (contact.email || "") : "";
  contactCategory.value = contact ? normalizeContactCategory(contact.category) : "altro";
  contactNotes.value = contact ? (contact.notes || "") : "";

  contactOverlay.style.display = "flex";
  contactOverlay.setAttribute("aria-hidden", "false");

  setTimeout(function(){
    try{ contactName.focus(); }catch(e){}
  }, 30);
}

function closeContactModal(){
  if(!contactOverlay) return;
  contactOverlay.style.display = "none";
  contactOverlay.setAttribute("aria-hidden", "true");
  editingContactId = null;
}

function saveContact(){
  if(!contactName) return;

  var payload = normalizeContact({
    id: editingContactId || uid(),
    name: contactName.value,
    phone: contactPhone.value,
    email: contactEmail.value,
    category: contactCategory.value,
    notes: contactNotes.value
  });

  if(!payload.name){
    contactName.focus();
    return;
  }

  if(!Array.isArray(state.contacts)) state.contacts = [];

  var existingIndex = state.contacts.findIndex(function(item){ return item.id === payload.id; });
  if(existingIndex >= 0) state.contacts[existingIndex] = payload;
  else state.contacts.unshift(payload);

  expandedContactId = payload.id;
  touchAndSave();
  closeContactModal();
  renderContacts();
  setView("contacts");
}

function deleteContact(id){
  var contact = (state.contacts || []).find(function(item){ return item.id === id; });
  if(!contact) return;

  if(!window.confirm('Vuoi eliminare "' + (contact.name || 'questo contatto') + '"?')) return;

  state.contacts = (state.contacts || []).filter(function(item){ return item.id !== id; });
  if(expandedContactId === id) expandedContactId = null;
  touchAndSave();
  renderContacts();
}

function renderContacts(){
  if(!contactList || !contactsMeta) return;

  var total = (state.contacts || []).length;
  var items = filteredContacts();
  contactList.innerHTML = "";

  if(total === 0){
    contactsMeta.textContent = "Nessun contatto salvato.";
    var emptyState = document.createElement("div");
    emptyState.className = "emptyState";
    emptyState.innerHTML = '<div>Nessun contatto salvato.</div><div style="margin-top:6px">Tocca “Aggiungi nuovo” per creare il primo contatto.</div>';
    contactList.appendChild(emptyState);
    return;
  }

  contactsMeta.textContent = items.length + " visibili · " + total + " totali";

  if(items.length === 0){
    var noMatch = document.createElement("div");
    noMatch.className = "emptyState";
    noMatch.textContent = "Nessun contatto corrisponde ai filtri attivi.";
    contactList.appendChild(noMatch);
    return;
  }

  items.forEach(function(contact){
    var item = document.createElement("div");
    item.className = "item contactItem" + (expandedContactId === contact.id ? " expanded" : "");
    item.setAttribute("role", "button");
    item.tabIndex = 0;
    item.title = expandedContactId === contact.id ? "Chiudi dettagli" : "Apri dettagli";

    function toggle(){
      expandedContactId = expandedContactId === contact.id ? null : contact.id;
      renderContacts();
    }

    item.addEventListener("click", toggle);
    item.addEventListener("keydown", function(e){
      if(e.key === "Enter" || e.key === " "){
        e.preventDefault();
        toggle();
      }
    });

    var body = document.createElement("div");
    body.className = "itemText";

    var head = document.createElement("div");
    head.className = "contactHead";

    var left = document.createElement("div");
    left.style.minWidth = "0";

    var name = document.createElement("div");
    name.className = "contactName";
    name.textContent = contact.name || "Senza nome";

    var excerpt = document.createElement("div");
    excerpt.className = "contactExcerpt";
    excerpt.textContent = getContactExcerpt(contact);

    left.appendChild(name);
    left.appendChild(excerpt);

    var badge = document.createElement("span");
    badge.className = "badge contactCategory";
    badge.textContent = contactCategoryLabel(contact.category);

    head.appendChild(left);
    head.appendChild(badge);
    body.appendChild(head);

    var details = document.createElement("div");
    details.className = "contactDetails";

    function appendDetail(label, valueNode){
      var row = document.createElement("div");
      row.className = "contactDetailRow";
      var lab = document.createElement("div");
      lab.className = "contactDetailLabel";
      lab.textContent = label;
      var val = document.createElement("div");
      val.className = "contactDetailValue";
      if(typeof valueNode === "string") val.textContent = valueNode;
      else if(valueNode) val.appendChild(valueNode);
      row.appendChild(lab);
      row.appendChild(val);
      details.appendChild(row);
    }

    if(contact.phone){
      var phoneLink = document.createElement("a");
      phoneLink.href = "tel:" + contact.phone.replace(/\s+/g, "");
      phoneLink.textContent = contact.phone;
      phoneLink.addEventListener("click", function(e){ e.stopPropagation(); });
      appendDetail("Telefono", phoneLink);
    }

    if(contact.email){
      var emailLink = document.createElement("a");
      emailLink.href = "mailto:" + contact.email;
      emailLink.textContent = contact.email;
      emailLink.addEventListener("click", function(e){ e.stopPropagation(); });
      appendDetail("Email", emailLink);
    }

    if(contact.notes){
      appendDetail("Note", contact.notes);
    }

    if(!contact.phone && !contact.email && !contact.notes){
      appendDetail("Dettagli", "Nessun dettaglio aggiunto.");
    }

    var actions = document.createElement("div");
    actions.className = "contactActions";

    if(contact.phone){
      var callBtn = document.createElement("a");
      callBtn.className = "smallBtn actionBtnLink";
      callBtn.href = "tel:" + contact.phone.replace(/\s+/g, "");
      callBtn.textContent = "Chiama";
      callBtn.addEventListener("click", function(e){ e.stopPropagation(); });
      actions.appendChild(callBtn);
    }

    if(contact.email){
      var mailBtn = document.createElement("a");
      mailBtn.className = "smallBtn actionBtnLink";
      mailBtn.href = "mailto:" + contact.email;
      mailBtn.textContent = "Email";
      mailBtn.addEventListener("click", function(e){ e.stopPropagation(); });
      actions.appendChild(mailBtn);
    }

    var editBtn = document.createElement("button");
    editBtn.className = "smallBtn";
    editBtn.type = "button";
    editBtn.textContent = "Modifica";
    editBtn.addEventListener("click", function(e){
      e.stopPropagation();
      openContactModal(contact.id);
    });
    actions.appendChild(editBtn);

    var delBtn = document.createElement("button");
    delBtn.className = "smallBtn danger";
    delBtn.type = "button";
    delBtn.textContent = "Elimina";
    delBtn.addEventListener("click", function(e){
      e.stopPropagation();
      deleteContact(contact.id);
    });
    actions.appendChild(delBtn);

    details.appendChild(actions);
    body.appendChild(details);
    item.appendChild(body);
    contactList.appendChild(item);
  });
}

function syncTodoMiniPanelAria(){
  if(!toggleTodos || !todoMiniPanel) return;
  toggleTodos.setAttribute("aria-expanded", String(!todoMiniPanel.classList.contains("collapsed")));
}

function toggleTodoMiniPanel(){
  if(!todoMiniPanel) return;
  todoMiniPanel.classList.toggle("collapsed");
  syncTodoMiniPanelAria();
}

if(toggleTodos){
  toggleTodos.addEventListener("click", toggleTodoMiniPanel);
  toggleTodos.addEventListener("keydown", function(e){
    if(e.key === "Enter" || e.key === " "){
      e.preventDefault();
      toggleTodoMiniPanel();
    }
  });
}

if(openTodosBtn){
  openTodosBtn.addEventListener("click", function(e){
    e.stopPropagation();
    openNotebookToAddTodo();
  });
}


    function touchAndSave(){
      state.updatedAt = new Date().toISOString();
      if(saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(function(){
        try{
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          updateStorageStatus(true);
          // se loggato, salva anche online (debounce separato)
          if(window.netlifyIdentity && window.netlifyIdentity.currentUser && window.netlifyIdentity.currentUser()){
            scheduleRemoteSave();
          }
        }catch(e){
          updateStorageStatus(false);
        }
      }, 120);
    }

    function updateStorageStatus(ok){
      try{
        var raw = localStorage.getItem(STORAGE_KEY) || "";
        var size = raw.length;
        storageStatus.textContent = (ok !== false ? "ok" : "errore") + " · " + Math.round(size/1024) + " KB";
      }catch(e){
        storageStatus.textContent = "errore storage";
      }
    }

    function renderCalendar(){
      monthTitle.textContent = MONTHS_IT[currentMonth] + " " + currentYear;

      // Layout stile screenshot: righe = giorni settimana, colonne = settimane del mese
      calListGrid.innerHTML = "";

      var first = new Date(currentYear, currentMonth, 1, 12);
      var last = new Date(currentYear, currentMonth+1, 0, 12);
      var daysInMonth = last.getDate();

      // JS getDay: 0 Sun..6 Sat -> Monday-based 0..6 (Mon..Sun)
      var firstDowMon0 = (first.getDay() + 6) % 7;

      // quante "colonne settimana" servono (4/5/6 a seconda del mese)
      var weeksCount = Math.ceil((firstDowMon0 + daysInMonth) / 7);

      // Imposta griglia: 1 colonna etichette + settimane
      // (Larghezza fissa per i nomi dei giorni, poi colonne elastiche)
      calListGrid.style.gridTemplateColumns = "max-content repeat(" + weeksCount + ", 1fr)";


      // Matrice [7][weeksCount] con gli ISO date
      var matrix = [];
      for (var r=0; r<7; r++){
        matrix[r] = new Array(weeksCount).fill("");
      }

      for (var dayIndex=1; dayIndex<=daysInMonth; dayIndex++){
        var offset = firstDowMon0 + (dayIndex - 1);
        var row = offset % 7; // 0..6
        var col = Math.floor(offset / 7); // 0..weeksCount-1
        var d = new Date(currentYear, currentMonth, dayIndex, 12);
        matrix[row][col] = isoDate(d);
      }

      var now = new Date();
      var todayISO = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0));

      // Nomi lunghi per la colonna sinistra
      var DOW_FULL = ["Lun","Mar","Mer","Gio","Ven","Sab","Dom"];

      for (var r2=0; r2<7; r2++){
        // Etichetta giorno
        var lab = document.createElement("div");
        lab.className = "wlabel";
        lab.textContent = DOW_FULL[r2];
        calListGrid.appendChild(lab);

        // Celle settimane
        for (var c2=0; c2<weeksCount; c2++){
          var iso = matrix[r2][c2];

          if (!iso){
            var empty = document.createElement("div");
            empty.className = "cellEmpty";
            calListGrid.appendChild(empty);
            continue;
          }

          var el = document.createElement("div");
          el.className = "day";

          var dayNum = parseISO(iso).getDate();
          el.innerHTML = '<div class="dayNum">'+dayNum+'</div>';

          if (todayISO && iso === todayISO){
            var b = document.createElement("div");
            b.className = "today";
            b.textContent = "oggi";
            el.appendChild(b);
          }

          var list = sortedEventsFor(iso);
          var evCount = list.length;
          if (evCount > 0){
            var prev = document.createElement("div");
            prev.className = "evPreview";

            var maxLines = 2;
            var maxChars = 18;

            for (var i=0; i<Math.min(maxLines, evCount); i++){
              var line = document.createElement("div");
              var ckey = normalizeEventCategory(list[i].cat);
              line.className = "evLine cat-" + ckey;
              var txt = (list[i].title || "");
              if (txt.length > maxChars) txt = txt.slice(0, maxChars-1) + "…";
              line.textContent = txt;
              prev.appendChild(line);
            }

            if (evCount > maxLines){
              var more = document.createElement("div");
              more.className = "evMore";
              more.textContent = "+" + (evCount - maxLines);
              prev.appendChild(more);
            }

            el.appendChild(prev);
          }

          (function(dateISO){
            el.addEventListener("click", function(){ openDay(dateISO); });
          })(iso);

          calListGrid.appendChild(el);
        }
      }
    }

    function sortedEventsFor(dateISO){
      var arr = (state.events[dateISO] || []).slice();
      arr.sort(function(a,b){
        var at = a.time || "";
        var bt = b.time || "";
        if(at !== bt) return at.localeCompare(bt);
        return String(a.createdAt||"").localeCompare(String(b.createdAt||""));
      });
      return arr;
    }

    function openDay(dateISO){
      selectedISO = dateISO;
      var d = parseISO(dateISO);
      var title = DOW_IT[(d.getDay()+6)%7] + " " + d.getDate() + " " + MONTHS_IT[d.getMonth()] + " " + d.getFullYear();
      dayTitle.textContent = title;

      resetEventForm();

setCollapsed(addEventCard, true);   // Aggiungi evento chiuso
setCollapsed(eventsCard, false);    // Eventi aperto


      renderDayEvents();
      overlay.style.display = "flex";
      overlay.setAttribute("aria-hidden","false");
setTimeout(function(){ try{ btnCloseDay.focus(); }catch(e){} }, 30);
    }

    function closeDay(){
      overlay.style.display = "none";
      overlay.setAttribute("aria-hidden","true");
      selectedISO = null;
      resetEventForm();
    }

    function renderDayEvents(){
      var iso = selectedISO;
      if(!iso) return;

      var events = sortedEventsFor(iso);
      dayEventsList.innerHTML = "";

      if(events.length === 0){
        var empty = document.createElement("div");
        empty.className = "hint";
        empty.textContent = "Nessun evento per questo giorno.";
        dayEventsList.appendChild(empty);
        return;
      }

      events.forEach(function(ev){
        var item = document.createElement("div");
        item.className = "item";

        var left = document.createElement("div");
        left.className = "itemMain";

        var text = document.createElement("div");
        text.className = "itemText";

        var t = document.createElement("div");
        t.className = "t";
        t.textContent = (ev.time ? ev.time + " · " : "") + (ev.title || "");

        var catKey = normalizeEventCategory(ev.cat);
        var catLabel = eventCategoryLabel(catKey);
        var badge = document.createElement("span");
        badge.className = "badge cat " + catKey;
        badge.textContent = catLabel;
        badge.style.marginRight = "8px";
        t.prepend(badge);

        var s = document.createElement("div");
        s.className = "s";
        s.textContent = ev.notes || "";

        text.appendChild(t);
        if(ev.notes) text.appendChild(s);

        left.appendChild(text);

        var actions = document.createElement("div");
        actions.className = "itemActions";

        var edit = document.createElement("button");
        edit.className = "smallBtn iconBtn";
        edit.type = "button";
        edit.title = "Modifica evento";
        edit.setAttribute("aria-label", "Modifica evento");
        edit.innerHTML = iconSvg("edit");
        edit.addEventListener("click", function(){ startEventEdit(ev); });

        var del = document.createElement("button");
        del.className = "smallBtn danger iconBtn";
        del.type = "button";
        del.title = "Elimina evento";
        del.setAttribute("aria-label", "Elimina evento");
        del.innerHTML = iconSvg("trash");
        del.addEventListener("click", function(){ deleteEvent(iso, ev.id); });

        actions.appendChild(edit);
        actions.appendChild(del);

        item.appendChild(left);
        item.appendChild(actions);
        dayEventsList.appendChild(item);
      });
    }

    function addEvent(){
      var iso = selectedISO;
      if(!iso) return;

      var title = (evTitle.value || "").trim();
      if(!title){ evTitle.focus(); return; }

      var cat = normalizeEventCategory((evCat && evCat.value) ? evCat.value : "other");

      var obj = {
        id: uid(),
        time: evTime.value || "",
        title: title,
        notes: (evNotes.value || "").trim(),
        cat: cat,
        createdAt: new Date().toISOString()
      };

      if(!state.events[iso]) state.events[iso] = [];
      state.events[iso].push(obj);

      touchAndSave();
      renderCalendar();
      renderDayEvents();
      renderSummary();

      resetEventForm();

// chiudi come “Chiudi” e resta sul calendario
closeDay();
setView("calendar");

    }

    function updateEvent(){
      var iso = selectedISO;
      if(!iso || !editingEventId) return;

      var title = (evTitle.value || "").trim();
      if(!title){ evTitle.focus(); return; }

      var arr = state.events[iso] || [];
      var target = null;
      for(var i=0; i<arr.length; i++){
        if(arr[i].id === editingEventId){
          target = arr[i];
          break;
        }
      }

      if(!target){
        cancelEventEdit();
        renderDayEvents();
        return;
      }

      target.time = evTime.value || "";
      target.title = title;
      target.notes = (evNotes.value || "").trim();
      target.cat = normalizeEventCategory((evCat && evCat.value) ? evCat.value : "other");
      target.updatedAt = new Date().toISOString();

      touchAndSave();
      renderCalendar();
      renderDayEvents();
      renderSummary();

      cancelEventEdit();
    }

    function deleteEvent(dateISO, eventId){
      var arr = state.events[dateISO] || [];
      var next = arr.filter(function(e){ return e.id !== eventId; });
      if(next.length === 0) delete state.events[dateISO];
      else state.events[dateISO] = next;

      touchAndSave();
      renderCalendar();
      renderDayEvents();
      renderSummary();
    }

    function escapeHtml(str){
      return String(str)
        .replace(/&/g,"&amp;")
        .replace(/</g,"&lt;")
        .replace(/>/g,"&gt;")
        .replace(/"/g,"&quot;")
        .replace(/'/g,"&#039;");
    }

    function printDay(){
      var iso = selectedISO;
      if(!iso) return;

      var d = parseISO(iso);
      var title = DOW_IT[(d.getDay()+6)%7] + " " + d.getDate() + " " + MONTHS_IT[d.getMonth()] + " " + d.getFullYear();
      var events = sortedEventsFor(iso);

      var html = '<html><head><meta charset="utf-8"><title>'+escapeHtml(title)+'</title>' +
        '<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial;padding:18px}h1{font-size:18px;margin:0 0 10px}.e{border:1px solid #ddd;border-radius:10px;padding:10px;margin:8px 0}.t{font-weight:700}.n{white-space:pre-wrap;margin-top:6px;color:#444}.muted{color:#666}</style>' +
        '</head><body><h1>'+escapeHtml(title)+'</h1>';

      if(events.length){
        events.forEach(function(ev){
          html += '<div class="e"><div class="t">'+escapeHtml("[" + eventCategoryLabel(ev.cat) + "] " + ((ev.time ? ev.time+" · " : "") + (ev.title||"")))+'</div>';
          html += ev.notes ? '<div class="n">'+escapeHtml(ev.notes)+'</div>' : '<div class="muted">—</div>';
          html += '</div>';
        });
      }else{
        html += '<div class="muted">Nessun evento.</div>';
      }

      html += '<script>window.print();<\/script></body></html>';

      var w = window.open("", "_blank");
      if(w){ w.document.open(); w.document.write(html); w.document.close(); }
    }

    // Todos
    function addTodoItem(){
      var text = (todoText.value || "").trim();
      if(!text){ todoText.focus(); return; }

      var obj = {
        id: uid(),
        text: text,
        priority: todoPriority.value || "med",
        tag: (todoTag.value || "").trim(),
        done: false,
        createdAt: new Date().toISOString(),
        doneAt: ""
      };

      state.todos.unshift(obj);
      todoText.value = "";
      todoTag.value = "";
      todoPriority.value = "med";

      touchAndSave();
renderTodos();
renderSummary();

// torna “a casa”
setView("calendar");
window.scrollTo({ top: 0, behavior: "smooth" });

    }

    function toggleTodo(id, done){
      var t = state.todos.find(function(x){ return x.id === id; });
      if(!t) return;
      t.done = !!done;
      t.doneAt = t.done ? new Date().toISOString() : "";
      touchAndSave();
      renderTodos();
      renderSummary();
    }

    function deleteTodo(id){
      state.todos = state.todos.filter(function(x){ return x.id !== id; });
      touchAndSave();
      renderTodos();
      renderSummary();
    }

    function renderTodos(){
      var q = (todoSearch.value || "").trim().toLowerCase();
      var filter = todoFilter.value;

      var items = state.todos.slice();

      if(q){
        items = items.filter(function(t){
          return String(t.text||"").toLowerCase().indexOf(q) !== -1 ||
                 String(t.tag||"").toLowerCase().indexOf(q) !== -1;
        });
      }
      if(filter === "active") items = items.filter(function(t){ return !t.done; });
      if(filter === "done") items = items.filter(function(t){ return !!t.done; });

      todoList.innerHTML = "";
      todoTotalCount.textContent = items.length + " visibili · " + state.todos.length + " totali";

      if(items.length === 0){
        var empty = document.createElement("div");
        empty.className = "hint";
        empty.textContent = "Niente da mostrare.";
        todoList.appendChild(empty);
        return;
      }

      items.forEach(function(t){
        var item = document.createElement("div");
        item.className = "item";

        var left = document.createElement("div");
        left.className = "itemMain";

        var cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "checkbox";
        cb.checked = !!t.done;
        cb.addEventListener("change", function(){ toggleTodo(t.id, cb.checked); });

        var text = document.createElement("div");
        text.className = "itemText";

        var title = document.createElement("div");
        title.className = "t";
        title.textContent = t.text || "";
        if(t.done) title.style.textDecoration = "line-through";

        var meta = document.createElement("div");
        meta.style.display = "flex";
        meta.style.gap = "8px";
        meta.style.flexWrap = "wrap";

        var p = document.createElement("span");
        p.className = "badge " + (t.priority || "med");
        p.textContent = (t.priority === "high") ? "priorità alta" : (t.priority === "low") ? "priorità bassa" : "priorità media";
        meta.appendChild(p);

        if(t.tag){
          var tag = document.createElement("span");
          tag.className = "badge";
          tag.textContent = "#" + t.tag;
          meta.appendChild(tag);
        }

        text.appendChild(title);
        text.appendChild(meta);

        left.appendChild(cb);
        left.appendChild(text);

        var actions = document.createElement("div");
        var del = document.createElement("button");
        del.className = "smallBtn danger";
        del.textContent = "Elimina";
        del.addEventListener("click", function(){ deleteTodo(t.id); });

        actions.appendChild(del);

        item.appendChild(left);
        item.appendChild(actions);
        todoList.appendChild(item);
      });
    }

    // Summary
    function renderSummary(){
      renderActiveTodosMini();
      renderAgendaWeek();
    }

    function getTodayDate(){
      var now = new Date();
      return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
    }

    function getAgendaDayLabel(date, offset){
      if(offset === 0) return "Oggi";
      if(offset === 1) return "Domani";
      return DOW_IT[(date.getDay()+6)%7];
    }

    function getAgendaDayDateLabel(date){
      return new Intl.DateTimeFormat("it-IT", {
        weekday: "short",
        day: "numeric",
        month: "short"
      }).format(date).replace(/\./g, "");
    }

    function renderAgendaWeek(){
      if(!agendaWeekList || !agendaWeekCount) return;

      var start = getTodayDate();
      var totalEvents = 0;
      var busyDays = 0;

      agendaWeekList.innerHTML = "";

      for(var offset=0; offset<7; offset++){
        var dayDate = new Date(start);
        dayDate.setDate(start.getDate() + offset);
        var iso = isoDate(dayDate);
        var events = sortedEventsFor(iso);
        totalEvents += events.length;
        if(events.length) busyDays++;

        var dayEl = document.createElement("div");
        dayEl.className = "agendaWeekDay" + (offset === 0 ? " isToday" : "");
        dayEl.setAttribute("role", "button");
        dayEl.setAttribute("tabindex", "0");
        dayEl.setAttribute("aria-label", "Apri " + getAgendaDayLabel(dayDate, offset) + ", " + getAgendaDayDateLabel(dayDate));

        var head = document.createElement("div");
        head.className = "agendaWeekHead";

        var meta = document.createElement("div");
        meta.className = "agendaWeekMeta";

        var title = document.createElement("div");
        title.className = "agendaWeekTitle";
        title.textContent = getAgendaDayLabel(dayDate, offset);

        var dateLabel = document.createElement("div");
        dateLabel.className = "agendaWeekDate";
        dateLabel.textContent = getAgendaDayDateLabel(dayDate);

        meta.appendChild(title);
        meta.appendChild(dateLabel);

        var badge = document.createElement("div");
        badge.className = "agendaWeekBadge" + (events.length ? " hasEvents" : "");
        badge.textContent = events.length ? (events.length === 1 ? "1 evento" : events.length + " eventi") : "Libero";

        head.appendChild(meta);
        head.appendChild(badge);
        dayEl.appendChild(head);

        if(events.length){
          var eventsWrap = document.createElement("div");
          eventsWrap.className = "agendaWeekEvents";

          events.forEach(function(ev){
            var line = document.createElement("div");
            line.className = "agendaWeekEvent cat-" + normalizeEventCategory(ev.cat);

            var time = document.createElement("span");
            time.className = "agendaWeekEventTime";
            time.textContent = ev.time || "—";

            var text = document.createElement("span");
            text.className = "agendaWeekEventText";
            text.textContent = ev.title || "Senza titolo";

            line.appendChild(time);
            line.appendChild(text);
            eventsWrap.appendChild(line);
          });

          dayEl.appendChild(eventsWrap);
        }else{
          var empty = document.createElement("div");
          empty.className = "agendaWeekEmpty";
          empty.textContent = "Nessun evento — tocca per aggiungere.";
          dayEl.appendChild(empty);
        }

        (function(dateISO, el){
          function handleOpen(){ openDay(dateISO); }
          el.addEventListener("click", handleOpen);
          el.addEventListener("keydown", function(ev){
            if(ev.key === "Enter" || ev.key === " "){
              ev.preventDefault();
              handleOpen();
            }
          });
        })(iso, dayEl);

        agendaWeekList.appendChild(dayEl);
      }

      agendaWeekCount.textContent = totalEvents ? (totalEvents + " eventi · " + busyDays + " giorni occupati") : "Nessun evento";
    }

    function renderActiveTodosMini(){
      var active = state.todos.filter(function(t){ return !t.done; });

      todoActiveList.innerHTML = "";
      if(active.length === 0){
        var empty = document.createElement("div");
        empty.className = "hint";
        empty.textContent = "Nessun todo attivo.";
        todoActiveList.appendChild(empty);
        return;
      }

      var show = active.slice(0,6);
      show.forEach(function(t){
        var item = document.createElement("div");
        item.className = "item";

        var left = document.createElement("div");
        left.className = "itemMain";

        var cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "checkbox";
        cb.checked = false;
        cb.title = "Segna come fatto";
        cb.addEventListener("change", function(){ toggleTodo(t.id, true); });

        // Rendi l'intera riga cliccabile (mobile-friendly)
        item.setAttribute("role","button");
        item.tabIndex = 0;
        item.title = "Segna come fatto";
        item.addEventListener("click", function(e){
          // se tocchi la checkbox, lascia che gestisca lei
          if(e && e.target === cb) return;
          toggleTodo(t.id, true);
        });
        item.addEventListener("keydown", function(e){
          if(e.key === "Enter" || e.key === " "){
            e.preventDefault();
            toggleTodo(t.id, true);
          }
        });

        var text = document.createElement("div");
        text.className = "itemText";

        var title = document.createElement("div");
        title.className = "t";
        title.textContent = t.text || "";

        var meta = document.createElement("div");
        meta.style.display = "flex";
        meta.style.gap = "8px";
        meta.style.flexWrap = "wrap";

        var p = document.createElement("span");
        p.className = "badge " + (t.priority || "med");
        p.textContent = (t.priority === "high") ? "alta" : (t.priority === "low") ? "bassa" : "media";
        meta.appendChild(p);

        if(t.tag){
          var tag = document.createElement("span");
          tag.className = "badge";
          tag.textContent = "#" + t.tag;
          meta.appendChild(tag);
        }

        text.appendChild(title);
        text.appendChild(meta);

        left.appendChild(text);

item.appendChild(left);
item.appendChild(cb);   // checkbox a destra, in fondo alla riga
todoActiveList.appendChild(item);

      });

      if(active.length > show.length){
        var more = document.createElement("div");
        more.className = "hint";
        more.textContent = "... e altri " + (active.length - show.length);
        todoActiveList.appendChild(more);
      }
    }

    // Export / Import / Reset
    function exportJSON(){
      try{
        var data = JSON.stringify(state, null, 2);
        var blob = new Blob([data], { type:"application/json" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        var stamp = new Date().toISOString().slice(0,19).replace(/:/g,"-");
        a.href = url;
        a.download = "agenda-backup-"+stamp+".json";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function(){ URL.revokeObjectURL(url); }, 250);
      }catch(e){}
    }

    function importJSON(e){
      var file = e.target.files && e.target.files[0];
      if(!file) return;

      var reader = new FileReader();
      reader.onload = function(){
        try{
          var obj = JSON.parse(String(reader.result || ""));
          if(!obj || typeof obj !== "object") throw new Error("invalid");

          if(!obj.events) obj.events = {};
          if(!Array.isArray(obj.todos)) obj.todos = [];
          if(typeof obj.notes !== "string") obj.notes = "";
        if(!Array.isArray(obj.contacts)) obj.contacts = [];

          state = obj;
          state.updatedAt = new Date().toISOString();

          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          quickNotes.value = state.notes || "";

          renderAll();
          updateStorageStatus(true);
          if(window.netlifyIdentity && window.netlifyIdentity.currentUser && window.netlifyIdentity.currentUser()){
            scheduleRemoteSave();
          }
        }catch(err){
          updateStorageStatus(false);
          alert("Import fallito: file non valido o corrotto.");
        }finally{
          importFile.value = "";
        }
      };
      reader.readAsText(file);
    }

    function resetAll(){
      exportJSON();
      state = defaultState();
      try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){}
      quickNotes.value = "";
      var now = new Date();
      currentYear = now.getFullYear();
      currentMonth = now.getMonth();
      renderAll();
      updateStorageStatus(true);
    }

    function renderAll(){
      renderCalendar();
      renderTodos();
      renderSummary();
      renderContacts();
      renderTodayPanel();
    }

    // Wire
    tabs.forEach(function(t){
      function activateTab(){ setView(t.getAttribute("data-view")); }
      t.addEventListener("click", activateTab);
      t.addEventListener("keydown", function(ev){
        if(ev.key === "Enter" || ev.key === " "){
          ev.preventDefault();
          activateTab();
        }
      });
    });

    if(todayPrevBtn){
      todayPrevBtn.addEventListener("click", function(){
        todayViewOffset -= 1;
        renderTodayPanel();
      });
    }

    if(todayNextBtn){
      todayNextBtn.addEventListener("click", function(){
        todayViewOffset += 1;
        renderTodayPanel();
      });
    }

    prevMonth.addEventListener("click", function(){ shiftCalendarMonth(-1); renderCalendar(); });
    nextMonth.addEventListener("click", function(){ shiftCalendarMonth(1); renderCalendar(); });

    jumpToday.addEventListener("click", function(){
      var now = new Date();
      currentYear = now.getFullYear();
      currentMonth = now.getMonth();
      renderCalendar();
    });

    overlay.addEventListener("click", function(ev){ if(ev.target === overlay) closeDay(); });
    btnCloseDay.addEventListener("click", closeDay);
    document.addEventListener("keydown", function(ev){
      if(ev.key !== "Escape") return;
      if(contactOverlay && contactOverlay.style.display === "flex") closeContactModal();
      else closeDay();
    });

    btnAddEvent.addEventListener("click", handleEventSubmit);
    if(btnCancelEventEdit) btnCancelEventEdit.addEventListener("click", cancelEventEdit);
    btnPrintDay.addEventListener("click", printDay);

    btnExport.addEventListener("click", exportJSON);
    importFile.addEventListener("change", importJSON);
    btnReset.addEventListener("click", resetAll);

    addTodo.addEventListener("click", addTodoItem);
    todoText.addEventListener("keydown", function(ev){ if(ev.key === "Enter") addTodoItem(); });

    todoSearch.addEventListener("input", renderTodos);
    todoFilter.addEventListener("change", renderTodos);

    if(contactSearch) contactSearch.addEventListener("input", renderContacts);
    if(contactCategoryFilter) contactCategoryFilter.addEventListener("change", renderContacts);
    if(openContactBtn) openContactBtn.addEventListener("click", function(){ openContactModal(); });
    if(saveContactBtn) saveContactBtn.addEventListener("click", saveContact);
    if(closeContactBtn) closeContactBtn.addEventListener("click", closeContactModal);
    if(contactOverlay) contactOverlay.addEventListener("click", function(ev){ if(ev.target === contactOverlay) closeContactModal(); });
    if(contactName) contactName.addEventListener("keydown", function(ev){ if(ev.key === "Enter") saveContact(); });

    quickNotes.addEventListener("input", function(){
      state.notes = quickNotes.value;
      touchAndSave();
    });

    // Init
    var now = new Date();
    currentYear = now.getFullYear();
    currentMonth = now.getMonth();
    quickNotes.value = state.notes || "";
    renderAll();
    syncTodoMiniPanelAria();
    updateStorageStatus();
    setView("calendar");

    
var loginBtn = document.getElementById("loginBtn");
var installBtn = document.getElementById("installBtn");
var deferredInstallPrompt = null;

function updateTodayLine(){
  var el = document.getElementById("todayLine");
  if(!el) return;

  var d = new Date();
  var s = new Intl.DateTimeFormat("it-IT", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(d);

  s = s.charAt(0).toUpperCase() + s.slice(1);
  el.textContent = s;

  var nextTodayISO = isoDate(getTodayDate());
  if(nextTodayISO !== liveTodayISO){
    liveTodayISO = nextTodayISO;
    renderCalendar();
    renderSummary();
    renderTodayPanel();
  }
}

function isStandaloneMode(){
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function isIosInstallable(){
  var ua = String(window.navigator.userAgent || "");
  var isIOS = /iphone|ipad|ipod/i.test(ua);
  var isSafari = /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
  return isIOS && isSafari && !isStandaloneMode();
}

function updateInstallButton(){
  if(!installBtn) return;

  if(isStandaloneMode()) {
    installBtn.classList.add("hidden");
    return;
  }

  if(deferredInstallPrompt){
    installBtn.textContent = "Installa";
    installBtn.classList.remove("hidden");
    return;
  }

  if(isIosInstallable()) {
    installBtn.textContent = "Installa";
    installBtn.classList.remove("hidden");
    return;
  }

  installBtn.classList.add("hidden");
}

async function handleInstallClick(){
  if(deferredInstallPrompt){
    deferredInstallPrompt.prompt();
    try{
      await deferredInstallPrompt.userChoice;
    }catch(e){}
    deferredInstallPrompt = null;
    updateInstallButton();
    return;
  }

  if(isIosInstallable()){
    window.alert("Per installare Agenda su iPhone o iPad: tocca Condividi in Safari e poi 'Aggiungi a Home'.");
  }
}

updateTodayLine();
setInterval(updateTodayLine, 60 * 1000);
updateInstallButton();

window.addEventListener("beforeinstallprompt", function(ev){
  ev.preventDefault();
  deferredInstallPrompt = ev;
  updateInstallButton();
});

window.addEventListener("appinstalled", function(){
  deferredInstallPrompt = null;
  updateInstallButton();
});

if(installBtn){
  installBtn.addEventListener("click", handleInstallClick);
}

if("serviceWorker" in navigator){
  window.addEventListener("load", function(){
    navigator.serviceWorker.register("./service-worker.js").catch(function(err){
      console.warn("Service worker non registrato:", err);
    });
  });
}

if (window.netlifyIdentity) {
  function refreshLoginBtn(){
    var user = window.netlifyIdentity.currentUser && window.netlifyIdentity.currentUser();
    loginBtn.textContent = user ? "Account" : "Login";
  }

  loginBtn.addEventListener("click", function(){
    window.netlifyIdentity.open();
  });

  window.netlifyIdentity.on("init", function(){ refreshLoginBtn(); });
  window.netlifyIdentity.on("login", function(){ refreshLoginBtn(); syncFromCloudOrSeed(); });
  window.netlifyIdentity.on("logout", refreshLoginBtn);
  window.netlifyIdentity.init();
} else if(loginBtn) {
  loginBtn.classList.add("hidden");
}


  })();
