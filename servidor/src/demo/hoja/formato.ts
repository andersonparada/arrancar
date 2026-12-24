/** Cómo se escriben las cifras y las fechas en la hoja de la reunión. */
import { deCentavos } from '../../modulos/core/compartido/dominio/centavos.js';

/** `Q8,193.76` desde centavos; lo que no se pudo leer dice «sin dato», nunca `Q0.00`. */
export function quetzales(centavos: number | null): string {
  if (centavos === null) return 'sin dato';
  const [enteros, decimales] = deCentavos(Math.abs(centavos)).split('.');
  const signo = centavos < 0 ? '-' : '';
  return `${signo}Q${enteros!.replace(/\B(?=(\d{3})+$)/g, ',')}.${decimales}`;
}

/** `dd/mm/aaaa` desde `AAAA-MM-DD`. */
export const fechaCorta = (fecha: string): string => fecha.split('-').reverse().join('/');

const MESES = [
  ...['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio'],
  ...['julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
];

/** `diciembre de 2026` desde `AAAA-MM`. */
export const nombreDelMes = (mes: string): string => `${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`;
