import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { SembrarCatalogosDeCultivos } from '../aplicacion/casos-uso/semillas/sembrar-catalogos-de-cultivos.js';
import { TomarAvisoDeGanado } from '../aplicacion/casos-uso/semillas/tomar-aviso-de-ganado.js';
import { SemillasDeCultivosDrizzle } from '../infraestructura/persistencia/semillas-de-cultivos.drizzle.js';

/** La siembra de catálogos sugeridos que corre antes de listar rubros, tipos de labor, destinos y cultivos. */
export const siembraDeCatalogos = () =>
  new SembrarCatalogosDeCultivos(
    new SemillasDeCultivosDrizzle(),
    new ModulosActivosDeLaCuentaEnRegistro(),
    dependenciasCompartidas().auditoria,
  );

/** El aviso, una sola vez, de lo que se activó al encender Ganadería. */
export const avisoDeGanado = () =>
  new TomarAvisoDeGanado({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    siembra: siembraDeCatalogos(),
    semillas: new SemillasDeCultivosDrizzle(),
  });
