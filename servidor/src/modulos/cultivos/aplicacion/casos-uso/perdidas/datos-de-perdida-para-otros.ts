import type { Ciclo } from '../../../dominio/ciclo.js';
import { perdidaSinActa } from '../../../dominio/datos-de-perdida.js';
import type { Perdida } from '../../../dominio/perdida.js';
import type { FilaNuevaDelAuxiliar } from '../../puertos/labores.js';

/** Lo que dicen los eventos de una pérdida y su ciclo. */
export function datosDeEventoDePerdida(entrada: { empresaId: string; ciclo: Ciclo; perdida: Perdida; fecha: string }) {
  const { empresaId, ciclo, perdida, fecha } = entrada;
  const { localidadId, cultivoId, clase } = ciclo.instantanea();
  const { id, causa, soporte, montoCentavos } = perdida.instantanea();
  return {
    ...{ empresaId, localidadId, cultivoId, fecha, causa, soporte, montoCentavos },
    conActa: !perdidaSinActa(soporte),
    cicloId: ciclo.id.valor,
    claseDeCiclo: clase,
    perdidaId: id.valor,
  };
}

/** La fila del auxiliar por lo que se perdió (`perdida`, resta): la suya, o la contraria si se anula. */
export function filaDePerdida(
  perdida: Perdida,
  cambio: { fecha: string; montoCentavos: number; esReversa: boolean },
): FilaNuevaDelAuxiliar {
  const { id, empresaId, cicloId, localidadId } = perdida.instantanea();
  return {
    ...{ cicloId, localidadId, ...cambio },
    rubroId: null,
    parcelaId: null,
    empresaId: empresaId.valor,
    origen: 'perdida',
    origenId: id.valor,
  };
}
