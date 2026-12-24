import { esDpiValido } from '../modulos/core/compartido/dominio/objetos-valor/dpi.js';
import { esNitValido, Nit } from '../modulos/core/compartido/dominio/objetos-valor/nit.js';

/** Datos inventados de la demo (punto 4 del diseño): rangos que no se ven en uso y pasan la validación. */
export const BANCO_DE_DEMO = 'Banco de Ejemplo';
export const SERIE_FEL_DE_DEMO = 'EJEMPLO';
/** Zacapa. */
const LUGAR_DE_NACIMIENTO = '1901';

const APELLIDOS = [
  'Barranco',
  'Cafetal',
  'Cedral',
  'Guayabal',
  'Jocotal',
  'Llovizna',
  'Madrugada',
  'Platanar',
  'Quebrada',
  'Tamarindo',
  'Vereda',
] as const;
const NOMBRES = [
  'Marta',
  'Julio',
  'Rosa',
  'Efraín',
  'Lucía',
  'Mario',
  'Elena',
  'Óscar',
  'Berta',
  'Hugo',
  'Irma',
  'René',
] as const;

const digitos = (numero: number, largo: number): string => String(numero).padStart(largo, '0');

function conVerificador(armar: (verificador: string) => string, esValido: (texto: string) => boolean): string {
  const valido = [...'0123456789K'].map(armar).find(esValido);
  if (!valido) throw new Error('No hay dígito verificador para ese número.');
  return valido;
}

/** NIT número `n` (de 1 a 99999), con su guion: `9999900001-0`. */
export function nitDeDemo(n: number): string {
  const cuerpo = `99999${digitos(n, 5)}`;
  const nit = conVerificador((verificador) => cuerpo + verificador, esNitValido);
  return Nit.crear(nit).formateado();
}

/** DPI número `n` (de 1 a 9999), con los trece dígitos seguidos. */
export function dpiDeDemo(n: number): string {
  const correlativo = `9999${digitos(n, 4)}`;
  return conVerificador((verificador) => `${correlativo}${verificador}${LUGAR_DE_NACIMIENTO}`, esDpiValido);
}

/** La persona número `n` (desde 0): no se repite antes de la 110. */
export function personaDeDemo(n: number): { nombres: string; apellidos: string } {
  const primero = n % APELLIDOS.length;
  const salto = 1 + (Math.floor(n / APELLIDOS.length) % (APELLIDOS.length - 1));
  const segundo = (primero + salto) % APELLIDOS.length;
  return { nombres: NOMBRES[n % NOMBRES.length]!, apellidos: `${APELLIDOS[primero]} ${APELLIDOS[segundo]}` };
}

/** Teléfono que no se puede marcar. */
export const telefonoDeDemo = (n: number): string => `0000-00${digitos(n, 2)}`;

export const cuentaBancariaDeDemo = (n: number): string => `000-0000${digitos(n, 2)}-0`;
