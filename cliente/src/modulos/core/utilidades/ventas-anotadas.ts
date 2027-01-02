/**
 * La pregunta «¿Es la factura de la venta n.º X?» (VCJ-9), sin Vue: la usan el Libro de ventas, la bandeja de la SAT y
 * «Venta con factura». Qué venta se puede ligar lo dice el servidor; aquí solo se escribe y se arma la respuesta.
 */
import { centavosATexto } from './conversion-de-montos';
import { formatearFecha, formatearMes, formatearMonto } from './formato';
import type { LoDelDia } from './ventas-del-dia';

export type MotivoParaNoLigar =
  | 'con_devolucion'
  | 'con_castigo'
  | 'antes_de_la_inscripcion'
  | 'entrega_posterior'
  | 'ya_ligada'
  | 'no_disponible'
  | 'otra_caja';

export interface VentaPorLigar {
  ventaId: string;
  numero: string;
  /** El día de la entrega, `AAAA-MM-DD`. */
  fecha: string;
  totalCentavos: number;
  /** Nula en la de una caja que el usuario no ve. */
  condicion: 'contado' | 'fiada' | null;
  motivo: MotivoParaNoLigar | null;
  /** Solo vienen en la lista para elegirlas. */
  sinCliente?: boolean;
  cajaId?: string;
}

export interface VentasPorLigar {
  ventas: VentaPorLigar[];
  /** Cuántas hay en cajas que el usuario no ve. */
  enOtraCaja: number;
  /** Lo vendido sin factura ese día (pequeño contribuyente y consumidor final). */
  delDia: LoDelDia | null;
  /** Cuántas más no vienen en la lista. */
  mas?: number;
  /** Cuántas son del cliente pedido y se pueden ligar; las de mostrador no cuentan. */
  delCliente?: number;
}

/** Lo que se contesta; viaja junto con el documento o la factura. */
export interface RespuestaSobreLasVentas {
  ventasAnotadas?: string[];
  esOtraVenta?: boolean;
  fechaDelImpuesto?: string;
  motivoDelImpuesto?: string;
  /** Las ventas anotadas son las pequeñas del día (D1-i). */
  facturaDelDia?: boolean;
  motivoDeLaFacturaDelDia?: string;
}

/** De la factura que se está registrando. */
export interface FacturaQuePregunta {
  totalCentavos: number;
  /** `AAAA-MM-DD`. */
  fecha: string;
  /** El establecimiento de la factura, si lo dice. */
  localidadId?: string | null;
}

/** `corresponde`: lo decide el sistema (el mes de la entrega si es mercadería). */
export type EleccionDeMes = 'corresponde' | 'entrega' | 'factura' | '';

export const CODIGO_DE_LA_PREGUNTA = 'factura_de_venta_anotada';

const RAZONES: Record<MotivoParaNoLigar, string> = {
  con_devolucion: 'tiene mercadería devuelta',
  con_castigo: 'su deuda se dio por perdida',
  antes_de_la_inscripcion: 'es de antes de que la empresa se inscribiera en el IVA',
  entrega_posterior: 'se entregó después de la fecha de la factura',
  ya_ligada: 'ya tiene factura',
  no_disponible: 'está anulada o todavía no se ha entregado',
  otra_caja: 'es de una caja que usted no ve; pida ayuda a quien la maneja',
};

export const razonParaNoLigar = (motivo: MotivoParaNoLigar): string => RAZONES[motivo];

/** Las ventas que trae el rechazo del servidor, si el rechazo es la pregunta. */
export function preguntaDe(error: unknown): VentasPorLigar | null {
  const { codigo, detalles } = (error ?? {}) as { codigo?: string; detalles?: Partial<VentasPorLigar> };
  if (codigo !== CODIGO_DE_LA_PREGUNTA || !detalles) return null;
  const { ventas = [], mas = 0, delDia = null, enOtraCaja = 0 } = detalles;
  return { ventas, mas, delDia, enOtraCaja };
}

export const ligables = (ventas: readonly VentaPorLigar[]): VentaPorLigar[] =>
  ventas.filter((venta) => venta.motivo === null);

/** «n.º 12 del 3/01/2027 · Q112.00 · fiada». */
export function textoDeLaVenta({ numero, fecha, totalCentavos, condicion, sinCliente }: VentaPorLigar): string {
  const como = condicion && (condicion === 'fiada' ? 'fiada' : 'de contado');
  const datos = [
    `n.º ${numero} del ${formatearFecha(fecha)}`,
    montoDe(totalCentavos),
    como,
    sinCliente && 'sin cliente',
  ];
  return datos.filter(Boolean).join(' · ');
}

export const montoDe = (centavos: number): string => formatearMonto(centavosATexto(centavos));

export const tituloDeLaPregunta = (ventas: readonly VentaPorLigar[]): string => {
  const candidatas = ligables(ventas);
  return candidatas.length === 1
    ? `¿Es la factura de la venta n.º ${candidatas[0]!.numero}?`
    : '¿Es la factura de una venta ya anotada?';
};

/** De las ventas del día que están en cajas que el usuario no ve: cuántas, nunca cuánto. */
export function avisoDeOtrasCajas(cuantas: number): string {
  const ventas = cuantas === 1 ? '1 venta' : `${cuantas} ventas`;
  const deOtras = cuantas === 1 ? 'de una caja que usted no ve' : 'algunas de cajas que usted no ve';
  return (
    `Hay ${ventas} de ese día sin factura, ${deOtras}. Si esta factura las cubre, no la registre: ` +
    'pida que lo haga alguien que vea esas cajas.'
  );
}

