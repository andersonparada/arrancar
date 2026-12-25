import { nombreDe, tarjetasDe, type DiaEnEdicion, type PersonaDelDiaEnEdicion } from './edicion-del-dia';
import { comoNumero } from './numeros-del-dia';
import type { Formas } from './reglas-del-dia';

const QUE_HACER = 'Quite una de esas labores y avise a la oficina para que la anote.';

interface LoSuyo {
  /** Las horas escritas en sus labores por hora, como parte de su jornada. */
  enHoras: number;
  porDia: number;
  porTarea: number;
  queda: number;
  /** «Vino unas horas»: el pago por día no va en medios días. */
  unasHoras: boolean;
}

/** La parte del día que vino; nula mientras no se escriban las horas de «Vino unas horas». */
function loQueVino({ unasHoras, medioDia, horasDeJornada }: PersonaDelDiaEnEdicion): number | null {
  if (unasHoras === null) return medioDia ? 0.5 : 1;
  const horas = comoNumero(unasHoras);
  return horas === null ? null : horas / horasDeJornada;
}

/** Nulo mientras falte alguna hora (también la de «Vino unas horas») o no combine nada. */
function loSuyo(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion, formas: Formas): LoSuyo | null {
  const suyas = tarjetasDe(dia, persona.ref).filter((t) => !formas.get(t.formaDeLaborId)!.seSumaAlDia);
  const de = (forma: string) => suyas.filter((t) => formas.get(t.formaDeLaborId)!.forma === forma);
  const horas = de('hora').map((t) => comoNumero(t.renglones.find((r) => r.ref === persona.ref)!.horas));
  const [porDia, porTarea] = [de('dia').length, de('destajo').length];
  if (!porDia && !porTarea) return null;
  if (horas.some((h) => h === null)) return null;
  const enHoras = horas.reduce<number>((total, h) => total + h!, 0) / persona.horasDeJornada;
  const vino = loQueVino(persona);
  if (vino === null) return null;
  return { enHoras, porDia, porTarea, queda: vino - enHoras, unasHoras: persona.unasHoras !== null };
}

function problemaDelPagoPorDia({ enHoras, porDia, queda }: LoSuyo): string | null {
  if (enHoras && queda !== 0.5 && queda !== 1) return 'Con esas horas, lo que queda no es medio día ni día entero';
  return porDia > queda * 2 ? 'Si esas labores tienen distinto precio, no se puede partir así el pago por día' : null;
}

function problemaDe(suyo: LoSuyo, conSueldo: boolean): string | null {
  const { porDia, porTarea, queda } = suyo;
  if (queda <= 0) return 'Las horas anotadas ya llenan su día';
  if (porDia && porTarea) return queda <= 0.5 ? 'No le queda día para la labor por día y la de por tarea' : null;
  return conSueldo || !porDia || suyo.unasHoras ? null : problemaDelPagoPorDia(suyo);
}

/**
 * Avisa junto a la persona, al armar sus labores, que el día quizá no se pueda guardar así, se elijan o no las partes.
 * No impide nada: quien decide es el servidor.
 */
export function avisoDeCombinacion(dia: DiaEnEdicion, persona: PersonaDelDiaEnEdicion, formas: Formas): string | null {
  if (persona.situacion !== 'presente') return null;
  const suyo = loSuyo(dia, persona, formas);
  const problema = suyo && problemaDe(suyo, persona.conSueldo);
  return problema ? `${nombreDe(persona)}: ${problema}. ${QUE_HACER}` : null;
}
