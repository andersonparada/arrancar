/**
 * La factura de las ventas pequeñas del día (D1-i), sin Vue: qué se pregunta, qué suma lo marcado y qué se contesta.
 * Qué ventas entran, cuáles vienen marcadas y el límite lo dice el servidor.
 */
import { centavosATexto } from './conversion-de-montos';
import { formatearFecha, formatearMes, formatearMonto } from './formato';
import type { RespuestaSobreLasVentas } from './ventas-anotadas';

export const MAXIMO_DE_VENTAS_DEL_DIA = 500;

export interface VentaDelDia {
  ventaId: string;
  numero: string;
  cajaId: string;
  caja: string;
  localidadId: string | null;
  totalCentavos: number;
  /** No viene marcada la del cliente con NIT o CUI. */
  marcada: boolean;
}

export interface LoDelDia {
  dia: string;
  cuantas: number;
  /** Nulo si hay cajas que el usuario no ve y no es justo el total de la factura. */
  totalCentavos: number | null;
  sinMarcar: number;
  noEntran: number;
  limiteCentavos: number;
  deOtraCaja: number;
  ventas?: VentaDelDia[];
}

/** Una venta de la lista, con el día que se pidió. */
export interface VentaElegible extends VentaDelDia {
  dia: string;
}

/** Las ventas de un establecimiento: cada uno lleva su factura del día. */
export interface Establecimiento {
  clave: string;
  /** «Caja 1» o «Caja 1 y Caja 2». */
  cajas: string;
  /** Las que vienen marcadas. */
  ids: string[];
  totalCentavos: number;
}

const monto = (centavos: number): string => formatearMonto(centavosATexto(centavos));

const juntar = (nombres: string[]): string =>
  nombres.length < 2 ? (nombres[0] ?? '') : `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`;

/** La lista con esa venta puesta o quitada. */
export const alternar = (ids: readonly string[], ventaId: string): string[] =>
  ids.includes(ventaId) ? ids.filter((id) => id !== ventaId) : [...ids, ventaId];

export const sumaDe = (ventas: readonly VentaElegible[], ids: readonly string[]): number => {
  const elegidas = new Set(ids);
  return ventas.reduce((suma, venta) => (elegidas.has(venta.ventaId) ? suma + venta.totalCentavos : suma), 0);
};

export function establecimientosDe(ventas: readonly VentaElegible[]): Establecimiento[] {
  const grupos = new Map<string, VentaElegible[]>();
  for (const venta of ventas.filter(({ marcada }) => marcada)) {
    const clave = venta.localidadId ?? '';
    grupos.set(clave, [...(grupos.get(clave) ?? []), venta]);
  }
  return [...grupos]
    .map(([clave, propias]) => ({
      clave,
      cajas: juntar([...new Set(propias.map(({ caja }) => caja))].sort((a, b) => a.localeCompare(b, 'es'))),
      ids: propias.map(({ ventaId }) => ventaId),
      totalCentavos: propias.reduce((suma, venta) => suma + venta.totalCentavos, 0),
    }))
    .sort((a, b) => a.cajas.localeCompare(b.cajas, 'es'));
}

/** Viene elegido el único que hay, o el único que cuadra; si también hay una venta suelta con ese total, ninguno. */
export function establecimientoPropuesto(
  grupos: readonly Establecimiento[],
  totalCentavos: number,
  haySueltas: boolean,
): Establecimiento | null {
  if (haySueltas) return null;
  if (grupos.length === 1) return grupos[0]!;
  const cuadran = grupos.filter((grupo) => grupo.totalCentavos === totalCentavos);
  return cuadran.length === 1 ? cuadran[0]! : null;
}

const ventasPequenas = (cuantas: number): string => (cuantas === 1 ? '1 venta pequeña' : `${cuantas} ventas pequeñas`);

function comparacion(suma: number, factura: number): string {
  if (suma === factura) return `Suman ${monto(suma)}, igual que esta factura.`;
  return textoDeDiferencia(suma, factura);
}

/** «Hay 38 ventas pequeñas del 1/01/2027 sin factura, en Caja 1. Suman Q612.00, igual que esta factura.» */
export function textoDeLaPreguntaDelDia(grupo: Establecimiento, dia: string, factura: number): string {
  const cuantas = ventasPequenas(grupo.ids.length);
  return `Hay ${cuantas} del ${formatearFecha(dia)} sin factura, en ${grupo.cajas}. ${comparacion(grupo.totalCentavos, factura)}`;
}

