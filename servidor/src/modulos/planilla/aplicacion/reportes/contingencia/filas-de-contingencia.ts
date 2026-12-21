import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { naturalezaDeLosAvisos, type AjustesDeNaturaleza } from '../../../dominio/contingencia-laboral.js';
import type { FilaDeReporte } from '../../dto/reporte.dto.js';
import type { Hallazgo } from './hechos-de-contingencia.js';

/** Una fila del reporte con la naturaleza sugerida (o la que fijó la empresa) de sus avisos. */
export function filaDeHallazgo(hallazgo: Hallazgo, naturalezas: AjustesDeNaturaleza): FilaDeReporte {
  return {
    aviso: hallazgo.avisos.join(', '),
    naturaleza: naturalezaDeLosAvisos(hallazgo.avisos, naturalezas),
    trabajador: hallazgo.trabajador,
    desde: hallazgo.desde,
    detalle: hallazgo.detalle,
    monto: null,
  };
}

/** A la fila de SQL (que ya trae su aviso) le agrega la naturaleza y, si corresponde, la cuota en centavos. */
export function filaConNaturaleza(
  fila: FilaDeReporte,
  extras: { naturalezas: AjustesDeNaturaleza; centavos?: number | undefined },
): FilaDeReporte {
  const monto = extras.centavos === undefined ? (fila['monto'] ?? null) : deCentavos(extras.centavos);
  return { ...fila, monto, naturaleza: naturalezaDeLosAvisos([String(fila['aviso'])], extras.naturalezas) };
}
