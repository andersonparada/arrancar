import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { NOMBRES_DE_ESTADO, NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type {
  CobroResumen,
  ConsultaDeCobros,
  EstadoDeCobro,
  FormaDeCobroGuardado,
  MedioDeCobro,
} from '../../servicios/tipos-de-cobros';

export const COBROS_POR_PAGINA = 50;

/** Lo que se escoge en la lista; el texto vacío es «todos». */
export interface FiltrosDeCobros {
  clienteId: string;
  forma: FormaDeCobroGuardado | '';
  medio: MedioDeCobro | '';
  estado: EstadoDeCobro | '';
  desde: string;
  hasta: string;
}

export const filtrosInicialesDeCobros = (): FiltrosDeCobros => ({
  clienteId: '',
  forma: '',
  medio: '',
  estado: '',
  desde: '',
  hasta: '',
});

/** Lo que se manda al servidor: nada de lo que quedó en «todos». */
export function consultaDeCobros(filtros: FiltrosDeCobros, pagina: number): ConsultaDeCobros {
  const consulta: ConsultaDeCobros = { pagina, limite: COBROS_POR_PAGINA };
  if (filtros.clienteId) consulta.clienteId = filtros.clienteId;
  if (filtros.forma) consulta.forma = filtros.forma;
  if (filtros.medio) consulta.medio = filtros.medio;
  if (filtros.estado) consulta.estado = filtros.estado;
  if (filtros.desde) consulta.desde = filtros.desde;
  if (filtros.hasta) consulta.hasta = filtros.hasta;
  return consulta;
}

export const cantidadDeFiltrosDeCobros = (filtros: FiltrosDeCobros): number =>
  Object.values(filtros).filter((valor) => valor !== '').length;

export const paginasDeCobros = (total: number): number => Math.max(1, Math.ceil(total / COBROS_POR_PAGINA));

const OPCION_TODOS = (texto: string) => ({ valor: '', texto });

export const OPCIONES_DE_FORMA_EN_LISTA = [
  OPCION_TODOS('Todas las formas'),
  ...(Object.keys(NOMBRES_DE_FORMA) as FormaDeCobroGuardado[])
    .map((valor) => ({ valor, texto: NOMBRES_DE_FORMA[valor] }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
];

export const OPCIONES_DE_MEDIO_EN_LISTA = [
  OPCION_TODOS('Todos los medios'),
  ...(Object.keys(NOMBRES_DE_MEDIO) as MedioDeCobro[]).map((valor) => ({ valor, texto: NOMBRES_DE_MEDIO[valor] })),
];

export const OPCIONES_DE_ESTADO_EN_LISTA = [
  OPCION_TODOS('Todos los estados'),
  ...(Object.keys(NOMBRES_DE_ESTADO) as EstadoDeCobro[]).map((valor) => ({ valor, texto: NOMBRES_DE_ESTADO[valor] })),
];

/** Lo de la carga inicial no se entrega a nadie y en una compensación no entra dinero: no tienen recibo. */
const TITULOS_SIN_RECIBO: Partial<Record<FormaDeCobroGuardado, string>> = {
  saldo_inicial: 'Saldo a favor inicial',
  cuenta_de_apertura: 'Cuenta de apertura',
  compensacion: 'Compensación',
};

export const tieneRecibo = ({ forma }: Pick<CobroResumen, 'forma'>): boolean => !(forma in TITULOS_SIN_RECIBO);

/**
 * El título de la tarjeta de un cobro: su número de recibo, o el correlativo si aún no lo tiene. El de una compensación
 * lleva el número de la compensación, que es su referencia.
 */
export const tituloDelCobro = (
  cobro: Pick<CobroResumen, 'numero' | 'numeroImpreso'> & { forma?: FormaDeCobroGuardado; referencia?: string | null },
): string => {
  const propio = cobro.forma === 'compensacion' ? cobro.referencia : null;
  const titulo = (cobro.forma && TITULOS_SIN_RECIBO[cobro.forma]) || 'Recibo';
  return `${titulo} ${propio ?? cobro.numeroImpreso ?? cobro.numero}`;
};

/** El medio con su referencia, p. ej. «Cheque 4521». */
export function textoDelMedioConReferencia(cobro: Pick<CobroResumen, 'medio' | 'referencia'>): string {
  if (!cobro.medio) return 'Sin dinero';
  const medio = NOMBRES_DE_MEDIO[cobro.medio];
  return cobro.referencia ? `${medio} ${cobro.referencia}` : medio;
}

/** Los datos de la tarjeta de un cobro en la lista. */
export function detallesDelCobro(cobro: CobroResumen): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Cliente', valor: cobro.clienteNombre },
    { etiqueta: 'Fecha', valor: formatearFecha(cobro.fecha) },
    { etiqueta: 'Monto', valor: formatearMonto(cobro.monto) },
    { etiqueta: 'Forma', valor: NOMBRES_DE_FORMA[cobro.forma] },
    { etiqueta: 'Medio', valor: textoDelMedioConReferencia(cobro) },
  ];
  if ((aCentavos(cobro.retenido) ?? 0) > 0)
    detalles.push({ etiqueta: 'Retenciones', valor: formatearMonto(cobro.retenido) });
  if ((aCentavos(cobro.saldoAFavor) ?? 0) > 0) {
    detalles.push({ etiqueta: 'Queda a favor', valor: formatearMonto(cobro.saldoAFavor) });
  }
  if (cobro.rechazo) {
    const { fecha, motivo } = cobro.rechazo;
    detalles.push({ etiqueta: 'Rechazado', valor: `${formatearFecha(fecha)}: ${motivo}` });
  }
  return detalles;
}

/** El efectivo cobrado directo que todavía no se deposita (§24.8-E). */
export const estaPorDepositar = (
  cobro: Pick<CobroResumen, 'forma' | 'medio' | 'estado' | 'depositoDeEfectivoId'>,
): boolean =>
  cobro.forma === 'directo' &&
  cobro.medio === 'efectivo' &&
  cobro.estado === 'vigente' &&
  cobro.depositoDeEfectivoId === null;

/** La marca de la tarjeta: solo lo que no es normal (anulado, rechazado, por depositar, anticipo). */
export function marcaDelCobro(
  cobro: Pick<CobroResumen, 'forma' | 'medio' | 'estado' | 'anticipo' | 'depositoDeEfectivoId'>,
): string | undefined {
  if (cobro.estado !== 'vigente') return NOMBRES_DE_ESTADO[cobro.estado];
  if (estaPorDepositar(cobro)) return 'Por depositar';
  return cobro.anticipo ? 'Anticipo' : undefined;
}
