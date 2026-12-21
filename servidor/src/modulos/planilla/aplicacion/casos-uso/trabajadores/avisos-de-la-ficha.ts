import { avisosDeContrato, type AvisoDeContrato } from '../../../dominio/avisos-de-contrato.js';
import { ParametroSinVigencia } from '../../../dominio/errores.js';
import type { CondicionDto, RelacionDto } from '../../dto/trabajador.dto.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';

/** Los días que de ley puede durar un contrato verbal de obra; `null` si no hay cifra (entonces no se avisa). */
export async function diasMaximosDelContratoVerbal(
  cifras: Pick<LectorDeCifras, 'parametro'>,
  hoy: string,
): Promise<number | null> {
  try {
    return Number((await cifras.parametro('contrato_verbal_dias_max', hoy)).valor);
  } catch (error) {
    if (error instanceof ParametroSinVigencia) return null;
    throw error;
  }
}

/** Los avisos del contrato de la relación vigente (`docs/modulos/diseno-planilla.md` §23.3). */
export async function avisosDeContratoDeLaFicha(
  datos: { relaciones: RelacionDto[]; condiciones: CondicionDto[]; hoy: string; diasParaPagarElFiniquito: number },
  cifras: Pick<LectorDeCifras, 'parametro'>,
): Promise<AvisoDeContrato[]> {
  const { relaciones, condiciones, hoy, diasParaPagarElFiniquito } = datos;
  const diasMaxContratoVerbal = await diasMaximosDelContratoVerbal(cifras, hoy);
  return avisosDeContrato({ relaciones, condiciones }, { hoy, diasMaxContratoVerbal, diasParaPagarElFiniquito });
}
