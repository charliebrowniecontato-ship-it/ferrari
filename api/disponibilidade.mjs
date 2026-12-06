import { readInventory } from '../lib/inventory.mjs';
import { inventorySnapshot } from '../lib/inventory-snapshot.mjs';

// Snapshot conferido com as tabelas EMCCAMP fornecidas pela Equipe Ferrari.
// Atualizado em 03/12/2026; somente grupos com unidades declaradas como "Livre".
const inventory = readInventory(inventorySnapshot);

export async function GET() {
  return Response.json({
    inventory,
    source: inventorySnapshot.source,
    sourceDate: inventorySnapshot.sourceDate
  }, {
    headers: {
      'Cache-Control': 'no-cache',
      'Vercel-CDN-Cache-Control': 'public, max-age=60'
    }
  });
}
