import type { Ciclo } from '../../../dominio/ciclo.js';
import type { DatosDeAplicacion, RenglonDeAplicacionDatos } from '../../../dominio/datos-de-aplicacion.js';
import { dosisPorHectarea } from '../../../dominio/dosis.js';
import type { SolicitudDeAplicacion } from '../../dto/aplicacion.dto.js';
import type { SalidaHecha } from '../../puertos/aplicaciones.js';
import type { AplicacionPreparada } from './preparar-aplicacion.js';

/** Los renglones con lo que Inventarios dejó (costo y cantidad base), la dosis por hectárea y la carencia del insumo. */
function renglonesDe(salida: SalidaHecha, preparada: AplicacionPreparada): RenglonDeAplicacionDatos[] {
  const { areaTratadaCentesimas, insumos } = preparada;
  return salida.renglones.map((sacado) => ({
    articuloId: sacado.articuloId,
    loteId: sacado.loteId,
    cantidad: sacado.cantidadBase,
    cantidadOriginal: sacado.cantidadEscrita,
    unidadOriginalId: sacado.unidadEscritaId,
    movimientoId: sacado.movimientoId,
    costoCentavos: sacado.costoCentavos,
    dosisPorHectarea:
      areaTratadaCentesimas === null
        ? null
        : dosisPorHectarea({ cantidad: sacado.cantidadBase, areaCentesimasM2: areaTratadaCentesimas }),
    diasDeCarencia: insumos.get(sacado.articuloId)?.diasDeCarencia ?? null,
  }));
}

/** Los datos de la aplicación a partir de lo escrito, lo ya comprobado y lo que respondió Inventarios. */
export function datosDeAplicacion(entrada: {
  ciclo: Ciclo;
  solicitud: SolicitudDeAplicacion;
  preparada: AplicacionPreparada;
  salida: SalidaHecha;
}): DatosDeAplicacion {
  const { ciclo, solicitud, preparada, salida } = entrada;
  const { laborId, parcelaId, fecha, bodegaId, aplicador, responsableTecnico, observaciones } = solicitud;
  return {
    ...{ laborId, parcelaId, fecha, bodegaId, aplicador, responsableTecnico, observaciones },
    cicloId: ciclo.id.valor,
    localidadId: ciclo.instantanea().localidadId,
    documentoDeInventarioId: salida.documentoId,
    rubroId: preparada.rubroId,
    areaTratadaCentesimas: preparada.areaTratadaCentesimas,
    renglones: renglonesDe(salida, preparada),
  };
}
