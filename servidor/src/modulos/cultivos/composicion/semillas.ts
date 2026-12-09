import { SembrarCatalogosDeCultivos } from '../aplicacion/casos-uso/semillas/sembrar-catalogos-de-cultivos.js';
import { SemillasDeCultivosDrizzle } from '../infraestructura/persistencia/semillas-de-cultivos.drizzle.js';

/** La siembra de catálogos sugeridos que corre antes de listar rubros, tipos de labor, destinos y cultivos. */
export const siembraDeCatalogos = () => new SembrarCatalogosDeCultivos(new SemillasDeCultivosDrizzle());
