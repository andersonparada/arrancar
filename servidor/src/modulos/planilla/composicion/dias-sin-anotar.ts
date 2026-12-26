import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { RevisionDeLaPlanilla } from '../aplicacion/dias-sin-anotar/revision-de-la-planilla.js';
import { LaboresEnCultivosPorMediador } from '../infraestructura/labores-en-cultivos-por-mediador.js';
import { DiasAlAprobarDrizzle } from '../infraestructura/persistencia/dias-al-aprobar.drizzle.js';
import { JornadasAlAprobarDrizzle } from '../infraestructura/persistencia/jornadas-al-aprobar.drizzle.js';
import { CalcularDiasSinAnotar } from '../aplicacion/dias-sin-anotar/calcular-dias-sin-anotar.js';
import { DiasSinAnotarDrizzle } from '../infraestructura/persistencia/dias-sin-anotar.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { calendarioLaboralDePlanilla } from './cifras.js';

/** Lo que las cuadrillas y sus días deben o avisan antes de aprobar. */
export function deLosDias() {
  const { reloj } = dependenciasCompartidas();
  const cultivos = new LaboresEnCultivosPorMediador();
  return {
    jornadas: new JornadasAlAprobarDrizzle(),
    diasDeCuadrilla: new DiasAlAprobarDrizzle(),
    revision: new RevisionDeLaPlanilla({ ...diasSinAnotar(), cultivos, reloj }),
  };
}

/** Las piezas con que se buscan los días sin anotar, para la planilla y para El día de la cuadrilla. */
export function diasSinAnotar() {
  const lecturas = new DiasSinAnotarDrizzle();
  const calcular = new CalcularDiasSinAnotar({
    lecturas,
    calendario: calendarioLaboralDePlanilla,
    fiestas: new LectorDeFiestasDrizzle(),
  });
  return { lecturas, calcular };
}
