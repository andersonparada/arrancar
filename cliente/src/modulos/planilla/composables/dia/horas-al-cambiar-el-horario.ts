import { comoNumero } from './numeros-del-dia';
import type { DiaEnEdicion, PersonaDelDiaEnEdicion } from './tipos-del-dia';

/**
 * Lo escrito en horas cuando el día cambia de duración. Las «horas de más» que ahora caben en la jornada se descuentan:
 * quien se quedó 4 sobre un día de 4 y en realidad trabajó el día completo no hizo 8 + 4. Las horas de una labor por
 * hora no se cambian (son las que se pagan): se dice quiénes hay que revisar.
 */

const redondear = (horas: number) => Math.round(horas * 100) / 100;

function descontarLoQueYaCabe(persona: PersonaDelDiaEnEdicion, antes: number): boolean {
  const cabe = persona.horasDeJornada - antes;
  const extra = comoNumero(persona.horasExtra);
  if (cabe <= 0 || !extra || persona.unasHoras !== null) return false;
  const queda = redondear(Math.max(0, extra - cabe));
  persona.horasExtra = queda ? String(queda) : '';
  return true;
}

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
  const descontadas = cambiadas.filter((p) => descontarLoQueYaCabe(p, jornadasDeAntes.get(p.ref)!));
  const acortadas = cambiadas.filter((p) => p.horasDeJornada < jornadasDeAntes.get(p.ref)! && comoNumero(p.horasExtra));
  const porHora = cambiadas.filter((p) => conOtrasHoras(dia, p));
  return textoDelAviso({ descontadas, acortadas, porHora });
}
