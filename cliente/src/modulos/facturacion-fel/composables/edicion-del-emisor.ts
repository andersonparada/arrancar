/** La lógica de los datos del emisor y sus resoluciones, sin Vue. */
import type { ClaseDeResolucion, NuevaResolucion, Resolucion } from '../servicios/emisor.api';

export const TEXTOS_DE_CLASE: Record<ClaseDeResolucion, string> = {
  pago_directo_isr: 'Pago directo del ISR',
  exencion_de_isr: 'Exención del ISR',
};

export const OPCIONES_DE_CLASE = Object.entries(TEXTOS_DE_CLASE).map(([valor, texto]) => ({
  valor: valor as ClaseDeResolucion,
  texto,
}));

export const nuevaResolucion = (): NuevaResolucion => ({
  clase: 'pago_directo_isr',
  numero: '',
  fecha: '',
  vigenteDesde: '',
  vigenteHasta: '',
});

/** `dia` es la fecha de hoy (`AAAA-MM-DD`). */
export function situacionDe({ vigenteDesde, vigenteHasta }: Resolucion, dia: string): 'Vigente' | 'Futura' | 'Vencida' {
  if (vigenteDesde > dia) return 'Futura';
  return vigenteHasta && vigenteHasta < dia ? 'Vencida' : 'Vigente';
}
