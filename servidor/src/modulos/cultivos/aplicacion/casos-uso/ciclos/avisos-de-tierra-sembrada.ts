import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DobleSiembra } from '../../../dominio/tierra-sembrada.js';
import type { AvisoDeCiclo, CicloDto } from '../../dto/ciclo.dto.js';
import type { LectorDeTierraSembrada } from '../../lector-de-tierra-sembrada.js';

function aviso({ terreno, terrenoSembrado, divisiones }: DobleSiembra): AvisoDeCiclo {
  const donde = terrenoSembrado
    ? `en ${terreno} y en ${divisiones.join(', ')}`
    : `las siembras de ${divisiones.join(', ')} suman más de lo que mide ${terreno}`;
  return {
    codigo: 'tierra_sembrada_dos_veces',
    mensaje: `Esta tierra está sembrada dos veces: ${donde}. Revise las áreas.`,
  };
}

/** Lo que ya se pasaba no se toca: la ficha del ciclo abierto avisa dónde está sembrada dos veces su tierra. */
export async function avisosDeTierraSembrada(
  lector: Pick<LectorDeTierraSembrada, 'de'>,
  operador: Operador,
  ciclo: CicloDto,
): Promise<AvisoDeCiclo[]> {
  if (ciclo.estado !== 'planificado' && ciclo.estado !== 'en_curso') return [];
  const parcelaIds = ciclo.parcelas.map((parcela) => parcela.parcelaId);
  const fecha = ciclo.fechaDeSiembra ?? ciclo.fechaDeSiembraPlaneada;
  const tierra = await lector.de(operador, { parcelaIds, fecha });
  return tierra.sembradaDosVeces(ciclo.id, parcelaIds).map(aviso);
}
