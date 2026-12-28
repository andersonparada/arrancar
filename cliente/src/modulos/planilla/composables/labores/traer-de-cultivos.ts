import { enumerar } from './enumerar';

const cuantas = (n: number) => `${n} ${n === 1 ? 'labor' : 'labores'}`;

/** Las que no se enlazaron porque la labor del mismo nombre ya tiene otro destino, por su nombre y qué hacer. */
function loSaltado(saltadas: readonly string[]): string {
  if (!saltadas.length) return '';
  const nombres = enumerar(saltadas.map((nombre) => `«${nombre}»`));
  return ` No se enlazaron porque ya tienen otro destino: ${nombres}. Para anotarlas en las siembras, use otro nombre en Cultivos, Tipos de labor, y vuelva a traerlas.`;
}

interface LoTraido {
  creadas: number;
  enlazadas: number;
  conDestino: number;
  saltadas: string[];
}

function loEnlazado({ creadas, enlazadas, saltadas }: LoTraido): string {
  if (!enlazadas) return saltadas.length ? 'No se enlazó ninguna labor.' : 'No había labores de Cultivos por traer.';
  const nuevas = creadas ? `Se crearon ${cuantas(creadas)}: póngales precio.` : 'No hizo falta crear ninguna.';
  return `Se enlazaron ${cuantas(enlazadas)} de Cultivos. ${nuevas}`;
}

/** Lo que pasó al traer las labores, en una frase, y qué falta por hacer. */
export function resultadoDeTraer(traido: LoTraido): string {
  const { conDestino, saltadas } = traido;
  const comunes = conDestino ? ` ${cuantas(conDestino)} sin destino ahora van al trabajo común del campo.` : '';
  return `${loEnlazado(traido)}${comunes}${loSaltado(saltadas)}`;
}

/** La pregunta «¿En qué se trabaja?» nombra a Cultivos: solo sale cuando la empresa lo tiene activo. */
export const TEXTOS_DE_ENLACE = {
  cual: '¿Cuál labor de Cultivos?',
  ningunaLibre: 'No queda ninguna labor de Cultivos libre. Agréguela en Cultivos, Tipos de labor, y vuelva.',
  irALosTipos: 'Ir a Tipos de labor',
  sinAccesoALosTipos: 'Pídalo a quien administra Cultivos.',
  faltaElegir: 'Elija la labor de Cultivos.',
  enlazada: (nombre: string) => `En una siembra: enlazada con «${nombre}» de Cultivos.`,
};
