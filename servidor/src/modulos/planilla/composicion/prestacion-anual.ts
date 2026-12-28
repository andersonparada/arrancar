import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { VerResumenDeBono14 } from '../aplicacion/casos-uso/prestacion-anual/ver-resumen.js';
import { rutasDeLaPrestacionAnual } from '../http/prestacion-anual.rutas.js';
import { ConsultasDePrestacionAnualDrizzle } from '../infraestructura/persistencia/consultas-de-prestacion-anual.drizzle.js';
import { VigenciasDeProvisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-vigencias-de-provisiones.drizzle.js';
import { PoliticasContablesEnConfiguracion } from '../infraestructura/politicas-contables-en-configuracion.js';
import { CalculoDeLasPersonas } from '../aplicacion/prestacion-anual/calculo-de-las-personas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { LectorDeConceptosDeCalculoDrizzle } from '../infraestructura/persistencia/lector-de-conceptos-de-calculo.drizzle.js';
import { LectorDeDatosFaltantesDrizzle } from '../infraestructura/persistencia/lector-de-datos-faltantes.drizzle.js';
import { LectorDeRelacionesDePrestacionDrizzle } from '../infraestructura/persistencia/lector-de-relaciones-de-prestacion.drizzle.js';
import { RepositorioDeProvisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-provisiones.drizzle.js';
import { PoliticasDeFiniquitoEnConfiguracion } from '../infraestructura/politicas-de-finiquito-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';
import { lectorDeHistorialDeFiniquito } from './historial-de-finiquito.js';

/** Lo que corresponde de la prestación a cada persona de un grupo. */
export function calculoDeLasPersonas(conceptos = new LectorDeConceptosDeCalculoDrizzle()) {
  return new CalculoDeLasPersonas({
    relaciones: new LectorDeRelacionesDePrestacionDrizzle(),
    historial: lectorDeHistorialDeFiniquito(),
    saldos: new RepositorioDeProvisionesDrizzle(),
    conceptos,
    politicas: new PoliticasDeFiniquitoEnConfiguracion(),
    cifras: lectorDeCifras,
    faltantes: new LectorDeDatosFaltantesDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
  });
}

export function rutasDelResumenDePrestacion() {
  const { unidadDeTrabajo, reloj } = dependenciasCompartidas();
  return rutasDeLaPrestacionAnual(
    new VerResumenDeBono14({
      unidadDeTrabajo,
      reloj,
      consultas: new ConsultasDePrestacionAnualDrizzle(),
      calculo: calculoDeLasPersonas(),
      nombres: lectorDeHistorialDeFiniquito(),
      politicas: new PoliticasDeFiniquitoEnConfiguracion(),
      politicasContables: new PoliticasContablesEnConfiguracion(new VigenciasDeProvisionesDrizzle()),
    }),
  );
}
