import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { PropiedadesDeBaja } from '../../dominio/baja.js';
import type { CausaDeBaja, OrigenDelCostoFiscal } from '../../dominio/tipos-de-baja.js';

/**
 * Lo que vale el acto entero (§3.8): un acta puede cubrir varios activos (el principal y sus componentes), cada uno
 * con su baja. Aquí van los totales y la causa del acto, que el acta imprime en vez de la parte de una sola fila.
 */
export interface ActoDeBajaDto {
  /** `venta` si algún activo del acto se vendió, aunque la fila del principal sea «otra» (un bien de control). */
  causa: CausaDeBaja;
  /** Cuántos activos tiene el acto. */
  cantidadDeActivos: number;
  costo: string;
  depreciacionAcumuladaContable: string;
  valorEnLibros: string;
  costoFiscal: string;
  comprador: string | null;
  nitDelComprador: string | null;
  precio: string | null;
  iva: string | null;
  serieFel: string | null;
  numeroFel: string | null;
  autorizacionFel: string | null;
  resultadoContable: string | null;
  resultadoFiscal: string | null;
  origenDelCostoFiscal: OrigenDelCostoFiscal | null;
  motivoDelCostoFiscal: string | null;
}

const sumar = (filas: readonly PropiedadesDeBaja[], valor: (fila: PropiedadesDeBaja) => number | null): number =>
  filas.reduce((total, fila) => total + (valor(fila) ?? 0), 0);

function ventaDelActo(ventas: readonly PropiedadesDeBaja[], propia: PropiedadesDeBaja) {
  const primera = ventas.find((fila) => fila.id.valor === propia.id.valor) ?? ventas[0];
  if (!primera?.venta) {
    return {
      ...{ comprador: null, nitDelComprador: null, serieFel: null, numeroFel: null, autorizacionFel: null },
      ...{ precio: null, iva: null, resultadoContable: null, resultadoFiscal: null },
      ...{ origenDelCostoFiscal: null, motivoDelCostoFiscal: null },
    };
  }
  const { comprador, nitDelComprador, serieFel, numeroFel, autorizacionFel } = primera.venta;
  return {
    ...{ comprador, nitDelComprador, serieFel, numeroFel, autorizacionFel },
    precio: deCentavos(sumar(ventas, (fila) => fila.venta?.precioCentavos ?? 0)),
    iva: deCentavos(sumar(ventas, (fila) => fila.venta?.ivaCentavos ?? 0)),
    resultadoContable: deCentavos(sumar(ventas, (fila) => fila.resultadoContableCentavos)),
    resultadoFiscal: deCentavos(sumar(ventas, (fila) => fila.resultadoFiscalCentavos)),
    origenDelCostoFiscal: primera.costoFiscalDeLaVenta?.origen ?? null,
    motivoDelCostoFiscal: primera.costoFiscalDeLaVenta?.motivo ?? null,
  };
}

/** Los totales del acto a partir de todas sus bajas (con la `propia` incluida y del mismo estado). */
export function actoDeBaja(propia: PropiedadesDeBaja, delActo: readonly PropiedadesDeBaja[]): ActoDeBajaDto {
  const filas = delActo.some((fila) => fila.id.valor === propia.id.valor) ? delActo : [propia, ...delActo];
  const ventas = filas.filter((fila) => fila.venta !== null);
  return {
    causa: ventas.length > 0 ? 'venta' : propia.causa,
    cantidadDeActivos: filas.length,
    costo: deCentavos(sumar(filas, (fila) => fila.cifras.costoCentavos)),
    depreciacionAcumuladaContable: deCentavos(sumar(filas, (f) => f.cifras.depreciacionAcumuladaContableCentavos)),
    valorEnLibros: deCentavos(sumar(filas, (fila) => fila.cifras.valorEnLibrosCentavos)),
    costoFiscal: deCentavos(sumar(filas, (fila) => fila.cifras.costoFiscalCentavos)),
    ...ventaDelActo(ventas, propia),
  };
}
