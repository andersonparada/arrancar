import type { AsuetoDeEmpresaDto } from '../../dto/asueto-de-empresa.dto.js';
import type { ConsultasAsuetosDeEmpresa } from '../../puertos/consultas-asuetos-de-empresa.js';

export const AVISO_DE_CONDICION_ADQUIRIDA =
  'Este asueto se concede desde hace más de un año: quitarlo puede afectar un derecho adquirido de las personas ' +
  'trabajadoras (Código de Trabajo, art. 20). Consúltelo antes de dejar de pagarlo.';

/** Los avisos de un cambio: solo al inactivar un asueto anual que la empresa lleva más de un año concediendo. */
export async function avisosAlInactivar(
  consultas: ConsultasAsuetosDeEmpresa,
  { anterior, despues }: { anterior: AsuetoDeEmpresaDto; despues: AsuetoDeEmpresaDto },
): Promise<string[]> {
  const seInactiva = anterior.activo && !despues.activo;
  if (!seInactiva || despues.repeticion !== 'anual') return [];
  return (await consultas.tieneMasDeUnAnio(despues.id)) ? [AVISO_DE_CONDICION_ADQUIRIDA] : [];
}
