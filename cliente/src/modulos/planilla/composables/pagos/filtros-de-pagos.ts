import { NOMBRES_DE_ESTADO_DE_PAGO, NOMBRES_DE_ESTADO_DE_RETIRO } from './textos-de-pagos';

/** Las opciones del filtro de estado, con «Todos» primero; el resto en el orden en que ocurren. */
export function opcionesDeEstado(de: 'pago' | 'retiro'): { valor: string; texto: string }[] {
  const nombres: Record<string, string> = de === 'pago' ? NOMBRES_DE_ESTADO_DE_PAGO : NOMBRES_DE_ESTADO_DE_RETIRO;
  return [{ valor: '', texto: 'Todos' }, ...Object.entries(nombres).map(([valor, texto]) => ({ valor, texto }))];
}
