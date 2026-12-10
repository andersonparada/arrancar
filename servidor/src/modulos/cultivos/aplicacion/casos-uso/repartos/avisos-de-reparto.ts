import { AVISO_BASE_FUERA_DE_NIIF } from '../../../dominio/reglas-de-reparto.js';
import type { FechaDeAsignacion } from '../../../dominio/fecha-de-asignacion.js';
import type { BaseDeReparto } from '../../../dominio/reparto-de-bolsa.js';
import type { AvisoDeReparto } from '../../dto/reparto.dto.js';

/** El aviso de la NIIF para las Pymes 13.9 cuando la empresa reparte solo entre lo sembrado. */
export function avisosDeBase(base: BaseDeReparto): AvisoDeReparto[] {
  return base === 'solo_sembrado' ? [{ codigo: 'base_fuera_de_niif', mensaje: AVISO_BASE_FUERA_DE_NIIF }] : [];
}

/** Los avisos de un reparto que se confirma: la base, el corrimiento de fecha y si lo corrigió el usuario. */
export function avisosDeRegistro(entrada: { base: BaseDeReparto; fecha: FechaDeAsignacion; manual: boolean }) {
  const { base, fecha, manual } = entrada;
  const avisos = avisosDeBase(base);
  if (manual)
    avisos.push({
      codigo: 'reparto_manual',
      mensaje: 'El reparto se corrigió a mano: la propuesta y lo confirmado quedan en la auditoría.',
    });
  if (fecha.movidaAPeriodoAbierto && fecha.fechaOriginal)
    avisos.push({
      codigo: 'fecha_movida_a_periodo_abierto',
      mensaje: `El período de la fecha ${fecha.fechaOriginal} ya está cerrado: el reparto quedó en el primer día abierto.`,
      fechaOriginal: fecha.fechaOriginal,
    });
  return avisos;
}
