/** «¿Volvió la mercadería?» al anular una venta que descargó (o debe descargar) del inventario. */
import type { DestinoDeLaMercaderia, MercaderiaDeAnulacion, Venta } from '../servicios/ventas.api';
import type { CausaDeUnArticulo } from '../servicios/tipos-de-mercaderia';
import { CAUSAS_DE_MERMA, causasPropias, type CausasPorIngrediente } from './causas-por-ingrediente';
import { todoEsAlMomento } from './mercaderia-al-momento';

export type CausaSinDevolucion = NonNullable<DestinoDeLaMercaderia['causa']>;

export type CausaConcreta = NonNullable<DestinoDeLaMercaderia['causaConcreta']>;

export interface RespuestaDeMercaderia {
  volvio: boolean | null;
  causa: CausaSinDevolucion | null;
  causaConcreta: CausaConcreta | null;
  soporteNumero: string;
  soporte: string;
  entregadoA: string;
  /** Solo con lo hecho al momento: las causas que no son la general. */
  porIngrediente?: CausasPorIngrediente;
}

export const RESPUESTA_VACIA: RespuestaDeMercaderia = {
  volvio: null,
  causa: null,
  causaConcreta: null,
  soporteNumero: '',
  soporte: '',
  entregadoA: '',
};

/** Las causas en las que la salida por venta se reemplaza en Inventarios por otro documento. */
export type CausaQueReclasifica = 'merma' | 'salida_especial';

export interface Reclasificacion {
  causa: CausaQueReclasifica;
  causaConcreta: CausaConcreta;
  causasPorArticulo?: CausaDeUnArticulo[];
}

/** Solo una merma lleva causas por ingrediente. */
function causasDeLosIngredientes({ causa, causasPorArticulo }: MercaderiaDeAnulacion) {
  return causa === 'merma' && causasPorArticulo?.length ? { causasPorArticulo } : {};
}

/** `null` si volvió, si nunca salió o si no hay respuesta. */
export function reclasificacionDe(destino: DestinoDeLaMercaderia | null): Reclasificacion | null {
  if (!destino || destino.volvio || !destino.causaConcreta) return null;
  if (destino.causa !== 'merma' && destino.causa !== 'salida_especial') return null;
  const base = { causa: destino.causa, causaConcreta: destino.causaConcreta };
  return { ...base, ...causasDeLosIngredientes(destino) };
}

/** Las causas concretas entre las que elegir según la causa. */
export const CAUSAS_CONCRETAS: Record<CausaSinDevolucion, { valor: CausaConcreta; texto: string }[]> = {
  error_de_registro: [],
  merma: CAUSAS_DE_MERMA,
  salida_especial: [
    { valor: 'retiro_del_dueno', texto: 'Se lo llevó el dueño' },
    { valor: 'donacion', texto: 'Se regaló o fue cortesía' },
    { valor: 'muestra', texto: 'Fue muestra' },
  ],
};

/** Al elegir la causa: la merma trae su predeterminada; la salida especial no tiene. */
export const conCausa = (respuesta: RespuestaDeMercaderia, causa: CausaSinDevolucion): RespuestaDeMercaderia => ({
  ...respuesta,
  causa,
  causaConcreta: causa === 'merma' ? 'sin_causa_exceptuada' : null,
});

export const CAUSAS: { valor: CausaSinDevolucion; texto: string }[] = [
  { valor: 'error_de_registro', texto: 'Nunca salió: fue un error al registrar la venta' },
  { valor: 'merma', texto: 'Se perdió o se dañó (merma)' },
  { valor: 'salida_especial', texto: 'Se entregó sin cobrarse: retiro, regalo o muestra (salida especial)' },
];

/** Sin factura todavía, lo que no volvió se factura: el servidor no admite merma ni salida especial. */
export const causasOfrecidas = (sinCertificar: boolean) =>
  sinCertificar ? CAUSAS.filter((causa) => causa.valor === 'error_de_registro') : CAUSAS;

const conEstado = (venta: Venta, estado: Venta['lineas'][number]['estadoDeDescarga']) =>
  venta.lineas.filter((linea) => linea.estadoDeDescarga === estado);

export const lineasPorDescargar = (venta: Venta) => conEstado(venta, 'pendiente');

/** Hay que preguntar si la venta tiene mercadería descargada o por descargar. */
export const llevaMercaderia = (venta: Venta): boolean =>
  conEstado(venta, 'hecha').length + conEstado(venta, 'pendiente').length > 0;

/**
 * La causa con la que Inventarios reemplazará la salida; `null` si no hay nada que reemplazar (volvió, nunca salió o
 * la mercadería todavía estaba por descargar).
 */
export function seReclasifica(venta: Venta, respuesta: RespuestaDeMercaderia): CausaQueReclasifica | null {
  if (conEstado(venta, 'hecha').length === 0) return null;
  return reclasificacionDe(destinoPedido(venta, respuesta))?.causa ?? null;
}

