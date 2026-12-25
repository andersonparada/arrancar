import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { columnasDeSaldo, type ConSaldoCorrido } from '../../../dominio/reportes/saldo-corrido.js';
import type { MovimientoDeLibroDto, SaldoEnColumnasDto } from '../../dto/reporte.dto.js';
import type { LineaDeLibro } from '../../puertos/puertos-de-reportes.js';

/** Un saldo con signo repartido en sus columnas de deudor y acreedor, como texto. */
export function saldoEnColumnas(saldoCentavos: number): SaldoEnColumnasDto {
  const { deudorCentavos, acreedorCentavos } = columnasDeSaldo(saldoCentavos);
  return { deudor: deCentavos(deudorCentavos), acreedor: deCentavos(acreedorCentavos) };
}

/** Una línea del libro con su saldo corrido, lista para la respuesta. */
export function movimientoDeLibro(linea: ConSaldoCorrido<LineaDeLibro>): MovimientoDeLibroDto {
  return {
    partidaId: linea.partidaId,
    numero: linea.numero,
    numeroDeDiario: linea.numeroDeDiario,
    fecha: linea.fecha,
    tipo: linea.tipo,
    glosa: linea.glosa,
    descripcion: linea.descripcion,
    debe: deCentavos(linea.debeCentavos),
    haber: deCentavos(linea.haberCentavos),
    saldo: deCentavos(linea.saldoCentavos),
    ...(linea.tercero !== undefined && { tercero: linea.tercero }),
  };
}

/** Lo que suman el Debe y el Haber de una lista de líneas. */
export function sumasDe(lineas: readonly LineaDeLibro[]): { debeCentavos: number; haberCentavos: number } {
  return {
    debeCentavos: lineas.reduce((total, linea) => total + linea.debeCentavos, 0),
    haberCentavos: lineas.reduce((total, linea) => total + linea.haberCentavos, 0),
  };
}
