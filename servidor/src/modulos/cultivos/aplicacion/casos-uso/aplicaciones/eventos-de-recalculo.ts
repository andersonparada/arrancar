import type { RenglonDeInsumoRecalculado } from '../../../../core/contratos/cultivos.contratos.js';
import { InsumosRecalculados } from '../../../dominio/eventos.js';

/** El evento de varios recálculos a la vez, con la fecha del más antiguo. */
export function eventoDeRecalculos(empresaId: string, renglones: RenglonDeInsumoRecalculado[]): InsumosRecalculados {
  const fecha = renglones.map((renglon) => renglon.fecha).sort()[0]!;
  return new InsumosRecalculados({ empresaId, fecha, renglones });
}
