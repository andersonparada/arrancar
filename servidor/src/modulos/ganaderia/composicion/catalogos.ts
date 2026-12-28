import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ObtenerCatalogosDeGanaderia } from '../aplicacion/casos-uso/catalogos/obtener-catalogos.js';
import { rutasDeCatalogos } from '../http/catalogos.rutas.js';
import { sembradorDeRazas } from './razas.js';
import { ConsultasDeCatalogosDeGanaderiaDrizzle } from '../infraestructura/persistencia/consultas-de-catalogos.drizzle.js';

/** Raíz de composición de las listas para elegir de las ventanas de Ganadería. */
export const rutasDeCatalogosDeGanaderia = () =>
  rutasDeCatalogos(
    new ObtenerCatalogosDeGanaderia({
      unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
      consultas: new ConsultasDeCatalogosDeGanaderiaDrizzle(),
      reloj: dependenciasCompartidas().reloj,
      sembrarRazas: sembradorDeRazas(),
    }),
  );
