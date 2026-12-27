import { ConsultasDeDevolucionesDrizzle } from '../infraestructura/persistencia/consultas-de-devoluciones.drizzle.js';
import { RepositorioDeAutorizacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-autorizaciones.drizzle.js';
import { LectorDeRetencionesDrizzle } from '../infraestructura/persistencia/retenciones.drizzle.js';
import { RetencionesEnConfiguracion } from '../infraestructura/retenciones-en-configuracion.js';

/** Lo que hace falta para medir otra vez, al aprobar, lo que se devuelve de más con la planilla. */
export function remedidaDeDevoluciones() {
  return {
    loRetenido: new LectorDeRetencionesDrizzle(),
    politicasDeRetenciones: new RetencionesEnConfiguracion(),
    devoluciones: new ConsultasDeDevolucionesDrizzle(),
    autorizaciones: new RepositorioDeAutorizacionesDrizzle(),
  };
}
