import type { MovimientoDelKardex } from '../../dominio/costeo/movimientos-del-kardex.js';
import {
  DevolucionDeObraRegistrada,
  DevolucionDeVentaRegistrada,
  SalidaPorVentaRegistrada,
} from '../../dominio/eventos-contables.js';
import { comunes, type DatosParaEventos } from './eventos-del-kardex.js';

/** La salida de la que viene un renglón devuelto. */
export interface SalidaDevuelta {
  movimientoId: string;
  documentoId: string;
  tipoDeInventario?: string;
}

const origenDelDocumento = ({ documento }: DatosParaEventos) => ({
  moduloDeOrigen: documento.moduloDeOrigen,
  origenDocumentoId: documento.documentoDeOrigenId,
});

export function eventoDeSalidaPorVenta(datos: DatosParaEventos): SalidaPorVentaRegistrada {
  return new SalidaPorVentaRegistrada({ ...comunes(datos), ...origenDelDocumento(datos) });
}

/** Cada renglón con la salida que devuelve: su costo de ventas se acredita donde se cargó. */
export function eventoDeDevolucionDeVenta(
  datos: DatosParaEventos,
  salidas: readonly SalidaDevuelta[],
): DevolucionDeVentaRegistrada {
  const porId = new Map(salidas.map((salida) => [salida.movimientoId, salida]));
  const { renglones, ...encabezado } = comunes(datos);
  return new DevolucionDeVentaRegistrada({
    ...encabezado,
    ...origenDelDocumento(datos),
    renglones: renglones.map((renglon, indice) => {
      const salida = porId.get(datos.movimientos[indice]!.movimientoDeOrigenId!)!;
      return {
        ...renglon,
        movimientoDeSalidaId: salida.movimientoId,
        documentoDeSalidaId: salida.documentoId,
        tipoDeInventarioOriginal: salida.tipoDeInventario ?? renglon.tipoDeInventario,
      };
    }),
  });
}

export function eventoDeDevolucionDeObra(datos: DatosParaEventos, activoFijoId: string): DevolucionDeObraRegistrada {
  const { renglones, ...encabezado } = comunes(datos);
  return new DevolucionDeObraRegistrada({
    ...encabezado,
    activoFijoId,
    renglones: renglones.map((renglon, indice) => ({
      ...renglon,
      movimientoDeSalidaId: datos.movimientos[indice]!.movimientoDeOrigenId!,
    })),
  });
}

/** Lo que Contabilidad necesita de un renglón de saldo inicial. */
export function datosDelSaldoInicial(empresaId: string, movimiento: MovimientoDelKardex) {
  const { id: movimientoId, documentoId, articuloId, tipoDeInventario = '', fecha, costoTotal } = movimiento;
  return {
    empresaId,
    movimientoId,
    documentoId,
    articuloId,
    tipoDeInventario,
    fecha,
    costoCentavos: Number(costoTotal),
  };
}
