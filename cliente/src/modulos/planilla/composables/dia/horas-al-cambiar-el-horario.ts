import { comoNumero, horasAEnviar } from './numeros-del-dia';
import type { DiaEnEdicion, PersonaDelDiaEnEdicion } from './tipos-del-dia';

/**
 * Lo escrito en horas cuando el día cambia de duración. Las «horas de más» que ahora caben en la jornada se descuentan:
 * quien se quedó 4 sobre un día de 4 y en realidad trabajó el día completo no hizo 8 + 4. Se calculan siempre desde lo
 * que se escribió, así un toque equivocado y su corrección no borran nada. Las horas de una labor por hora no se
 * cambian (son las que se pagan): se dice quiénes hay que revisar.
 */

const redondear = (horas: number) => Math.round(horas * 100) / 100;

function rehacerExtra(persona: PersonaDelDiaEnEdicion, antes: number): void {
  if (persona.unasHoras !== null || !comoNumero(persona.extraEscrita?.horas ?? persona.horasExtra)) return;
  const escrita = (persona.extraEscrita ??= { horas: persona.horasExtra, jornada: antes });
  const cabe = persona.horasDeJornada - escrita.jornada;
  const queda = redondear(Math.max(0, comoNumero(escrita.horas)! - cabe));
  persona.horasExtra = cabe <= 0 ? escrita.horas : queda ? String(queda) : '';
}

/** Cuánto más (o menos, en negativo) dura el día que aquel sobre el que se escribieron sus horas de más. */
const sobraSobreLoEscrito = ({ extraEscrita, unasHoras, horasDeJornada }: PersonaDelDiaEnEdicion): number =>
  extraEscrita && unasHoras === null ? horasDeJornada - extraEscrita.jornada : 0;

const horasPorLabor = (dia: DiaEnEdicion, ref: string): number =>
  dia.tarjetas
    .flatMap((tarjeta) => tarjeta.renglones)
    .filter((renglon) => renglon.ref === ref)
    .reduce((suma, renglon) => suma + (comoNumero(renglon.horas) ?? 0), 0);

const conOtrasHoras = (dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion): boolean => {
  const escritas = horasPorLabor(dia, persona.ref);
  return escritas > 0 && redondear(escritas) !== persona.horasDeJornada;
};

const quienes = (personas: PersonaDelDiaEnEdicion[]): string =>
  personas.length > 3 ? `${personas.length} personas` : personas.map((p) => p.nombre).join(', ');

interface Cambiadas {
  descontadas: PersonaDelDiaEnEdicion[];
  acortadas: PersonaDelDiaEnEdicion[];
  porHora: PersonaDelDiaEnEdicion[];
}

function textoDelAviso({ descontadas, acortadas, porHora }: Cambiadas): string {
  const frases: string[] = [];
  if (descontadas.length) {
    frases.push(
      `Revise las horas de más de ${quienes(descontadas)}: se descontaron las que ya caben en las ` +
        `${descontadas[0]!.horasDeJornada} horas del día.`,
    );
  }
  if (acortadas.length) {
    frases.push(
      `Revise las horas de más de ${quienes(acortadas)}: ese día ahora son ${acortadas[0]!.horasDeJornada} horas.`,
    );
  }
  if (porHora.length) {
    frases.push(
      `Revise las horas anotadas en la labor por hora de ${quienes(porHora)}: el día ahora es de ` +
        `${porHora[0]!.horasDeJornada} horas y se pagan las que estén escritas.`,
    );
  }
  return frases.join(' ');
}

/** Ajusta las horas de más de quienes cambiaron de jornada y devuelve lo que hay que revisar (vacío si nada). */
export function revisarLasHoras(dia: DiaEnEdicion, jornadasDeAntes: ReadonlyMap<string, number>): string {
  const cambiadas = dia.personas.filter(
    (p) => p.candado === null && p.situacion === 'presente' && p.horasDeJornada !== jornadasDeAntes.get(p.ref),
  );
  for (const persona of cambiadas) rehacerExtra(persona, jornadasDeAntes.get(persona.ref)!);
  const descontadas = cambiadas.filter((p) => sobraSobreLoEscrito(p) > 0);
  const acortadas = cambiadas.filter((p) => sobraSobreLoEscrito(p) < 0);
  const porHora = cambiadas.filter((p) => conOtrasHoras(dia, p));
  return textoDelAviso({ descontadas, acortadas, porHora });
}

/** Lo que el borrador guarda además: lo escrito antes de descontar. Nada si no hay horas de más. */
export function extraPorGuardar(persona: PersonaDelDiaEnEdicion): { horas: string; jornada: number } | null {
  if (persona.situacion !== 'presente' || persona.unasHoras !== null) return null;
  const escrita = persona.extraEscrita ?? { horas: persona.horasExtra, jornada: persona.horasDeJornada };
  const horas = horasAEnviar(escrita.horas);
  return horas === null ? null : { horas, jornada: escrita.jornada };
}

/**
 * Al seguir un borrador, las horas de más vuelven a calcularse desde lo escrito sobre la jornada que rige ahora, que
 * puede no ser la de cuando se guardó.
 */
export function recuperarLasHoras(dia: DiaEnEdicion): void {
  const escritasSobre = new Map(dia.personas.map((p) => [p.ref, p.extraEscrita?.jornada ?? p.horasDeJornada]));
  for (const persona of dia.personas) {
    if (persona.extraEscrita) persona.horasExtra = persona.extraEscrita.horas;
  }
  const aviso = revisarLasHoras(dia, escritasSobre);
  if (aviso) dia.avisoDeHoras = aviso;
}
