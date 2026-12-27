import { createServer } from 'node:http';

const PORT = Number(process.env.PORT ?? 3000);
let evenements = [
  { id: 'e1', titre: 'Atelier React', places: 0 },
  { id: 'e2', titre: 'Design UI', places: 9 },
  { id: 'e3', titre: 'Sécurité mobile', places: 5 },
];
let prochain = 4;

const placesValides = n => Number.isInteger(n) && n >= 0 && n <= 1000;

function envoyer(res, statut, data) {
  if (data === undefined) return res.writeHead(statut).end();
  res.writeHead(statut, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function lireCorps(req) {
  let texte = '';
  for await (const morceau of req) {
    texte += morceau;
    if (texte.length > 10000) throw new Error('Corps trop grand');
  }
  const data = JSON.parse(texte);
  if (typeof data !== 'object' || data === null) throw new Error('JSON invalide');
  return data;
}
createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  const url = new URL(req.url, 'http://localhost');
  const [ressource, id, reste] = url.pathname.split('/').filter(Boolean);
  console.log(req.method, req.url);
  if (ressource !== 'evenements' || reste) return envoyer(res, 404, { erreur: 'Route introuvable' });

  try {
    if (!id) {
      if (req.method === 'GET') {
        const dispo = url.searchParams.get('disponible') === 'true';
        return envoyer(res, 200, dispo ? evenements.filter(e => e.places > 0) : evenements);
      }
      if (req.method === 'POST') {
        const { titre, places } = await lireCorps(req);
        if (typeof titre !== 'string' || !titre.trim() || titre.trim().length > 80 || !placesValides(places)) {
          return envoyer(res, 400, { erreur: 'Données invalides' });
        }
        const nouveau = { id: `e${prochain++}`, titre: titre.trim(), places };
        evenements.push(nouveau);
        return envoyer(res, 201, nouveau);
      }
      return envoyer(res, 405, { erreur: 'Méthode non autorisée' });
    }

    const evenement = evenements.find(e => e.id === id);
    if (!evenement) return envoyer(res, 404, { erreur: 'Événement introuvable' });
    if (req.method === 'GET') return envoyer(res, 200, evenement);
    if (req.method === 'PATCH') {
      const { places } = await lireCorps(req);
      if (!placesValides(places)) return envoyer(res, 400, { erreur: 'Places invalides' });
      evenement.places = places;
      return envoyer(res, 200, evenement);
    }
    if (req.method === 'DELETE') {
      evenements = evenements.filter(e => e.id !== id);
      return envoyer(res, 204);
    }
    return envoyer(res, 405, { erreur: 'Méthode non autorisée' });
  } catch {
    return envoyer(res, 400, { erreur: 'Requête invalide' });
  }
}).listen(PORT, '0.0.0.0', () => console.log(`CampusAPI : port ${PORT}`));
