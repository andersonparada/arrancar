import { descansosDelDia } from '../aplicacion/casos-uso/dias-de-cuadrilla/leer-descansos.js';
import type { DescansosDeLaPersona } from '../aplicacion/puertos/puertos-de-novedades.js';
import { ConsultasDeDiasDrizzle } from '../infraestructura/persistencia/consultas-de-dias.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { trabajoEnDescansoAnotado } from '../infraestructura/persistencia/trabajo-en-descanso.drizzle.js';
import { calendarioLaboralDePlanilla } from './cifras.js';

/** Si una fecha es de descanso o asueto de una persona, con las mismas reglas de El día de la cuadrilla. */
export function descansosDeLaPersona(): DescansosDeLaPersona {
  const dependencias = {
    calendario: calendarioLaboralDePlanilla,
    fiestas: new LectorDeFiestasDrizzle(),
    consultas: new ConsultasDeDiasDrizzle(),
  };
  return {
    async esDescansoOAsueto(trabajadorId, fecha) {
      const condiciones = await dependencias.consultas.condiciones([trabajadorId], fecha);
      const descanso = (await descansosDelDia(dependencias, condiciones, fecha)).get(trabajadorId);
      return descanso !== undefined && descanso !== 'no';
    },
    yaAnotado: trabajoEnDescansoAnotado,
  };
}
