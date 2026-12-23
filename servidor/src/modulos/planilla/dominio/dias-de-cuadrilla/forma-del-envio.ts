import type { DiaEscrito, TarjetaEscrita } from './datos-del-dia.js';
import { diaInvalido } from './errores-de-dia.js';

const repetidos = (lista: string[]) => new Set(lista).size !== lista.length;

function exigirSuGente({ renglones }: TarjetaEscrita, presentes: Set<string>): void {
  if (renglones.length === 0) throw diaInvalido('Cada labor lleva al menos una persona.');
  if (repetidos(renglones.map(({ persona }) => persona))) {
    throw diaInvalido('Una persona está dos veces en la misma labor.');
  }
  if (renglones.some(({ persona }) => !presentes.has(persona))) {
    throw diaInvalido('En las labores solo va quien está presente.');
  }
}

function exigirSuTotal({ renglones, modoDeCantidad, totalDelGrupo, cadaUnoEnLoSuyo }: TarjetaEscrita): void {
  if (modoDeCantidad !== 'total_del_grupo') {
    if (totalDelGrupo !== null) throw diaInvalido('El total del grupo va con «Total del grupo».');
    return;
  }
  if (cadaUnoEnLoSuyo || renglones.some(({ cantidad }) => cantidad !== null)) {
    throw diaInvalido('Con «Total del grupo» no se escribe la cantidad de cada persona.');
  }
}

function exigirPersonas({ nadieTrabajo, personas, tarjetas }: DiaEscrito, presentes: Set<string>): void {
  if (repetidos(personas.map(({ ref }) => ref)) || repetidos(personas.map(({ trabajadorId }) => trabajadorId))) {
    throw diaInvalido('Una persona está dos veces en el día.');
  }
  if (nadieTrabajo && (presentes.size > 0 || tarjetas.length > 0)) {
    throw diaInvalido('Marcó que nadie trabajó: quite a los presentes y las labores.');
  }
  if (!nadieTrabajo && personas.length === 0) throw diaInvalido('Anote quién vino, o marque que nadie trabajó.');
}

/**
 * Lo que se revisa sin leer la base: que cada persona esté una vez y que las tarjetas señalen a quienes vinieron.
 * @throws DiaNoSePuedeGuardar
 */
export function exigirEnvioCoherente(dia: DiaEscrito): void {
  const presentes = new Set(dia.personas.filter((p) => p.situacion === 'presente').map(({ ref }) => ref));
  exigirPersonas(dia, presentes);
  if (dia.tarjetas.reduce((n, t) => n + t.renglones.length, 0) > 400) {
    throw diaInvalido('Un día admite hasta 400 anotaciones de persona y labor.');
  }
  for (const tarjeta of dia.tarjetas) {
    exigirSuGente(tarjeta, presentes);
    exigirSuTotal(tarjeta);
  }
}
