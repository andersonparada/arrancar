/** Con qué se regresó el dinero de una venta sin caja que se anula: preguntas y respuestas. Sin Vue. */
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DatosParaAnularVenta, ParteDeDevolucion } from '../servicios/ventas.api';

type Pago = DatosParaAnularVenta['pagos'][number];
export type MedioDeRegreso = ParteDeDevolucion['devueltoCon'];

export interface PreguntaDeRegreso {
  clave: string;
  titulo: string;
  pagos: Pago[];
  /** Lo que se propone: lo mismo con que entró. */
  propuesta: MedioDeRegreso;
}

export interface RespuestaDeRegreso {
  devueltoCon: MedioDeRegreso;
  referencia: string;
}

const NOMBRES: Record<MedioDeRegreso, string> = {
  efectivo: 'Efectivo',
  mismo_cheque: 'Su mismo cheque',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  cheque_de_la_empresa: 'Cheque de la empresa',
  otro: 'Otro',
  no_se_cobro: 'No se cobró',
};

const POR_OTRO_MEDIO: MedioDeRegreso[] = ['transferencia', 'tarjeta', 'cheque_de_la_empresa', 'otro'];
export const pideReferencia = (medio: MedioDeRegreso) => POR_OTRO_MEDIO.includes(medio);

const propuestaDe = (pago: Pago, conBancos: boolean): MedioDeRegreso => {
  if (pago.esCheque) return 'mismo_cheque';
  return pago.esEfectivo || conBancos ? 'efectivo' : 'transferencia';
};

const total = (pagos: Pago[]) => formatearMonto(String(pagos.reduce((suma, p) => suma + Number(p.monto), 0)));

const nombreDelCheque = (pago: Pago) =>
  `Cheque ${[pago.referencia, pago.bancoDelCheque].filter(Boolean).join(', ')} por ${formatearMonto(pago.monto)}`;

/** Lo pagado en efectivo se pregunta junto; los cheques y los demás, uno por uno. */
export function preguntasDeRegreso({ pagos, conBancos }: DatosParaAnularVenta): PreguntaDeRegreso[] {
  const efectivo = pagos.filter((p) => p.esEfectivo);
  const sueltos = pagos.filter((p) => !p.esEfectivo);
  const juntos = efectivo.length
    ? [{ clave: 'efectivo', titulo: `Efectivo ${total(efectivo)}`, pagos: efectivo, propuesta: 'efectivo' as const }]
    : [];
  return [
    ...juntos,
    ...sueltos.map((pago) => ({
      clave: pago.pagoId,
      titulo: pago.esCheque ? nombreDelCheque(pago) : `${pago.medio} ${formatearMonto(pago.monto)}`,
      pagos: [pago],
      propuesta: propuestaDe(pago, conBancos),
    })),
  ];
}

export function opcionesDeRegreso({ pagos }: PreguntaDeRegreso, conBancos: boolean) {
  const conCheque = pagos.every((pago) => pago.esCheque);
  const medios: MedioDeRegreso[] = [
    'efectivo',
    ...(conCheque ? (['mismo_cheque'] as const) : []),
    ...(conBancos ? [] : POR_OTRO_MEDIO),
    'no_se_cobro',
  ];
  return medios.map((valor) => ({ valor, texto: NOMBRES[valor] }));
}

export function respuestasPropuestas(preguntas: PreguntaDeRegreso[]): Record<string, RespuestaDeRegreso> {
  return Object.fromEntries(preguntas.map((p) => [p.clave, { devueltoCon: p.propuesta, referencia: '' }]));
}

export function partesDeLaDevolucion(
  preguntas: PreguntaDeRegreso[],
  respuestas: Record<string, RespuestaDeRegreso>,
): ParteDeDevolucion[] {
  return preguntas.flatMap(({ clave, pagos, propuesta }) => {
    const { devueltoCon = propuesta, referencia = '' } = respuestas[clave] ?? {};
    const con = pideReferencia(devueltoCon) ? { referencia: referencia.trim() || null } : {};
    return pagos.map((pago) => ({ pagoId: pago.pagoId, devueltoCon, ...con }));
  });
}

const sinCobrar = (preguntas: PreguntaDeRegreso[], partes: ParteDeDevolucion[]) => {
  const ids = new Set(partes.filter((p) => p.devueltoCon === 'no_se_cobro').map((p) => p.pagoId));
  return preguntas.flatMap((p) => p.pagos).filter((pago) => ids.has(pago.pagoId));
};

/** Si todo se contesta «No se cobró», nadie recibió dinero de vuelta. */
export const pideQuienRecibio = (partes: ParteDeDevolucion[]) => partes.some((p) => p.devueltoCon !== 'no_se_cobro');

/**
 * Lo que se lee antes de la contraseña cuando se declara que no se cobró. Si es efectivo y el guardado no alcanza, quizá
 * sí entró y ya se depositó.
 */
export function avisoDeNoSeCobro(
  preguntas: PreguntaDeRegreso[],
  partes: ParteDeDevolucion[],
  efectivoNoAlcanza = false,
): string | null {
  const pagos = sinCobrar(preguntas, partes);
  if (!pagos.length) return null;
  const aviso = `Se declara que este dinero nunca entró: ${total(pagos)}.`;
  return efectivoNoAlcanza && pagos.some((pago) => pago.esEfectivo) ? `${aviso} Quizá ya se depositó.` : aviso;
}
