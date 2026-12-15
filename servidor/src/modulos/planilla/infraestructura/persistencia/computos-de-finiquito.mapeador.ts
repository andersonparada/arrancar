import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { ComputoDeFiniquitoDto } from '../../aplicacion/dto/computo-de-finiquito.dto.js';
import type { ComputoDeFiniquito } from '../../dominio/calculo/finiquito/tipos.js';
import type { computosDeFiniquito } from './computos-de-finiquito.tablas.js';

/** La empresa de la transacción como valor de la columna (la base la fija; Drizzle acepta el SQL en el insert). */
const empresaDeLaTransaccion = (): string => deLaTransaccion.empresa() as unknown as string;

/** La fila de un cómputo de un recibo ya insertado (con su localidad y su grupo, que copian el alcance del recibo). */
export function filaDeComputo(
  computo: ComputoDeFiniquito,
  recibo: { id: string; localidadId: string; grupoDePagoId: string },
): typeof computosDeFiniquito.$inferInsert {
  return {
    empresaId: empresaDeLaTransaccion(),
    reciboId: recibo.id,
    localidadId: recibo.localidadId,
    grupoDePagoId: recibo.grupoDePagoId,
    prestacion: computo.prestacion,
    periodoDePrestacion: computo.periodoDePrestacion,
    ...rangosDe(computo),
    metodo: computo.metodo,
    baseDeLaVentana: deCentavos(computo.baseDeLaVentana),
    salarioUsado: deCentavos(computo.salarioUsado),
    salarioAlternativo: computo.salarioAlternativo === null ? null : deCentavos(computo.salarioAlternativo),
    divisorAnual: computo.divisorAnual,
    ...diasDe(computo),
    ...montosDe(computo),
    parametros: computo.parametros,
  };
}

const rangosDe = (computo: ComputoDeFiniquito) => ({
  computoDesde: computo.computoDesde,
  computoHasta: computo.computoHasta,
  diasComputados: computo.diasComputados,
  ventanaDesde: computo.ventanaDesde,
  ventanaHasta: computo.ventanaHasta,
});

const diasDe = ({ diasDeDerecho, diasGozados, diasPendientesIniciales }: ComputoDeFiniquito) => ({
  diasDeDerecho,
  diasGozados,
  diasPendientesIniciales,
});

const montosDe = (computo: ComputoDeFiniquito) => ({
  calculado: deCentavos(computo.calculado),
  yaPagado: deCentavos(computo.yaPagado),
  monto: deCentavos(computo.monto),
  provisionado: deCentavos(computo.provisionado),
});

/** Un cómputo leído de la base; el dinero ya viene con dos decimales. */
export function computoDto(fila: typeof computosDeFiniquito.$inferSelect): ComputoDeFiniquitoDto {
  return {
    reciboId: fila.reciboId,
    prestacion: fila.prestacion,
    periodoDePrestacion: fila.periodoDePrestacion,
    computoDesde: fila.computoDesde,
    computoHasta: fila.computoHasta,
    diasComputados: fila.diasComputados,
    ventanaDesde: fila.ventanaDesde,
    ventanaHasta: fila.ventanaHasta,
    metodo: fila.metodo,
    baseDeLaVentana: fila.baseDeLaVentana,
    salarioUsado: fila.salarioUsado,
    salarioAlternativo: fila.salarioAlternativo,
    divisorAnual: fila.divisorAnual,
    diasDeDerecho: fila.diasDeDerecho,
    diasGozados: fila.diasGozados,
    diasPendientesIniciales: fila.diasPendientesIniciales,
    calculado: fila.calculado,
    yaPagado: fila.yaPagado,
    yaPagadoPorCondicion: deCentavos(Number(fila.parametros['pagadoPorCondicion'] ?? 0)),
    monto: fila.monto,
    provisionado: fila.provisionado,
  };
}
