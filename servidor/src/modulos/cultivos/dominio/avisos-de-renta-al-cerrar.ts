import type { SituacionDelProducto } from './producto-de-la-renta.js';
import type { EstadoDelArticulo } from './reglas-de-articulo-de-renta.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';
import { normalizarTexto } from './unidad-de-renta.js';

/** Lo que se sabe de la renta de un contrato al cerrar el ciclo, para decirlo sin precios ni montos. */
export interface HechosDeLaRenta {
  arrendante: string;
  numeroDeContrato: number;
  /** `devengado`: ya tiene renta en el ciclo y manda el artículo de la última. */
  situacion: SituacionDelProducto | 'devengado';
  estado: EstadoDelArticulo;
  /** El nombre del artículo del contrato; nulo si no tiene. */
  articuloPactado: string | null;
  /** El producto como lo dice el contrato. */
  textoDelContrato: string | null;
  usado: string;
  /** Lo devengado es de un producto que el ciclo no cosechó. */
  usadoSinCosecha: boolean;
  unidad: string;
  porcentaje: string;
  cosechado: string;
  tope: string;
  faltaEnDiezmilesimas: bigint;
  /** Los nombres de los demás productos cosechados. */
  otros: string[];
}

export interface AvisoDeRentaAlCerrar {
  codigo:
    | 'renta_por_debajo_de_la_cosecha'
    | 'articulo_de_renta_distinto'
    | 'renta_sin_articulo_en_el_contrato'
    | 'renta_en_cero_por_varios_productos'
    | 'renta_devengada_de_otro_producto';
  mensaje: string;
}

export interface ComoSeCierra {
  /** Con `a_la_cosecha` el cierre no devenga: no hay nada que confirmar. */
  topeDuro: boolean;
  /** Quien cierra confirmó que ese producto es el que se entrega. */
  confirmado: boolean;
  bajadaACero: boolean;
}

/** `12.5000` como `12.5` y `20.00` como `20`. */
export const sinCeros = (cantidad: string): string =>
  cantidad.includes('.') ? cantidad.replace(/\.?0+$/, '') : cantidad;

/** `frijol, ayote y maíz`. */
export const enLista = (nombres: readonly string[], conjuncion = 'y'): string =>
  nombres.length < 2 ? nombres.join('') : `${nombres.slice(0, -1).join(', ')} ${conjuncion} ${nombres.at(-1)}`;

export const rotuloDeContrato = ({ arrendante, numeroDeContrato }: HechosDeLaRenta): string =>
  `${arrendante}, contrato ${numeroDeContrato}: `;

const dice = ({ textoDelContrato }: HechosDeLaRenta): string =>
  textoDelContrato === null ? '' : ` (dice «${textoDelContrato}»)`;

const loQueToca = ({ porcentaje, usado, tope, unidad }: HechosDeLaRenta): string =>
  `El ${sinCeros(porcentaje)} % de ${usado} son ${sinCeros(tope)} ${unidad}`;

const porResolver = ({ situacion, estado }: HechosDeLaRenta): boolean =>
  (situacion === 'otro_del_pactado' || situacion === 'sin_articulo') &&
  (estado === 'por_confirmar' || estado === 'bloqueado');

function bloqueado(hechos: HechosDeLaRenta, topeDuro: boolean): string {
  const conArticulo = hechos.situacion === 'otro_del_pactado';
  const motivo = conArticulo
    ? `paga ${hechos.articuloPactado}, este ciclo no lo cosechó y la empresa no permite otro producto`
    : 'no tiene artículo, su última renta fue de otro producto y la empresa no permite cambiarlo';
  if (topeDuro) return `${motivo}: revise si falta anotar esta renta.`;
  const salida = conArticulo ? 'Corrija' : 'Elija';
  return `${motivo}. ${salida} el artículo en Parcelas o baje la renta a cero con su motivo.`;
}

function porConfirmar(hechos: HechosDeLaRenta, topeDuro: boolean): string {
  const motivo =
    hechos.situacion === 'otro_del_pactado'
      ? `paga ${hechos.articuloPactado} y este ciclo no lo cosechó`
      : `no tiene artículo${dice(hechos)} y su última renta fue de otro producto`;
  const salida = topeDuro
    ? 'revise si falta anotar esta renta.'
    : 'confirme que eso es lo que se entrega o baje la renta a cero con su motivo.';
  return `${motivo}. ${loQueToca(hechos)}: ${salida}`;
}

/** El texto del aviso y del rechazo de un producto que hay que resolver. */
export function mensajeDeArticuloPorResolver(hechos: HechosDeLaRenta, topeDuro = false): string {
  const texto = hechos.estado === 'bloqueado' ? bloqueado(hechos, topeDuro) : porConfirmar(hechos, topeDuro);
  return rotuloDeContrato(hechos) + texto;
}

const aviso = (codigo: AvisoDeRentaAlCerrar['codigo'], hechos: HechosDeLaRenta, texto: string) => ({
  codigo,
  mensaje: rotuloDeContrato(hechos) + texto,
});

function faltante(hechos: HechosDeLaRenta): AvisoDeRentaAlCerrar {
  const { usado, unidad, porcentaje, cosechado, faltaEnDiezmilesimas } = hechos;
  const falta = sinCeros(aTexto(faltaEnDiezmilesimas));
  const cuenta = `${sinCeros(porcentaje)} % de ${sinCeros(cosechado)}`;
  return aviso(
    'renta_por_debajo_de_la_cosecha',
    hechos,
    `faltan ${falta} ${unidad} de ${usado} (${cuenta}). Revise si falta anotar esta renta.`,
  );
}