const elegidasDe = (ventas: readonly VentaPorLigar[], ids: readonly string[]): VentaPorLigar[] =>
  ventas.filter((venta) => ids.includes(venta.ventaId));

export const sumaElegida = (ventas: readonly VentaPorLigar[], ids: readonly string[]): number =>
  elegidasDe(ventas, ids).reduce((suma, venta) => suma + venta.totalCentavos, 0);

/** Una factura cubre solo ventas fiadas o solo de contado. */
export const mezclaFiadasYContado = (ventas: readonly VentaPorLigar[], ids: readonly string[]): boolean =>
  new Set(elegidasDe(ventas, ids).map((venta) => venta.condicion)).size > 1;

export const AVISO_DE_MEZCLA = 'Marcó ventas fiadas y de contado: una factura cubre solo unas u otras.';

/**
 * Por qué esta venta no puede ir en la misma factura que las ya marcadas, o `null`: las mismas reglas con que el
 * servidor rechaza el grupo, para no dejar marcar lo que va a rechazar.
 */
export function razonParaNoJuntar(
  ventas: readonly VentaPorLigar[],
  ids: readonly string[],
  venta: VentaPorLigar,
): string | null {
  const otras = elegidasDe(ventas, ids).filter((otra) => otra.ventaId !== venta.ventaId);
  if (ids.includes(venta.ventaId) || otras.length === 0) return null;
  if (venta.sinCliente) return 'no tiene cliente, y una venta sin cliente va sola en su factura';
  if (otras.some((otra) => otra.sinCliente)) return 'marcó una venta sin cliente, que va sola en su factura';
  if (otras.some((otra) => otra.cajaId !== venta.cajaId)) return 'es de otra caja que las marcadas';
  if (otras.some((otra) => otra.condicion !== venta.condicion)) {
    return 'una factura cubre solo ventas fiadas o solo de contado';
  }
  return null;
}

/** «Ligar» se activa cuando lo elegido suma exactamente la factura. */
export const cuadra = (ventas: readonly VentaPorLigar[], ids: readonly string[], totalCentavos: number): boolean =>
  ids.length > 0 && sumaElegida(ventas, ids) === totalCentavos;

const mesDe = (fecha: string): string => fecha.slice(0, 7);

/** Lo que hay que saber del mes del impuesto de las ventas elegidas frente al de la factura. */
export type MesDeLasVentas = { clase: 'elegir'; entrega: string; factura: string } | { clase: 'varios' } | null;

export function mesDeLasVentas(
  ventas: readonly VentaPorLigar[],
  ids: readonly string[],
  fechaDeLaFactura: string,
): MesDeLasVentas {
  const meses = [...new Set(elegidasDe(ventas, ids).map((venta) => mesDe(venta.fecha)))];
  const factura = mesDe(fechaDeLaFactura);
  if (!meses.some((mes) => mes < factura)) return null;
  return meses.length > 1 ? { clase: 'varios' } : { clase: 'elegir', entrega: meses[0]!, factura };
}

export const nombreDelMes = (mes: string): string => formatearMes(`${mes}-01`);

export interface LoElegido {
  ids: readonly string[];
  mes: EleccionDeMes;
  motivo: string;
  /** El sistema no propuso el mes (hay servicios): se elige, y dejar el de la factura no pide motivo. */
  hayQueElegir: boolean;
  /** Alguna es de una caja que el usuario no ve: el mes de la factura pide motivo, lleve lo que lleve. */
  deOtraCaja?: boolean;
}

/** De una caja que no se ve, el servidor no dice la condición. */
export const hayDeOtraCaja = (ventas: readonly VentaPorLigar[], ids: readonly string[]): boolean =>
  ventas.some((venta) => ids.includes(venta.ventaId) && venta.condicion === null);

export const mesDeLaFacturaPideMotivo = ({ mes, hayQueElegir, deOtraCaja }: Omit<LoElegido, 'ids' | 'motivo'>) =>
  mes === 'factura' && (!hayQueElegir || deOtraCaja === true);

/** Lo que falta para poder ligar, o `null`. */
export function faltaParaLigar(elegido: LoElegido, meses: MesDeLasVentas): string | null {
  const { ids, mes, motivo } = elegido;
  if (ids.length === 0) return 'Elija la venta.';
  if (meses?.clase !== 'elegir') return null;
  if (!mes) return 'Elija el mes del IVA y del ISR.';
  return mesDeLaFacturaPideMotivo(elegido) && !motivo.trim() ? 'Escriba por qué queda en el mes de la factura.' : null;
}

export function respuestaDeSi({ ids, mes, motivo }: LoElegido, meses: MesDeLasVentas): RespuestaSobreLasVentas {
  const respuesta: RespuestaSobreLasVentas = { ventasAnotadas: [...ids] };
  if (meses?.clase !== 'elegir' || !mes || mes === 'corresponde') return respuesta;
  respuesta.fechaDelImpuesto = `${meses[mes]}-01`;
  if (mes === 'factura' && motivo.trim()) respuesta.motivoDelImpuesto = motivo.trim();
  return respuesta;
}