export function textoDeDiferencia(suma: number, factura: number): string {
  const sobran = suma > factura ? 'Sobran' : 'Faltan';
  return `Las ventas suman ${monto(suma)} y la factura es de ${monto(factura)}. ${sobran} ${monto(Math.abs(suma - factura))}.`;
}

/** Lo que conviene saber de las que no vienen marcadas. */
export function avisosDeLasQueNoVan({ noEntran, limiteCentavos, sinMarcar }: LoDelDia): string[] {
  const avisos: string[] = [];
  if (noEntran === 1) avisos.push(`1 venta de ${monto(limiteCentavos)} o más no entra: lleva su propia factura.`);
  if (noEntran > 1) {
    avisos.push(`${noEntran} ventas de ${monto(limiteCentavos)} o más no entran: cada una lleva su propia factura.`);
  }
  if (sinMarcar === 1) avisos.push('1 venta de un cliente con NIT viene sin marcar: márquela si no pidió factura.');
  if (sinMarcar > 1) {
    avisos.push(`${sinMarcar} ventas de clientes con NIT vienen sin marcar: márquelas si no pidieron factura.`);
  }
  return avisos;
}

export const AVISO_DE_OTRO_DIA = 'La factura del día debe hacerse ese mismo día. Consulte a su contador.';

export const diasDe = (ventas: readonly VentaElegible[], ids: readonly string[]): string[] => {
  const elegidas = new Set(ids);
  return [...new Set(ventas.filter(({ ventaId }) => elegidas.has(ventaId)).map(({ dia }) => dia))].sort();
};

export interface LoMarcado {
  ventas: readonly VentaElegible[];
  ids: readonly string[];
  motivo: string;
  totalCentavos: number;
  /** Hay ventas del día en cajas que el usuario no ve: no se registra con diferencia. */
  deOtraCaja: boolean;
}

/** Qué motivo hay que escribir, o `null` si no hace falta. */
export function preguntaDelMotivo({ ventas, ids, totalCentavos }: LoMarcado): string | null {
  if (sumaDe(ventas, ids) !== totalCentavos) return '¿Por qué no cuadra con las ventas?';
  return diasDe(ventas, ids).length > 1 ? '¿Por qué cubre varios días?' : null;
}

/** Lo que impide usar lo marcado, o `null`. */
export function faltaDeLoMarcado(marcado: LoMarcado): string | null {
  const { ventas, ids, motivo, totalCentavos, deOtraCaja } = marcado;
  if (ids.length === 0) return 'Marque las ventas.';
  if (ids.length > MAXIMO_DE_VENTAS_DEL_DIA) return `Una factura cubre hasta ${MAXIMO_DE_VENTAS_DEL_DIA} ventas.`;
  if (new Set(diasDe(ventas, ids).map((dia) => dia.slice(0, 7))).size > 1) {
    return 'Son ventas de meses distintos: lo resuelve su contador.';
  }
  const cuadra = sumaDe(ventas, ids) === totalCentavos;
  if (!cuadra && deOtraCaja) {
    return 'Hay ventas de cajas que usted no ve: pida que registre la factura alguien que las vea.';
  }
  return preguntaDelMotivo(marcado) && !motivo.trim() ? 'Escriba el motivo.' : null;
}

export function respuestaDelDia(marcado: LoMarcado): RespuestaSobreLasVentas {
  const motivo = preguntaDelMotivo(marcado) ? marcado.motivo.trim() : '';
  return {
    ventasAnotadas: [...marcado.ids],
    facturaDelDia: true,
    ...(motivo && { motivoDeLaFacturaDelDia: motivo }),
  };
}

/** El mes del IVA y del ISR, cuando las ventas son de un mes anterior al de la factura. */
export function avisoDelMes(dias: readonly string[], fechaDeLaFactura: string): string | null {
  const mes = dias.at(-1)?.slice(0, 7);
  if (!mes || mes >= fechaDeLaFactura.slice(0, 7)) return null;
  return `El IVA y el ISR quedan en ${formatearMes(`${mes}-01`)}, el mes de las ventas.`;
}

/** Por número o por monto, como se ve escrito. */
export function buscarEnElDia(ventas: readonly VentaElegible[], texto: string): readonly VentaElegible[] {
  const buscado = texto.trim().toLocaleLowerCase('es');
  if (!buscado) return ventas;
  return ventas.filter(
    ({ numero, totalCentavos }) =>
      numero.toLocaleLowerCase('es').includes(buscado) || centavosATexto(totalCentavos).includes(buscado),
  );
}

export function textoDeListo(cuantas: number, factura: string): string {
  const ventas = cuantas === 1 ? '1 venta quedó' : `${cuantas} ventas quedaron`;
  return `Listo. ${ventas} con su factura ${factura}.`;
}
