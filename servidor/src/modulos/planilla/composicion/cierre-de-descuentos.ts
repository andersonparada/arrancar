import { RepositorioDeDescuentosDrizzle } from '../infraestructura/persistencia/repositorio-de-descuentos.drizzle.js';
import { ConsultasDeDescuentosDrizzle } from '../infraestructura/persistencia/consultas-de-descuentos.drizzle.js';
import { CierreDeEmbargosDrizzle } from '../infraestructura/persistencia/cierre-de-embargos.drizzle.js';
import { EmbargosDelFiniquitoDrizzle } from '../infraestructura/persistencia/embargos-del-finiquito.drizzle.js';
import { PoliticasDeDescuentosDelFiniquitoEnConfiguracion } from '../infraestructura/politicas-de-descuentos-del-finiquito-en-configuracion.js';
import { RetencionesDeLaPlanillaDrizzle } from '../infraestructura/persistencia/retenciones-de-la-planilla.drizzle.js';
import { remedidaDeDevoluciones } from './remedida-de-devoluciones.js';

/** Terminar y reabrir los descuentos que la planilla cubre, con el rastro de cada uno. */
export function cierreDeDescuentos() {
  return {
    descuentos: new RepositorioDeDescuentosDrizzle(),
    consultasDeDescuentos: new ConsultasDeDescuentosDrizzle(),
    embargosAlTerminar: new CierreDeEmbargosDrizzle(),
    embargosDelFiniquito: new EmbargosDelFiniquitoDrizzle(),
    politicasDeEmbargos: new PoliticasDeDescuentosDelFiniquitoEnConfiguracion(),
    retenciones: new RetencionesDeLaPlanillaDrizzle(),
    ...remedidaDeDevoluciones(),
  };
}
