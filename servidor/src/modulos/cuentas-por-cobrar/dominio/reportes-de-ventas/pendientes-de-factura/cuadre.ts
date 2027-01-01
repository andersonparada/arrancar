/** Lo que dicen las ventas contra lo que dice la cuenta, sin tolerancia. */
import { deCentavos, deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import type { VentasSinFacturaEnContabilidad } from '../../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { dinero, entero, fecha, suma, texto, totalDinero, type SeccionDeReporte } from '../reporte.js';
import type { Parte } from './parte.js';

type Movimientos = VentasSinFacturaEnContabilidad['movimientos'];

const otros = (movimientos: Movimientos, cuenta: string): SeccionDeReporte => ({
  clave: 'movimientos',
  titulo: `Movimientos que no vienen de una venta (${cuenta})`,
  columnas: [fecha('fecha', 'Fecha'), entero('numero', 'Partida'), texto('glosa', 'Glosa'), dinero('monto', 'Monto')],
  filas: movimientos.map(({ fecha: dia, numero, glosa, montoCentavos }) => ({
    ...{ fecha: dia, numero, glosa },
    monto: deCentavos(montoCentavos),
  })),
});

function notasDelCuadre(diferencia: number, saldo: number, conError: number): string[] {
  const registros = conError === 1 ? '1 registro' : `${conError} registros`;
  return [
    diferencia === 0 ? 'Coinciden.' : `No coinciden: Q${deCentavosConMiles(Math.abs(diferencia))} de diferencia.`,
    ...(diferencia !== 0 && conError > 0 ? [`${registros} con error en Contabilidad.`] : []),
    ...(saldo < 0 ? ['Este monto está al revés. Revíselo con su contador.'] : []),
  ];
}

export function cuadreConContabilidad(
  contabilidad: VentasSinFacturaEnContabilidad,
  { hasta, segunVentas }: { hasta: string; segunVentas: number },
): Parte {
  const alCorte = contabilidad.movimientos.filter((movimiento) => movimiento.fecha <= hasta);
  const saldo = suma(alCorte, ({ montoCentavos }) => montoCentavos);
  const ajenos = alCorte.filter(({ deVenta }) => !deVenta);
  const coinciden = saldo === segunVentas;
  return {
    secciones: !coinciden && ajenos.length > 0 ? [otros(ajenos, contabilidad.cuenta ?? '')] : [],
    totales: [
      totalDinero('segunVentas', 'Según las ventas', segunVentas),
      totalDinero('segunContabilidad', 'Según Contabilidad', saldo),
    ],
    notas: notasDelCuadre(segunVentas - saldo, saldo, contabilidad.conError.length),
  };
}
