let datiLocali = [];

document.addEventListener("DOMContentLoaded", async () => {
  await caricaMappaEDati();

  document.getElementById("select-da").addEventListener("change", aggiornaEvidenziazione);
  document.getElementById("select-a").addEventListener("change", aggiornaEvidenziazione);
  document.getElementById("btn-reset").addEventListener("click", () => {
    document.getElementById("select-da").value = "";
    document.getElementById("select-a").value = "";
    aggiornaEvidenziazione();
  });
});

async function caricaMappaEDati() {
  try {
    const [resMappa, resLocali] = await Promise.all([
      fetch("mappa.svg"),
      fetch("locali.json")
    ]);

    const svgText = await resMappa.text();
    document.getElementById("mappa-container").innerHTML = svgText;

    datiLocali = await resLocali.json();
    popolaSelect(datiLocali);
  } catch (errore) {
    console.error("Errore nel caricamento iniziale:", errore);
  }
}

function popolaSelect(locali) {
  const selectDa = document.getElementById("select-da");
  const selectA = document.getElementById("select-a");

  locali.forEach(locale => {
    const optDa = new Option(locale.nome, locale.id);
    const optA = new Option(locale.nome, locale.id);
    selectDa.add(optDa);
    selectA.add(optA);
  });
}

// Aggiornamento della funzione di evidenziazione
async function aggiornaEvidenziazione() {
  rimuoviSelezioniPrecedenti();

  const idPartenza = document.getElementById("select-da").value;
  const idDestinazione = document.getElementById("select-a").value;

  if (idPartenza) document.getElementById(idPartenza)?.classList.add("attivo-partenza");
  if (idDestinazione) document.getElementById(idDestinazione)?.classList.add("attivo-destinazione");

  aggiornaPannelloInfo(idPartenza, idDestinazione);

  // Calcolo e tracciamento del percorso con Dijkstra
  if (idPartenza && idDestinazione && idPartenza !== idDestinazione) {
    try {
      const risposta = await fetch("grafo.json");
      const grafo = await risposta.json();

      const percorsoNodi = calcolaDijkstra(grafo, idPartenza, idDestinazione);

      if (percorsoNodi.length > 0) {
        disegnaPercorsoAnimato(percorsoNodi);
      }
    } catch (errore) {
      console.error("Errore nel calcolo del percorso:", errore);
    }
  }
}

function aggiornaPannelloInfo(idDa, idA) {
  const pannello = document.getElementById("info-edificio");
  const locDa = datiLocali.find(l => l.id === idDa);
  const locA = datiLocali.find(l => l.id === idA);

  if (locDa && locA) {
    pannello.innerHTML = `<strong>Percorso attivo:</strong> da <em>${locDa.nome}</em> a <em>${locA.nome}</em>.`;
  } else if (locDa) {
    pannello.innerHTML = `<strong>Partenza: ${locDa.nome}</strong> — ${locDa.descrizione}`;
  } else {
    pannello.textContent = "Clicca su un edificio per visualizzarne i dettagli e calcolare il percorso.";
  }
}

// Funzione che legge le coordinate direttamente dagli elementi dell'SVG
function ottieniCoordinateNodo(idNodo) {
  const elemento = document.getElementById(idNodo);
  if (!elemento) return null;

  if (elemento.tagName.toLowerCase() === "circle") {
    return `${elemento.getAttribute("cx")},${elemento.getAttribute("cy")}`;
  }

  const rect = elemento.querySelector("rect") || elemento;
  const x = parseFloat(rect.getAttribute("x")) + parseFloat(rect.getAttribute("width")) / 2;
  const y = parseFloat(rect.getAttribute("y")) + parseFloat(rect.getAttribute("height")) / 2;

  return `${x},${y}`;
}

// Disegno della poligonale inserita tra le strade e gli edifici
function disegnaPercorsoAnimato(nodi) {
  const svgRoot = document.querySelector("#mappa-container svg");
  if (!svgRoot) return;

  const puntiStringa = nodi
    .map(id => ottieniCoordinateNodo(id))
    .filter(Boolean)
    .join(" ");

  if (puntiStringa) {
    const gDinamico = document.createElementNS("http://www.w3.org/2000/svg", "g");
    gDinamico.id = "layer-percorso-dinamico";

    const polyline = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    polyline.setAttribute("points", puntiStringa);
    polyline.setAttribute("class", "percorso-animato");

    gDinamico.appendChild(polyline);

    // Inseriamo il percorso dinamico esattamente prima del layer edifici
    // così la poligonale passa SOTTO gli edifici senza coprirli
    const layerEdifici = svgRoot.querySelector("#layer-edifici");
    if (layerEdifici) {
      svgRoot.insertBefore(gDinamico, layerEdifici);
    } else {
      svgRoot.appendChild(gDinamico);
    }
  }
}

function rimuoviSelezioniPrecedenti() {
  document.querySelectorAll(".attivo-destinazione, .attivo-partenza").forEach(el => {
    el.classList.remove("attivo-destinazione", "attivo-partenza");
  });
  document.querySelector("#layer-percorso-dinamico")?.remove();
}

function selezionaDaMappa(idEdificio) {
  const selectDa = document.getElementById("select-da");
  const selectA = document.getElementById("select-a");

  if (!selectDa.value || (selectDa.value && selectA.value)) {
    selectDa.value = idEdificio;
    selectA.value = "";
  } else if (selectDa.value !== idEdificio) {
    selectA.value = idEdificio;
  }

  aggiornaEvidenziazione();
}

function aggiornaPannelloInfo(idDa, idA) {
  const pannello = document.getElementById("info-edificio");
  if (!pannello) return; 

  const locDa = datiLocali.find(l => l.id === idDa);
  const locA = datiLocali.find(l => l.id === idA);

  if (locDa && locA) {
    pannello.innerHTML = `<strong>Percorso attivo:</strong> da <em>${locDa.nome}</em> a <em>${locA.nome}</em>.`;
  } else if (locDa) {
    pannello.innerHTML = `<strong>Partenza: ${locDa.nome}</strong> — ${locDa.descrizione}`;
  } else {
    pannello.textContent = "Clicca su un edificio per visualizzarne i dettagli e calcolare il percorso.";
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('./sw.js', { scope: './' });
    } catch (errore) {
      console.error('Registrazione Service Worker fallita:', errore);
    }
  });
}