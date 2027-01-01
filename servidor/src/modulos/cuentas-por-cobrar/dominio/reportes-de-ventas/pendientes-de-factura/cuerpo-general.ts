import { deCentavos, deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import type { VentasSinFacturaEnContabilidad } from '../../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { fechaEnPalabras, mesEnPalabras } from '../../../../core/compartido/dominio/fecha-en-palabras.js';
import { agrupar, dinero, fecha, suma, texto, totalDinero, type SeccionDeReporte } from '../reporte.js';
import { cuadreConContabilidad } from './cuadre.js';
import { enElLibro, faltaEnElLibro, totalPendiente, type VentaConIvaPendiente } from './general.js';
import type { Parte } from './parte.js';

const mesDe = (dia: string): string => `${mesEnPalabras(dia)} de ${dia.slice(0, 4)}`;

const COLUMNAS = [
  fecha('fecha', 'Entregada'),
  texto('numero', 'Venta'),
  texto('caja', 'Caja'),
  texto('cliente', 'Cliente'),
  dinero('total', 'Total'),
  dinero('devuelto', 'Devuelto'),
  dinero('iva', 'IVA de la venta'),
  dinero('rebajado', 'IVA rebajado'),
  dinero('pendiente', 'IVA sin factura'),
  texto('estado', 'Estado'),
  texto('factura', 'Factura'),
  fecha('fechaDeLaFactura', 'Fecha de la factura'),
  texto('mesDelImpuesto', 'Mes del impuesto'),
];

const fila = ({ venta, factura, ...datos }: VentaConIvaPendiente) => ({
  fecha: venta.entregada,
  numero: venta.numero,
  caja: venta.caja,
  cliente: venta.cliente,
  total: deCentavos(venta.totalCentavos),
  devuelto: deCentavos(datos.devueltoCentavos),
  iva: deCentavos(datos.ivaCentavos),
  rebajado: deCentavos(datos.rebajadoCentavos),
  pendiente: deCentavos(datos.pendienteCentavos),
  estado: datos.estado,
  factura: factura?.factura ?? null,
  fechaDeLaFactura: factura?.fecha ?? null,
  mesDelImpuesto: factura ? mesDe(factura.periodo) : null,
});

function porMes(ventas: readonly VentaConIvaPendiente[], conLibro: boolean): SeccionDeReporte {
  const filas = agrupar(ventas, ({ venta }) => venta.entregada.slice(0, 7)).map(([mes, delMes]) => ({
    mes: mesDe(mes),
    pendiente: deCentavos(totalPendiente(delMes)),
    ...(conLibro && { falta: deCentavos(faltaEnElLibro(delMes)) }),
  }));
  const columnas = [texto('mes', 'Mes de entrega'), dinero('pendiente', 'IVA sin factura')];
  if (conLibro) columnas.push(dinero('falta', 'Falta en el Libro'));
  return { clave: 'meses', titulo: 'Por mes de entrega', columnas, filas };
}

const sinPartida = (ventas: readonly VentaConIvaPendiente[]): SeccionDeReporte => ({
  clave: 'sinPartida',
  titulo: 'Todavía no están en Contabilidad',
  columnas: COLUMNAS.slice(0, 9),
  filas: ventas.map(fila),
});

/** «De eso, falta en el Libro…»: lo que todavía no se ha documentado del mes de cada entrega. */
function delLibro(ventas: readonly VentaConIvaPendiente[]): Parte {
  const meses = new Set(ventas.map(({ venta }) => venta.entregada.slice(0, 7)));
  const [mes] = meses;
  const de = meses.size === 1 ? mesEnPalabras(mes!) : 'cada mes de entrega';
  const despues = suma(ventas, (venta) => enElLibro(venta).despues);
  const notaDeDespues =
    `Devuelto o anulado después del mes de la entrega: Q${deCentavosConMiles(despues)} de IVA. No se restó de ` +
    'lo que falta en el Libro: lo decide su contador.';
  return {
    secciones: [],
    totales: [totalDinero('falta', `De eso, falta en el Libro de ventas de ${de}`, faltaEnElLibro(ventas))],
    notas: [
      'Con lo registrado hasta hoy. Las facturas hechas después ya están en el Libro: no las sume otra vez.',
      ...(despues === 0 ? [] : [notaDeDespues]),
    ],
  };
}

export interface DatosDelGeneral {
  hasta: string;
  suman: readonly VentaConIvaPendiente[];
  sinPartida: readonly VentaConIvaPendiente[];
  conLibro: boolean;
  /** Nula con Contabilidad apagada. */
  contabilidad: VentasSinFacturaEnContabilidad | null;
  verTodas: boolean;
}

const PARA_COMPARAR = 'Solo ve las ventas de sus cajas. Para compararlas con Contabilidad hay que ver todas.';
const AL_REVES = 'Este monto está al revés. Revíselo con su contador.';

function comparacion({ contabilidad, verTodas, hasta, suman }: DatosDelGeneral): Parte {
  if (!contabilidad) return { secciones: [], totales: [], notas: [] };
  if (!verTodas) return { secciones: [], totales: [], notas: [PARA_COMPARAR] };
  return cuadreConContabilidad(contabilidad, { hasta, segunVentas: totalPendiente(suman) });
}

export function cuerpoGeneral(datos: DatosDelGeneral): Parte {
  const { hasta, suman, conLibro } = datos;
  const libro = conLibro && suman.length > 0 ? delLibro(suman) : { secciones: [], totales: [], notas: [] };
  const cuadre = comparacion(datos);
  const alReves = totalPendiente(suman) < 0 || suman.some((v) => v.pendienteCentavos < 0);
  const total = `IVA de ventas sin factura al ${fechaEnPalabras(hasta)}`;
  const principal = { clave: 'ventas', titulo: 'Ventas sin factura', columnas: COLUMNAS, filas: suman.map(fila) };
  return {
    secciones: [
      principal,
      ...(suman.length > 0 ? [porMes(suman, conLibro)] : []),
      ...cuadre.secciones,
      ...(datos.sinPartida.length > 0 ? [sinPartida(datos.sinPartida)] : []),
    ],
    totales: [totalDinero('iva', total, totalPendiente(suman)), ...libro.totales, ...cuadre.totales],
    notas: [
      ...libro.notas,
      ...(alReves ? [AL_REVES] : []),
      ...cuadre.notas,
      ...(datos.sinPartida.length > 0 ? ['Todavía no están en Contabilidad. No se suman arriba.'] : []),
    ],
  };
}
