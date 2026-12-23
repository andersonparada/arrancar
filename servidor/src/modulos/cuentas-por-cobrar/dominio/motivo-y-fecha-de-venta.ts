import { FechaDeVentaInvalida, MotivoDeControlObligatorio, VentaInvalida } from './errores-de-ventas.js';

/**
 * Los motivos que una venta de control admite por ahora. `pedido_sin_entrega` es solo de un pedido; `fel_externa`
 * espera a la transcripción del DTE y `consolidar_al_cierre` a conocer el régimen del mes.
 */
export const MOTIVOS_ADMITIDOS = ['contingencia', 'pendiente_de_fel', 'otro', 'pedido_sin_entrega'] as const;
export type MotivoAdmitido = (typeof MOTIVOS_ADMITIDOS)[number];

const LARGO_MAXIMO_DEL_TEXTO = 200;

export interface MotivoDeControlPedido {
  motivo: MotivoAdmitido | null;
  texto: string | null;
}

function exigirQueValgaParaLaEntrega(motivo: MotivoAdmitido | null, entrega: 'entregada' | 'pendiente'): void {
  if (motivo === 'pedido_sin_entrega' && entrega !== 'pendiente') {
    throw new VentaInvalida('«Pedido sin entrega» es solo de un pedido que todavía no se entrega.');
  }
}

function detalleDeOtro(escrito: string | null): string {
  const texto = escrito?.trim() ?? '';
  if (!texto || texto.length > LARGO_MAXIMO_DEL_TEXTO) {
    throw new VentaInvalida(`Con el motivo «otro» escriba el detalle (hasta ${LARGO_MAXIMO_DEL_TEXTO} caracteres).`);
  }
  return texto;
}

/**
 * En una empresa inscrita, cada venta de control declara su motivo y no se preselecciona ninguno (§3.8, S-27). Con
 * `otro` el texto es obligatorio; con cualquier otro, no se guarda.
 * @throws MotivoDeControlObligatorio si falta en una empresa inscrita.
 * @throws VentaInvalida si `otro` no trae su texto o este es demasiado largo.
 */
export function motivoDeControl(
  pedido: MotivoDeControlPedido,
  { inscrita, entrega = 'entregada' }: { inscrita: boolean; entrega?: 'entregada' | 'pendiente' },
): MotivoDeControlPedido {
  exigirQueValgaParaLaEntrega(pedido.motivo, entrega);
  if (!pedido.motivo) {
    if (inscrita) throw new MotivoDeControlObligatorio('Elija el motivo por el que esta venta es de control.');
    return { motivo: null, texto: null };
  }
  if (pedido.motivo !== 'otro') return { motivo: pedido.motivo, texto: null };
  return { motivo: 'otro', texto: detalleDeOtro(pedido.texto) };
}

/** La fecha de la venta y qué tipo de cambio supone respecto de hoy. */
export interface FechaDeVenta {
  fecha: string;
  retrofechada: boolean;
  /** La fecha cae en un año anterior al de hoy. */
  deAnioAnterior: boolean;
}

/**
 * Las fechas las pone el servidor (S-24): sin fecha pedida, o igual a hoy, es hoy. Una fecha anterior es una
 * retrofecha y exige permiso y motivo (lo revisa el caso de uso); una futura nunca.
 * @throws FechaDeVentaInvalida si la fecha es posterior a hoy.
 */
export function fechaDeVenta({ hoy, pedida }: { hoy: string; pedida: string | null }): FechaDeVenta {
  if (!pedida || pedida === hoy) return { fecha: hoy, retrofechada: false, deAnioAnterior: false };
  if (pedida > hoy) throw new FechaDeVentaInvalida('Una venta no puede llevar una fecha futura.');
  return { fecha: pedida, retrofechada: true, deAnioAnterior: pedida.slice(0, 4) < hoy.slice(0, 4) };
}

/** El motivo de una retrofecha: 1 a 200 caracteres. */
export function motivoDeRetrofecha(texto: string | null): string {
  const motivo = texto?.trim() ?? '';
  if (!motivo || motivo.length > LARGO_MAXIMO_DEL_TEXTO) {
    throw new FechaDeVentaInvalida(
      `Registrar con otra fecha exige un motivo (hasta ${LARGO_MAXIMO_DEL_TEXTO} caracteres).`,
    );
  }
  return motivo;
}
