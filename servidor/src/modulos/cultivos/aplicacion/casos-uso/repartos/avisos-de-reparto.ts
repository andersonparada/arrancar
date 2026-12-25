import { AVISO_BASE_FUERA_DE_NIIF } from '../../../dominio/reglas-de-reparto.js';
import type { FechaDeAsignacion } from '../../../dominio/fecha-de-asignacion.js';
import type { BaseDeReparto } from '../../../dominio/reparto-de-bolsa.js';
import type { AvisoDeReparto } from '../../dto/reparto.dto.js';
import type { LaborRepetidaEnLaBolsa } from '../../puertos/repartos.js';
import { fechaLegible } from '../cierres/resumen-de-renta-del-contrato.js';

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

/** Cuántas labores se nombran; el resto solo se cuenta. */
const LABORES_NOMBRADAS = 5;

/** El mismo día anotado en Cultivos y pagado por la planilla como trabajo común: repartirlo lo carga dos veces. */
export function avisosDeJornalesRepetidos(repetidas: LaborRepetidaEnLaBolsa[]): AvisoDeReparto[] {
  if (repetidas.length === 0) return [];
  const nombradas = repetidas
    .slice(0, LABORES_NOMBRADAS)
    .map(({ numero, fecha }) => `${numero} (${fechaLegible(fecha)})`)
    .join(', ');
  const demas = repetidas.length - LABORES_NOMBRADAS;
  const mensaje =
    'La bolsa trae trabajo común de días que también tienen jornales anotados en Cultivos: ' +
    `labores ${nombradas}${demas > 0 ? ` y ${demas} más` : ''}. Si es el mismo trabajo, las siembras lo ` +
    'recibirían dos veces: anule esas labores antes de repartir.';
  return [{ codigo: 'bolsa_con_jornales_ya_anotados', mensaje }];
}
