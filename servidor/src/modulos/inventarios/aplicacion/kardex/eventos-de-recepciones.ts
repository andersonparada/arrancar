import { CostoAjustado, DevolucionAProveedorRegistrada, EntradaRegistrada } from '../../dominio/eventos.js';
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

/** El evento de una devolución: las entradas de las que salió y la nota de crédito que la respalda. */
export function eventoDeDevolucion(datos: DatosParaEventos): DevolucionAProveedorRegistrada {
  const { renglones, ...encabezado } = comunes(datos);
  return new DevolucionAProveedorRegistrada({
    ...encabezado,
    renglones: renglones.map((renglon, indice) => ({
      ...renglon,
      residuoCentavos: Number(datos.movimientos[indice]!.montoAResultados),
    })),
    documentoDeCompraId: datos.documento.documentoDeCompraId!,
    entradasDevueltas: [
      ...new Set(datos.movimientos.flatMap((m) => (m.movimientoDeOrigenId ? [m.movimientoDeOrigenId] : []))),
    ],
  });
}

/**
 * El evento de una rebaja o un costo adicional: lo que absorbió cada entrada y lo que fue a resultados (con signo: en
 * negativo en la rebaja, en positivo en el costo adicional).
 */
export function eventoDeCostoAjustado(datos: DatosParaEventos): CostoAjustado {
  return new CostoAjustado({
    ...comunes(datos),
    documentoDeCompraId: datos.documento.documentoDeCompraId,
    soporte: datos.documento.soporte,
    moduloDeOrigen: datos.documento.moduloDeOrigen,
    repartos: datos.movimientos.map((m) => ({
      movimientoDeEntradaId: m.movimientoDeOrigenId!,
      absorbidoCentavos: Number(m.costoTotal),
      aResultadosCentavos: Number(m.montoAResultados),
    })),
  });
}