/** Se dice qué producto se usó cuando el contrato no lo dice con claridad. */
function sinArticulo(hechos: HechosDeLaRenta): AvisoDeRentaAlCerrar[] {
  const { usado, textoDelContrato, otros } = hechos;
  const claro = otros.length === 0 && normalizarTexto(textoDelContrato ?? '') === normalizarTexto(usado);
  if (claro) return [];
  const texto = `no tiene artículo${dice(hechos)}. La renta se calculó sobre ${usado}.`;
  return [aviso('renta_sin_articulo_en_el_contrato', hechos, texto)];
}

/** El producto usado: distinto del pactado o elegido porque el contrato no tiene artículo. */
function avisosDelProducto(hechos: HechosDeLaRenta, { topeDuro }: ComoSeCierra): AvisoDeRentaAlCerrar[] {
  if (hechos.situacion === 'sin_articulo') return sinArticulo(hechos);
  if (hechos.situacion !== 'otro_del_pactado') return [];
  if (topeDuro) {
    const codigo = 'renta_por_debajo_de_la_cosecha';
    return hechos.faltaEnDiezmilesimas > 0n
      ? [{ codigo, mensaje: mensajeDeArticuloPorResolver({ ...hechos, estado: 'por_confirmar' }, true) }]
      : [];
  }
  const texto = `paga ${hechos.articuloPactado} y este ciclo no lo cosechó. La renta se calculó sobre ${hechos.usado}.`;
  return [aviso('articulo_de_renta_distinto', hechos, texto)];
}

function avisosDeLoResuelto(hechos: HechosDeLaRenta, cierre: ComoSeCierra): AvisoDeRentaAlCerrar[] {
  const delProducto = avisosDelProducto(hechos, cierre);
  const conFalta = cierre.topeDuro && hechos.situacion !== 'otro_del_pactado' && hechos.faltaEnDiezmilesimas > 0n;
  return conFalta ? [faltante(hechos), ...delProducto] : delProducto;
}

function deOtroProducto(hechos: HechosDeLaRenta): AvisoDeRentaAlCerrar[] {
  const { usado, otros } = hechos;
  const cual = enLista(otros, 'o');
  const texto = `ya tiene renta anotada de ${usado} y este ciclo cosechó ${enLista(otros)}. Si se paga de ${cual}, quite esa renta y anótela de ${cual} antes de cerrar.`;
  return [aviso('renta_devengada_de_otro_producto', hechos, texto)];
}

function enCeroPorVarios(hechos: HechosDeLaRenta): AvisoDeRentaAlCerrar[] {
  const pactado = hechos.articuloPactado ?? hechos.textoDelContrato ?? 'en especie';
  const texto = `paga ${pactado} y este ciclo cosechó ${enLista(hechos.otros)}. La renta quedó en cero: si debe pagarse, anótela antes de cerrar.`;
  return [aviso('renta_en_cero_por_varios_productos', hechos, texto)];
}

/** El producto por resolver: se pide, salvo que ya lo dijera la baja a cero o que se haya confirmado. */
function avisosDePorResolver(hechos: HechosDeLaRenta, cierre: ComoSeCierra): AvisoDeRentaAlCerrar[] {
  if (cierre.topeDuro) {
    const mensaje = mensajeDeArticuloPorResolver(hechos, true);
    return [{ codigo: 'renta_por_debajo_de_la_cosecha', mensaje }];
  }
  // Bajada a cero ya lo dice el aviso de la renta no devengada.
  if (cierre.bajadaACero) return [];
  if (cierre.confirmado && hechos.estado === 'por_confirmar') return avisosDeLoResuelto(hechos, cierre);
  return [{ codigo: 'articulo_de_renta_distinto', mensaje: mensajeDeArticuloPorResolver(hechos) }];
}

const devengadoDeOtro = ({ situacion, usadoSinCosecha, otros }: HechosDeLaRenta): boolean =>
  situacion === 'devengado' && usadoSinCosecha && otros.length > 0;

function avisosDeLaSituacion(hechos: HechosDeLaRenta, cierre: ComoSeCierra): AvisoDeRentaAlCerrar[] {
  if (hechos.situacion === 'varios') return enCeroPorVarios(hechos);
  if (devengadoDeOtro(hechos)) return deOtroProducto(hechos);
  return porResolver(hechos) ? avisosDePorResolver(hechos, cierre) : avisosDeLoResuelto(hechos, cierre);
}

/** Lo que se agrega al final cuando el ciclo cosechó también productos que no entran en la renta; vacío si no. */
export function otrosProductos(hechos: HechosDeLaRenta): string {
  const { situacion, otros } = hechos;
  if (otros.length === 0 || situacion === 'varios' || devengadoDeOtro(hechos)) return '';
  return ` Este ciclo también cosechó ${enLista(otros)}, que no entra en esta renta.`;
}

/** Los avisos de un contrato según su situación (`diseno-cultivos.md`, CU-5de, respuesta del 2026-12-22, P-3). */
export function avisosDeLaRenta(hechos: HechosDeLaRenta, cierre: ComoSeCierra): AvisoDeRentaAlCerrar[] {
  const avisos = avisosDeLaSituacion(hechos, cierre);
  const ultimo = avisos.at(-1);
  if (!ultimo) return [];
  return [...avisos.slice(0, -1), { ...ultimo, mensaje: ultimo.mensaje + otrosProductos(hechos) }];
}
