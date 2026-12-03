import { NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type { FormaDeCobro, MedioDeCobro } from '../../servicios/tipos-de-cobros';

/** Qué tiene el usuario y la empresa para cobrar; solo decide qué se ofrece: el servidor valida siempre. */
export interface EntornoDelCobro {
  bancosActivo: boolean;
  puedeCobrarDirecto: boolean;
  /** Hay forma de conseguir la autorización de una segunda persona (VCJ-3b); sin ella, sobre el tope el servidor rechaza. */
  hayAutorizacionDeCaja?: boolean;
}

export interface OpcionDeForma {
  valor: FormaDeCobro;
  texto: string;
}

/**
 * Las formas que se ofrecen: el depósito solo con Bancos, el cobro directo solo con su permiso y cuando exista cómo obtener la autorización de la segunda persona, y «solo retenciones»
 * siempre. Ligar un depósito que ya está en Bancos se suma cuando el servidor dé la lista de notas por ligar.
 */
export function formasDisponibles({
  bancosActivo,
  puedeCobrarDirecto,
  hayAutorizacionDeCaja = false,
}: EntornoDelCobro): OpcionDeForma[] {
  const formas: FormaDeCobro[] = [];
  if (bancosActivo) formas.push('deposito');
  if (puedeCobrarDirecto && hayAutorizacionDeCaja) formas.push('directo');
  formas.push('solo_retenciones');
  return formas.map((valor) => ({ valor, texto: NOMBRES_DE_FORMA[valor] }));
}

const MEDIOS_POR_FORMA: Record<FormaDeCobro, MedioDeCobro[]> = {
  deposito: ['efectivo', 'cheque', 'transferencia'],
  nota_ligada: ['efectivo', 'cheque', 'transferencia'],
  directo: ['efectivo', 'cheque', 'transferencia', 'tarjeta'],
  solo_retenciones: [],
};

/** Los medios que ofrece cada forma, por nombre; si el servidor no admite uno en esta empresa, lo dice al registrar. */
export const mediosDeLaForma = (forma: FormaDeCobro): { valor: MedioDeCobro; texto: string }[] =>
  MEDIOS_POR_FORMA[forma]
    .map((valor) => ({ valor, texto: NOMBRES_DE_MEDIO[valor] }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** La forma con que se abre la pantalla: la primera que se ofrece. */
export const formaInicial = (entorno: EntornoDelCobro): FormaDeCobro => formasDisponibles(entorno)[0]!.valor;
