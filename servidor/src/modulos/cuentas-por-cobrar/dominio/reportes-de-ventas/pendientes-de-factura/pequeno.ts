/** Pequeño contribuyente: lo vendido sin factura y las facturas del día que no suman igual que sus ventas. */
import { deCentavos, deCentavosConMiles } from '../../../../core/compartido/dominio/centavos.js';
import { fechaEnPalabras } from '../../../../core/compartido/dominio/fecha-en-palabras.js';
import { dinero, fecha, suma, texto, totalDinero, type SeccionDeReporte } from '../reporte.js';
import { devueltoAl, estadoAlCorte, seguiaSinFactura, type Corte } from './al-corte.js';
import type { Parte } from './parte.js';
import type { FacturaDelDiaLeida, VentaSinFacturaLeida } from './tipos.js';

export const esDePequeno = ({ regimenIva }: { regimenIva: string | null }): boolean =>
  regimenIva?.startsWith('pequeno_contribuyente') ?? false;

const COLUMNAS = [
  fecha('fecha', 'Entregada'),
  texto('numero', 'Venta'),
  texto('caja', 'Caja'),
  texto('cliente', 'Cliente'),
  dinero('total', 'Total'),
  dinero('devuelto', 'Devuelto'),
  dinero('pendiente', 'Sin factura'),
  texto('estado', 'Estado'),
  texto('factura', 'Factura'),
];

function sinFacturaAl(ventas: readonly VentaSinFacturaLeida[], corte: Corte) {
  return ventas
    .filter((venta) => esDePequeno(venta) && seguiaSinFactura(venta, corte))
    .map((venta) => {
      const devuelto = devueltoAl(venta, corte);
      return { venta, devuelto, neto: venta.totalCentavos - devuelto, ...estadoAlCorte(venta, corte) };
    })
    .filter(({ neto }) => neto > 0);
}

const filaDeVenta = ({ venta, devuelto, neto, estado, factura }: ReturnType<typeof sinFacturaAl>[number]) => ({
  fecha: venta.entregada,
  numero: venta.numero,
  caja: venta.caja,
  cliente: venta.cliente,
  total: deCentavos(venta.totalCentavos),
  devuelto: deCentavos(devuelto),
  pendiente: deCentavos(neto),
  estado,
  factura: factura?.factura ?? null,
});

const diferenciaDe = ({ totalCentavos, hoyCentavos }: FacturaDelDiaLeida): number => totalCentavos - hoyCentavos;

function motivoDe({ motivo, ligadoCentavos, hoyCentavos }: FacturaDelDiaLeida): string {
  const devolucion = ligadoCentavos > hoyCentavos ? 'Devolución después de la factura' : null;
  return [motivo, devolucion].filter(Boolean).join(' · ');
}

const filaDeFactura = (factura: FacturaDelDiaLeida) => {
  const diferencia = diferenciaDe(factura);
  const monto = `Q${deCentavosConMiles(Math.abs(diferencia))}`;
  const { desde, hasta } = factura;
  return {
    factura: factura.factura,
    dias: desde === hasta ? fechaEnPalabras(desde) : `${fechaEnPalabras(desde)} a ${fechaEnPalabras(hasta)}`,
    total: deCentavos(factura.totalCentavos),
    ligado: deCentavos(factura.ligadoCentavos),
    devuelto: deCentavos(factura.ligadoCentavos - factura.hoyCentavos),
    hoy: deCentavos(factura.hoyCentavos),
    diferencia: `Facturó ${monto} de ${diferencia > 0 ? 'más' : 'menos'}`,
    motivo: motivoDe(factura),
  };
};

const seccionDeFacturas = (facturas: readonly FacturaDelDiaLeida[]): SeccionDeReporte => ({
  clave: 'facturasDelDia',
  titulo: 'Facturas del día que no suman igual',
  columnas: [
    texto('factura', 'Factura'),
    texto('dias', 'Días'),
    dinero('total', 'Monto de la factura'),
    dinero('ligado', 'Ventas al registrarla'),
    dinero('devuelto', 'Devuelto después'),
    dinero('hoy', 'Ventas hoy'),
    texto('diferencia', 'Diferencia'),
    texto('motivo', 'Motivo'),
  ],
  filas: facturas.map(filaDeFactura),
});

