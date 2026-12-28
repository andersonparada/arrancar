import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { TextoDeAviso } from './avisos-de-embargos';

const revisar = (texto: string): TextoDeAviso => ({ texto, gravedad: 'revisar' });
const informativo = (texto: string): TextoDeAviso => ({ texto, gravedad: 'informativo' });

/** Los avisos de la planilla de Bono 14, dichos como para quien la prepara, con qué hacer. */
export const TEXTOS_DE_PRESTACION: Record<string, TextoDeAviso> = {
  sin_prueba_del_periodo: revisar(
    'Aquí no hay recibos ni saldo inicial de este período. Confirme que no se le pagó por fuera; si ya se le pagó algo, anótelo en Saldos iniciales.',
  ),
  falta_ordinario_del_saldo: revisar(
    'Falta lo que ganó en parte del período: aquí no hay recibos de ese tiempo. Anótelo en Saldos iniciales para que no se le pague de menos.',
  ),
  recibos_no_cubren_el_comienzo: revisar(
    'Aquí no está lo que se le pagó al comienzo del período. Confirme que no se le pagó este Bono 14 por fuera.',
  ),
  ordinaria_sin_aprobar: revisar(
    'Le falta una planilla ordinaria aprobada de parte del período. Apruébela primero para que cuente lo que ganó.',
  ),
  dias_suspendidos_sin_declarar: revisar(
    'Nadie ha dicho cuántos días estuvo suspendido. Anótelos en Saldos iniciales, aunque sean cero.',
  ),
  permiso_sin_goce_en_el_periodo: revisar('Tuvo permiso sin goce de sueldo en el período: revise la cifra.'),
  calculado_con_datos_disponibles: informativo(
    'Se calculó con lo que hay. Lo que falte se paga después, en otra planilla del mismo período.',
  ),
  pago_atrasado: revisar('El plazo de la ley para pagar el Bono 14 (15 de julio) ya pasó: páguelo cuanto antes.'),
};

/** El aviso de lo que falta, con las fechas de su `detalle` (`AAAA-MM-DD/AAAA-MM-DD`). */
export function textoDeLaParteQueFalta(codigo: string, detalle: string | null | undefined): string | null {
  if (codigo !== 'falta_ordinario_del_saldo' || !detalle) return null;
  const [desde, hasta] = detalle.split('/');
  if (!desde || !hasta) return null;
  return `Falta lo que ganó del ${formatearFecha(desde)} al ${formatearFecha(hasta)}: aquí no hay recibos de ese tiempo. Anótelo en Saldos iniciales para que no se le pague de menos.`;
}
