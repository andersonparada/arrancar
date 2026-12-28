import { CalendarioDelGoceDeLaPersona } from '../aplicacion/calendario-del-goce.js';
import { LectorDeHistorialConAsuetos } from '../aplicacion/historial-con-asuetos.js';
import { ConsultasDeDiasDrizzle } from '../infraestructura/persistencia/consultas-de-dias.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { LectorDeHistorialDeFiniquitoDrizzle } from '../infraestructura/persistencia/lector-de-historial-de-finiquito.drizzle.js';
import { calendarioLaboralDePlanilla } from './cifras.js';

/** Los asuetos de una persona: los de ley, los de su localidad y los de la empresa. */
export function calendarioDelGoce() {
  return new CalendarioDelGoceDeLaPersona({
    calendario: calendarioLaboralDePlanilla,
    fiestas: new LectorDeFiestasDrizzle(),
    consultas: new ConsultasDeDiasDrizzle(),
  });
}

/** El historial con que se liquida y se promedia, con los asuetos que caen en las incapacidades. */
export const lectorDeHistorialDeFiniquito = () =>
  new LectorDeHistorialConAsuetos(new LectorDeHistorialDeFiniquitoDrizzle(), calendarioDelGoce());
