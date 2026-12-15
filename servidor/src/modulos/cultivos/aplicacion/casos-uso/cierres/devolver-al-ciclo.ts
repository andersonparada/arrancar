import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { CierreDeCicloDto } from '../../dto/cierre.dto.js';
import type { CierreVigente } from '../../puertos/cierres.js';
import type { FilaNuevaDelAuxiliar } from '../../puertos/labores.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';

type Entrada = { ciclo: Ciclo; vigente: CierreVigente; cierre: CierreDeCicloDto; fecha: string };
type Base = Pick<FilaNuevaDelAuxiliar, 'empresaId' | 'cicloId' | 'localidadId' | 'fecha' | 'parcelaId' | 'esReversa'>;

/** La fila contraria de la liquidación y del deterioro del ciclo. */
async function devolverLoQueSalio(dependencias: DependenciasDeCierres, entrada: Entrada, base: Base): Promise<void> {
  const { vigente, cierre } = entrada;
  const { auxiliar, costos } = dependencias;
  const liquidado = await costos.montoLiquidado(vigente.id);
  const deterioro = aCentavos(cierre.deterioro ?? '0');
  const fila = { ...base, rubroId: null, origenId: vigente.id };
  if (liquidado !== 0) await auxiliar.agregar({ ...fila, origen: 'liquidacion', montoCentavos: -liquidado });
  if (deterioro > 0) await auxiliar.agregar({ ...fila, origen: 'deterioro_del_ciclo', montoCentavos: deterioro });
}

/**
 * Devuelve al auxiliar del ciclo lo que el cierre sacó o puso, con la fila contraria de cada una: la liquidación, el
 * deterioro del ciclo y los devengos de ajuste de la renta. No borra nada.
 */
export async function devolverAlCiclo(dependencias: DependenciasDeCierres, entrada: Entrada): Promise<void> {
  const { id, localidadId, empresaId } = entrada.ciclo.instantanea();
  const base: Base = {
    ...{ empresaId: empresaId.valor, cicloId: id.valor, localidadId, fecha: entrada.fecha },
    ...{ parcelaId: null, esReversa: true },
  };
  await devolverLoQueSalio(dependencias, entrada, base);
  for (const ajuste of (await dependencias.repositorio.ajustesDe(entrada.vigente.id)).filter(
    (a) => a.montoCentavos !== 0,
  ))
    await dependencias.auxiliar.agregar({
      ...base,
      rubroId: ajuste.rubroId,
      origen: 'ajuste_de_renta',
      origenId: ajuste.id,
      montoCentavos: -ajuste.montoCentavos,
    });
}