/** Qué pasó con la mercadería; `null` si la venta no lleva o la respuesta está incompleta. */
export function destinoPedido(venta: Venta, respuesta: RespuestaDeMercaderia): DestinoDeLaMercaderia | null {
  const { volvio, causa, causaConcreta } = respuesta;
  if (!llevaMercaderia(venta) || volvio === null) return null;
  if (volvio) return { volvio, causa: null, causaConcreta: null };
  if (!causa) return null;
  const opciones = CAUSAS_CONCRETAS[causa];
  if (opciones.length === 0) return { volvio, causa, causaConcreta: null };
  return opciones.some((opcion) => opcion.valor === causaConcreta) ? { volvio, causa, causaConcreta } : null;
}

const limpio = (texto: string): string | null => texto.trim() || null;

function soporteDe(respuesta: RespuestaDeMercaderia, causa: CausaQueReclasifica, archivoId: string | null) {
  if (causa === 'merma') {
    const propias = causasPropias(respuesta.porIngrediente, respuesta.causaConcreta!);
    const soporte = { soporteNumero: limpio(respuesta.soporteNumero), soporteArchivoId: archivoId };
    return { ...soporte, ...(propias.length > 0 && { causasPorArticulo: propias }) };
  }
  return { soporte: limpio(respuesta.soporte), entregadoA: limpio(respuesta.entregadoA) };
}

/** Lo que se manda al anular: el destino y, si la salida se reemplaza, el soporte que corresponde a la causa. */
export function mercaderiaPedida(
  venta: Venta,
  respuesta: RespuestaDeMercaderia,
  archivoId: string | null = null,
): MercaderiaDeAnulacion | null {
  const destino = destinoPedido(venta, respuesta);
  const causa = seReclasifica(venta, respuesta);
  return destino && causa ? { ...destino, ...soporteDe(respuesta, causa, archivoId) } : destino;
}

const EFECTO_DE_LA_RECLASIFICACION: Record<CausaQueReclasifica, string> = {
  merma: 'La salida por venta se cambia por un ajuste de faltante con fecha de hoy, aprobado por quien autoriza.',
  salida_especial: 'La salida por venta se cambia por una salida especial con fecha de hoy.',
};

const loQueVuelve = (venta: Venta): string =>
  todoEsAlMomento(venta)
    ? 'Los ingredientes vuelven a la bodega.'
    : 'La mercadería vuelve a la existencia (con el mes ya cerrado, como devolución con fecha de hoy).';

function efectoEnElInventario(venta: Venta, { volvio, causa }: DestinoDeLaMercaderia): string {
  const salioAlgo = conEstado(venta, 'hecha').length > 0;
  if (!salioAlgo && (volvio || causa === 'error_de_registro'))
    return 'Nada ha salido todavía del inventario: la respuesta solo queda anotada.';
  if (volvio) return loQueVuelve(venta);
  if (causa === 'error_de_registro') return 'La salida se quita del inventario: la mercadería nunca salió.';
  if (!causa || !salioAlgo)
    return 'La causa queda anotada; no se mueve la bodega porque la mercadería todavía no había salido.';
  return EFECTO_DE_LA_RECLASIFICACION[causa];
}

/** Lo que debe saber quien pide la autorización cuando Inventarios registrará otro documento. */
export const AVISOS_DE_AUTORIZACION: Record<CausaQueReclasifica, string> = {
  merma:
    'Quien autoriza también aprueba el faltante y necesita el permiso para aprobar ajustes. Si la otra persona no lo tiene, que anule ella y autorice usted.',
  salida_especial: 'Usted o quien autoriza necesita el permiso de registrar salidas especiales de mercadería.',
};

/** Un faltante de causa exceptuada solo queda exento con número y archivo; `null` si no hay que advertir nada. */
export function avisoDeSoporte(
  respuesta: Pick<RespuestaDeMercaderia, 'causa' | 'causaConcreta' | 'soporteNumero'>,
  hayArchivo: boolean,
): string | null {
  const exceptuada = respuesta.causa === 'merma' && respuesta.causaConcreta !== 'sin_causa_exceptuada';
  if (!exceptuada || (hayArchivo && respuesta.soporteNumero.trim())) return null;
  return 'En el régimen general del IVA, sin el número y el archivo del acta o de la certificación de la denuncia ratificada, el faltante quedará marcado «Requiere factura».';
}

/** Qué va a pasar con el inventario según lo respondido; `null` si todavía no se sabe. */
export function resumenDeMercaderia(venta: Venta, respuesta: RespuestaDeMercaderia): string | null {
  const destino = destinoPedido(venta, respuesta);
  if (!destino) return null;
  const pendiente = lineasPorDescargar(venta).length > 0 ? ' Lo que estaba por descargar ya no se descargará.' : '';
  return `${efectoEnElInventario(venta, destino)}${pendiente}`;
}
