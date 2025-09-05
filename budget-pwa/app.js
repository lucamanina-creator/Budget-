
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const key = "budget.transactions.v1";

  const txForm = $("#txForm");
  const tbody = $("#txTable tbody");
  const balanceEl = $("#balance");
  const monthInEl = $("#monthIn");
  const monthOutEl = $("#monthOut");
  const searchEl = $("#search");
  const monthFilter = $("#monthFilter");
  const clearBtn = $("#clearBtn");
  const exportJsonBtn = $("#exportJson");
  const exportCsvBtn = $("#exportCsv");
  const importJsonInput = $("#importJson");

  // Default date = today
  $("#txDate").value = new Date().toISOString().slice(0,10);

  function read() {
    try { return JSON.parse(localStorage.getItem(key) || "[]"); }
    catch { return []; }
  }
  function write(data) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  function euro(n) {
    return (n||0).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' });
  }

  function render() {
    const q = (searchEl.value || "").toLowerCase().trim();
    const month = monthFilter.value || "all";
    const data = read();

    // months list
    const months = Array.from(new Set(data.map(t => t.date.slice(0,7)))).sort().reverse();
    monthFilter.innerHTML = `<option value="all">Tutti i mesi</option>` + months.map(m => `<option value="${m}">${m}</option>`).join("");
    if (month !== "all") monthFilter.value = month;

    const filtered = data.filter(t => {
      const okQ = !q || `${t.desc} ${t.cat}`.toLowerCase().includes(q);
      const okM = month === "all" || t.date.slice(0,7) === month;
      return okQ && okM;
    });

    // totals
    const total = data.reduce((s,t)=> s + Number(t.amount), 0);
    balanceEl.textContent = euro(total);
    const m = (month === "all" ? (new Date()).toISOString().slice(0,7) : month);
    const monthTx = data.filter(t => t.date.slice(0,7) === m);
    const inSum = monthTx.filter(t => t.amount > 0).reduce((s,t)=> s + Number(t.amount), 0);
    const outSum = monthTx.filter(t => t.amount < 0).reduce((s,t)=> s + Number(t.amount), 0);

    monthInEl.textContent = euro(inSum);
    monthOutEl.textContent = euro(outSum);

    // rows
    tbody.innerHTML = filtered.sort((a,b)=> b.date.localeCompare(a.date)).map((t,i)=> {
      const idx = data.indexOf(t);
      return `<tr>
        <td>${t.date}</td>
        <td>${escapeHtml(t.desc)}</td>
        <td>${escapeHtml(t.cat||"")}</td>
        <td class="num ${t.amount<0?'neg':'pos'}">${euro(t.amount)}</td>
        <td class="num"><button class="row-btn" data-del="${idx}">Elimina</button></td>
      </tr>`;
    }).join("");

    // bind deletes
    $$("button[data-del]").forEach(btn => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-del"));
        const data = read();
        data.splice(idx, 1);
        write(data);
        render();
      });
    });
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (m)=> ({
      "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"
    })[m]);
  }

  txForm.addEventListener("submit", (e)=> {
    e.preventDefault();
    const date = $("#txDate").value;
    const desc = $("#txDesc").value.trim();
    const cat = $("#txCat").value.trim();
    const amount = Number($("#txAmount").value);
    if (!date || !desc || !Number.isFinite(amount)) return;

    const data = read();
    data.push({ date, desc, cat, amount });
    write(data);

    txForm.reset();
    $("#txDate").value = new Date().toISOString().slice(0,10);
    render();
  });

  clearBtn.addEventListener("click", ()=> {
    if (confirm("Sicuro di voler cancellare tutti i dati?")) {
      localStorage.removeItem(key);
      render();
    }
  });

  searchEl.addEventListener("input", render);
  monthFilter.addEventListener("change", render);

  exportJsonBtn.addEventListener("click", ()=> {
    const blob = new Blob([JSON.stringify(read(), null, 2)], {type: "application/json"});
    downloadBlob(blob, "budget-dati.json");
  });
  exportCsvBtn.addEventListener("click", ()=> {
    const header = "data;descrizione;categoria;importo\n";
    const rows = read().map(t => `${t.date};"${t.desc.replace(/"/g,'""')}";"${(t.cat||'').replace(/"/g,'""')}";${t.amount}`).join("\n");
    const blob = new Blob([header + rows], {type: "text/csv"});
    downloadBlob(blob, "budget-dati.csv");
  });
  importJsonInput.addEventListener("change", async (e)=> {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const arr = JSON.parse(text);
      if (!Array.isArray(arr)) throw new Error("Formato non valido");
      write(arr);
      render();
      alert("Import eseguito ✅");
    } catch (err) {
      alert("Errore import: " + err.message);
    } finally {
      e.target.value = "";
    }
  });

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=> URL.revokeObjectURL(url), 2500);
  }

  // PWA install prompt (mostly for Android/desktop; iOS uses Aggiungi a Home)
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e)=> {
    e.preventDefault();
    deferredPrompt = e;
    const btn = document.getElementById("installBtn");
    btn.hidden = false;
    btn.onclick = async () => {
      btn.hidden = true;
      await deferredPrompt.prompt();
      deferredPrompt = null;
    };
  });

  // Service worker registration
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("service-worker.js").catch(console.error);
    });
  }

  render();
})();
