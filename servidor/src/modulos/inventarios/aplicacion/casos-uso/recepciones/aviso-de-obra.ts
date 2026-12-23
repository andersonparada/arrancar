import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDeObraEnUso, type CambioSobreObras } from '../../../dominio/aviso-de-obra-en-uso.js';
import type { ActivosFijosDeInventarios } from '../../puertos/activos-fijos-de-inventarios.js';

interface RegistroSobreObras {
  registro: CambioSobreObras['registro'];
  desglose: { obrasEnUso?: readonly string[]; ajusteDeLoSalido?: string | null };
}

/** El aviso de la obra en uso según los módulos activos; no cambia lo que dice el evento, que Contabilidad necesita. */
export async function avisosDeObra(
  { activosFijos }: { activosFijos: ActivosFijosDeInventarios },
  operador: Operador,
  { registro, desglose }: RegistroSobreObras,
): Promise<string[]> {
  return avisosDeObraEnUso({
    registro,
    obrasEnUso: desglose.obrasEnUso,
    // Sin política contable no hay Contabilidad que espere la partida.
    conContabilidad: desglose.ajusteDeLoSalido !== null,
    conActivosFijos: await activosFijos.estaActivo(operador),
  });
}
