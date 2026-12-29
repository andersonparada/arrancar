import { descansosConAsueto, descansosDelDia } from '../aplicacion/casos-uso/dias-de-cuadrilla/leer-descansos.js';
import type { DescansosDeLaPersona } from '../aplicacion/puertos/puertos-de-novedades.js';
import type { DescansosDeLasPersonas } from '../aplicacion/puertos/puertos-de-dias-comunes.js';
import { horasOrdinariasDelDia } from '../dominio/reglas-de-novedad.js';
import { ConsultasDeDiasDrizzle } from '../infraestructura/persistencia/consultas-de-dias.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { trabajoEnDescansoAnotado } from '../infraestructura/persistencia/trabajo-en-descanso.drizzle.js';
import { calendarioLaboralDePlanilla } from './cifras.js';

const dependenciasDeDescansos = () => ({
  calendario: calendarioLaboralDePlanilla,
  fiestas: new LectorDeFiestasDrizzle(),
  consultas: new ConsultasDeDiasDrizzle(),
});

/** Si una fecha es de descanso o asueto de una persona, con las mismas reglas de El día de la cuadrilla. */
export function descansosDeLaPersona(): DescansosDeLaPersona {
  const dependencias = dependenciasDeDescansos();
  return {
    async descansoDe(trabajadorId, fecha) {
      const condiciones = await dependencias.consultas.condiciones([trabajadorId], fecha);
      const descanso = (await descansosDelDia(dependencias, condiciones, fecha)).get(trabajadorId);
      return descanso ?? 'no';
    },
    yaAnotado: trabajoEnDescansoAnotado,
  };
}

/** Lo mismo para varias personas de una fecha, con lo que hace falta para resolver un día común (BONI-1). */
export function descansosDeLasPersonas(): DescansosDeLasPersonas {
  const dependencias = dependenciasDeDescansos();
  return {
    async delDia(trabajadorIds, fecha) {
      const condiciones = await dependencias.consultas.condiciones(trabajadorIds, fecha);
      const descansos = await descansosConAsueto(dependencias, condiciones, fecha);
      return new Map(
        [...condiciones].map(([id, { jornada, horasSemanales, fechaAncla, tipoDePago }]) => {
          const { descanso, esAsueto } = descansos.get(id)!;
          const horas = horasOrdinariasDelDia(jornada, horasSemanales);
          const forma = { aDestajo: tipoDePago === 'destajo', conSueldo: tipoDePago === 'sueldo' };
          return [id, { descanso, esAsueto, jornada: horas, fechaAncla, ...forma }];
        }),
      );
    },
  };
}
