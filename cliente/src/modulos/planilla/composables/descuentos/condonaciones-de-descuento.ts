import { formatearFecha, formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Condonacion, Descuento } from '../../servicios/descuentos.tipos';

/** Una condonación como la muestra la lista de movimientos. */
export interface FilaDeCondonacion {
  id: string;
  estado: 'vigente' | 'anulado';
  motivo: string;
  fechaDeAnulacion?: string | null;
  motivoDeAnulacion?: string | null;
  condonacion: Condonacion;
}

const CON_SALDO_CONDONABLE: Descuento['clase'][] = ['anticipo', 'deuda_con_el_patrono'];

/** Solo lo que la persona le debe a la empresa puede tener saldo perdonado. */
export const verCondonacionesDe = (descuento: Descuento): boolean =>
  CON_SALDO_CONDONABLE.includes(descuento.clase) && descuento.estado !== 'por_pagar' && !descuento.anuladoPorError;

/** Por qué, quién y a qué hora se anuló. */
function anulacionDe({ anulacion }: Condonacion) {
  if (!anulacion) return {};
  const quien = anulacion.por ? `la anuló ${anulacion.por}` : 'anulada';
  return {
    fechaDeAnulacion: anulacion.fecha,
    motivoDeAnulacion: `${anulacion.motivo} (${quien} el ${formatearFechaHora(anulacion.en)})`,
  };
}

export const filasDeCondonaciones = (lista: Condonacion[]): FilaDeCondonacion[] =>
  lista.map((condonacion) => ({
    id: condonacion.id,
    estado: condonacion.estado === 'anulada' ? 'anulado' : 'vigente',
    motivo: condonacion.motivo,
    ...anulacionDe(condonacion),
    condonacion,
  }));

const ORIGENES: Record<Condonacion['origen'], string> = {
  terminar: 'al terminar el descuento',
  anular: 'al anular el descuento',
  corregir: 'al bajar el monto total',
};

export function textoDeCondonacion({ condonacion }: FilaDeCondonacion): string {
  const monto = condonacion.monto === null ? 'saldo desconocido' : formatearMonto(condonacion.monto);
  return `${formatearFecha(condonacion.fecha)} · ${monto} · ${ORIGENES[condonacion.origen]}`;
}

export const AVISO_AL_ANULAR_CONDONACION =
  'Solo si se registró por error. La deuda se reabre con su plan y se retira de la planilla lo que se iba a agregar. Si una planilla aprobada ya lo tomó, primero hay que anularla.';

/** Lo que se confirma antes de anular una condonación. */
export function resumenDeAnulacionDeCondonacion(fila: FilaDeCondonacion, persona: string): string {
  const monto = fila.condonacion.monto === null ? 'el saldo perdonado' : formatearMonto(fila.condonacion.monto);
  const partes = [
    `Se anula la condonación de ${monto} a ${persona}: vuelve a deber ese dinero y se le seguirá descontando.`,
    'Cobrar algo que ya se perdonó por escrito se puede impugnar.',
  ];
  if (fila.condonacion.tratamiento === 'solo_avisar') {
    partes.push('Si su contador hizo una partida a mano por esta condonación, hay que reversarla.');
  }
  return partes.join(' ');
}
