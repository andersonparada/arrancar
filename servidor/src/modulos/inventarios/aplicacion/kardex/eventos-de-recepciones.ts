import {
  CostoAjustado,
  DevolucionAProveedorRegistrada,
  EntradaRegistrada,
  type DatosDeCostoAjustado,
} from '../../dominio/eventos.js';
import { comunes, type DatosParaEventos } from './eventos-del-kardex.js';

/** El evento de una recepción: entró mercadería de una factura del libro (`causa = 'compra'`). */
export function eventoDeRecepcion(datos: DatosParaEventos): EntradaRegistrada {
  return new EntradaRegistrada({
    ...comunes(datos),
    documentoDeCompraId: datos.documento.documentoDeCompraId,
    causa: 'compra',
    valorRazonableCentavos: null,
  });
}

/**
 * Lo que el renglón aplica de la nota y lo que va a costo de ventas. Con saldo inicial (INV-5e) la nota no vale lo que
 * cuesta lo que sale: el inventario baja por el costo y la diferencia va con lo que no tiene existencia.
 */
function deLaNota(movimiento: DatosParaEventos['movimientos'][number], costoCentavos: number) {
  const aResultados = Number(movimiento.montoAResultados);
  if (typeof movimiento.montoDeNota !== 'bigint') return { costoCentavos, residuoCentavos: aResultados };
  const nota = Number(movimiento.montoDeNota);
  return { costoCentavos: nota, residuoCentavos: costoCentavos + aResultados - nota };
}

/** El evento de una devolución: las entradas de las que salió y la nota de crédito que la respalda. */
export function eventoDeDevolucion(datos: DatosParaEventos): DevolucionAProveedorRegistrada {
  const { renglones, ...encabezado } = comunes(datos);
  return new DevolucionAProveedorRegistrada({
    ...encabezado,
    renglones: renglones.map((renglon, indice) => ({
      ...renglon,
      ...deLaNota(datos.movimientos[indice]!, renglon.costoCentavos),
    })),
    documentoDeCompraId: datos.documento.documentoDeCompraId!,
    entradasDevueltas: [
      ...new Set(datos.movimientos.flatMap((m) => (m.movimientoDeOrigenId ? [m.movimientoDeOrigenId] : []))),
    ],
  });
}

/**
 * El evento de una rebaja o un costo adicional: lo que absorbió cada entrada, lo que fue a resultados y a qué salidas
 * (con signo: en negativo en la rebaja, en positivo en el costo adicional).
 */
export function eventoDeCostoAjustado(
  datos: DatosParaEventos,
  desglose: Pick<DatosDeCostoAjustado, 'repartos' | 'ajusteDeLoSalido' | 'ajusteDeLoProducido' | 'obrasEnUso'>,
): CostoAjustado {
  return new CostoAjustado({
    ...comunes(datos),
    documentoDeCompraId: datos.documento.documentoDeCompraId,
    soporte: datos.documento.soporte,
    moduloDeOrigen: datos.documento.moduloDeOrigen,
    ...desglose,
  });
}