/** Lo vendido en el mes sin factura, calculado con lo de hoy. */
function sinFacturaDelMes(ventas: readonly VentaSinFacturaLeida[], hasta: string): number {
  const delMes = ventas.filter(
    (v) => esDePequeno(v) && v.entregada.slice(0, 7) === hasta.slice(0, 7) && v.anulada === null,
  );
  const sinFactura = delMes.filter((v) => !v.certificada && v.facturas.every(({ anulada }) => anulada !== null));
  const devuelto = (v: VentaSinFacturaLeida) =>
    suma(
      v.devoluciones.filter(({ anulada }) => anulada === null),
      ({ totalCentavos }) => totalCentavos,
    );
  return suma(sinFactura, (v) => v.totalCentavos - devuelto(v));
}

export interface DelDia {
  facturas: readonly FacturaDelDiaLeida[];
  /** Lo facturado en el Libro por las ventas del mes. */
  facturadoCentavos: number;
}

function resumen({ facturas, facturadoCentavos }: DelDia, sinFactura: number): SeccionDeReporte {
  const diferencias = facturas.map(diferenciaDe);
  const deMas = suma(diferencias, (d) => Math.max(d, 0));
  const deMenos = suma(diferencias, (d) => Math.max(-d, 0));
  const filas = [
    ['Facturado', facturadoCentavos],
    ['Menos lo facturado de más', -deMas],
    ['Más lo facturado de menos', deMenos],
    ['Más las ventas sin factura', sinFactura],
    ['Vendido en el mes', facturadoCentavos - deMas + deMenos + sinFactura],
  ] as const;
  return {
    clave: 'resumen',
    titulo: 'Resumen del mes',
    columnas: [texto('concepto', 'Concepto'), dinero('monto', 'Monto')],
    filas: filas.map(([concepto, monto]) => ({ concepto, monto: deCentavos(monto) })),
  };
}

export interface DatosDelPequeno {
  ventas: readonly VentaSinFacturaLeida[];
  corte: Corte;
  /** Nulo si no ve todas las cajas o el Libro de ventas está apagado. */
  delDia: DelDia | null;
  /** Con el régimen general en el mismo reporte, los títulos dicen cuál es cuál. */
  junto: boolean;
  verTodas: boolean;
  conLibro: boolean;
  /** La parte del régimen general ya dijo que solo se ven las ventas de sus cajas. */
  yaDijoQueEsParcial: boolean;
}

const SOLO_SUS_CAJAS = 'Solo ve las ventas de sus cajas.';
const PIDE_VER_TODAS = 'Las facturas del día y el resumen del mes solo salen para quien ve todas las cajas.';

/** Por qué falta una parte; con el Libro de ventas apagado no se nombra lo que sale de él. */
function notasDeParcial({ verTodas, conLibro, yaDijoQueEsParcial }: DatosDelPequeno): string[] {
  if (verTodas) return [];
  const notas = [...(yaDijoQueEsParcial ? [] : [SOLO_SUS_CAJAS]), ...(conLibro ? [PIDE_VER_TODAS] : [])];
  return notas.length ? [notas.join(' ')] : [];
}

export function cuerpoDePequeno(datos: DatosDelPequeno): Parte {
  const { ventas, corte, delDia, junto } = datos;
  const pendientes = sinFacturaAl(ventas, corte);
  const titulo = junto ? 'Ventas sin factura (pequeño)' : 'Ventas sin factura';
  const distintas = delDia?.facturas.filter((factura) => diferenciaDe(factura) !== 0) ?? [];
  const principal = { clave: 'ventasDePequeno', titulo, columnas: COLUMNAS, filas: pendientes.map(filaDeVenta) };
  const conResumen = delDia && [seccionDeFacturas(distintas), resumen(delDia, sinFacturaDelMes(ventas, corte.hasta))];
  const etiqueta = `Vendido sin factura al ${fechaEnPalabras(corte.hasta)}`;
  return {
    secciones: [principal, ...(conResumen ?? [])],
    totales: [
      totalDinero(
        'sinFactura',
        etiqueta,
        suma(pendientes, ({ neto }) => neto),
      ),
    ],
    notas: notasDeParcial(datos),
  };
}
