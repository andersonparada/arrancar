/** Lo retenido agrupado como se paga: por beneficiario y, en un embargo, además por orden. */
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { ReasignacionPorPagar, Retencion } from '../../servicios/retenciones.tipos';

export type FiltroDeRetenciones =
  'todo' | 'por_pagar' | 'en_disputa' | 'por_aclarar' | 'sin_beneficiario' | 'sin_comprobante' | 'falta_informar';

export interface GrupoDeRetencion {
  clave: string;
  titulo: string;
  referencia: string | null;
  esEmbargo: boolean;
  descuentoId: string;
  lineas: Retencion[];
  /** Lo que pasó de otras órdenes a esta y falta pagarle. */
  traslados: ReasignacionPorPagar[];
  retenido: string | null;
  pagado: string | null;
  enDisputa: string | null;
  sePuedePagar: string | null;
  urgente: boolean;
  vencido: boolean;
  alimentosEnCero: boolean;
}

export const esDeEmbargo = ({ clase }: Pick<Retencion, 'clase'>): boolean => clase.startsWith('embargo');

/** Suma en centavos; si alguna cifra no se ve, el total tampoco. */
export function sumar(montos: readonly (string | null)[]): string | null {
  if (montos.some((monto) => monto === null)) return null;
  return centavosATexto(montos.reduce((suma, monto) => suma + (aCentavos(monto!) ?? 0), 0));
}

/** Sin `planilla.montos.ver` las cifras llegan en nulo: tampoco se puede pagar. */
export const veLosMontos = ({ retenido }: { retenido: string | null }): boolean => retenido !== null;

/** Lo que hoy quien mira puede pagar de una línea: la parte libre y la liberada; sin ver montos no consta. */
export const pagableDe = (linea: Retencion): (string | null)[] => {
  if (!veLosMontos(linea)) return [null];
  const { sinDisputa, liberada } = linea;
  return [sinDisputa.puedePagar ? sinDisputa.monto : '0', liberada.puedePagar ? liberada.monto : '0'];
};

export const sePuedePagar = (linea: Retencion): boolean => linea.sinDisputa.puedePagar || linea.liberada.puedePagar;

/** Algo de la línea sigue sin poder salir; sin ver montos, lo dicen los frenos que manda el servidor. */
export const estaFrenada = ({ frenado, frenos }: Retencion): boolean =>
  frenado === null ? frenos.length > 0 : Number(frenado) > 0;

export const claveDe = (linea: Retencion): string =>
  esDeEmbargo(linea) ? `orden:${linea.descuentoId}` : `tercero:${linea.beneficiario.id ?? linea.descuentoId}`;

type Cabecera = Pick<Retencion, 'descuentoId' | 'clase' | 'referencia' | 'beneficiario'>;

function grupoDe(clave: string, lineas: Retencion[], traslados: ReasignacionPorPagar[]): GrupoDeRetencion {
  const primera: Cabecera = lineas[0] ?? traslados[0]!;
  return {
    ...{ clave, lineas, traslados, descuentoId: primera.descuentoId, esEmbargo: esDeEmbargo(primera) },
    titulo: primera.beneficiario.nombre ?? 'Sin beneficiario',
    referencia: primera.referencia,
    retenido: sumar(lineas.map(({ retenido }) => retenido)),
    pagado: sumar(lineas.map(({ pagado }) => pagado)),
    enDisputa: sumar(lineas.map(({ frenado }) => frenado)),
    sePuedePagar: sumar(lineas.flatMap(pagableDe)),
    urgente: lineas.some(({ urgente }) => urgente),
    vencido: lineas.some(({ vencido }) => vencido),
    alimentosEnCero: lineas.some(({ alimentosEnCero }) => alimentosEnCero),
  };
}

/** Respeta el orden en que llegan: primero lo urgente y lo más antiguo. */
export function agrupar(
  lineas: readonly Retencion[],
  traslados: readonly ReasignacionPorPagar[] = [],
): GrupoDeRetencion[] {
  const porClave = new Map<string, { lineas: Retencion[]; traslados: ReasignacionPorPagar[] }>();
  const grupo = (clave: string) => {
    const suyo = porClave.get(clave) ?? { lineas: [], traslados: [] };
    porClave.set(clave, suyo);
    return suyo;
  };
  for (const linea of lineas) grupo(claveDe(linea)).lineas.push(linea);
  for (const traslado of traslados) grupo(`orden:${traslado.descuentoId}`).traslados.push(traslado);
  return [...porClave].map(([clave, suyo]) => grupoDe(clave, suyo.lineas, suyo.traslados));
}

const CUMPLE: Partial<Record<FiltroDeRetenciones, (linea: Retencion) => boolean>> = {
  todo: () => true,
  por_pagar: sePuedePagar,
  en_disputa: estaFrenada,
  por_aclarar: ({ situacion }) => situacion !== null,
  sin_beneficiario: ({ beneficiario }) => beneficiario.id === null,
};

export const filtrarLineas = (lineas: readonly Retencion[], filtro: FiltroDeRetenciones): Retencion[] =>
  lineas.filter(CUMPLE[filtro] ?? (() => false));
