import { CalendarioDelGoceDeLaPersona } from '../aplicacion/calendario-del-goce.js';
import {
  FechaDePagoDeVacaciones,
  type DependenciasDeLaFechaDePago,
} from '../aplicacion/fecha-de-pago-de-vacaciones.js';
import { LectorDeHistorialConAsuetos } from '../aplicacion/historial-con-asuetos.js';
import { ConsultasDeDiasDrizzle } from '../infraestructura/persistencia/consultas-de-dias.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { LectorDeHistorialDeFiniquitoDrizzle } from '../infraestructura/persistencia/lector-de-historial-de-finiquito.drizzle.js';
import { calendarioLaboralDePlanilla } from './cifras.js';

const lecturasDeDescansos = () => ({
  calendario: calendarioLaboralDePlanilla,
  fiestas: new LectorDeFiestasDrizzle(),
  consultas: new ConsultasDeDiasDrizzle(),
});

/** Los asuetos de una persona: los de ley, los de su localidad y los de la empresa. */
export function calendarioDelGoce() {
  return new CalendarioDelGoceDeLaPersona(lecturasDeDescansos());
}

/** La fecha de pago que se propone a las vacaciones, con el descanso y los asuetos del grupo. */
export function fechaDePagoDeVacaciones(dependencias: Pick<DependenciasDeLaFechaDePago, 'politicas' | 'reloj'>) {
  const { politicas, reloj } = dependencias;
  return new FechaDePagoDeVacaciones({ ...lecturasDeDescansos(), politicas, reloj });
}

/** El historial con que se liquida y se promedia, con los asuetos que caen en las incapacidades. */
export const lectorDeHistorialDeFiniquito = () =>
  new LectorDeHistorialConAsuetos(new LectorDeHistorialDeFiniquitoDrizzle(), calendarioDelGoce());
