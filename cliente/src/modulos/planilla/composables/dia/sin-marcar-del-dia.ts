import { nombreDe, type DiaEnEdicion } from './edicion-del-dia';
import { algunosNombres, type TextoDeLaBarra } from './textos-del-dia';

/** «Sin marcar: Ana y Luis.», de quienes se podían marcar; con «nadie trabajó» o sin nadie marcado no hay qué decir. */
export function quienesSinMarcar(dia: DiaEnEdicion): string | null {
  if (dia.nadieTrabajo || dia.personas.every((p) => p.situacion === null)) return null;
  const sin = dia.personas.filter((p) => p.situacion === null && p.candado === null && p.yaAnotado < 1);
  if (!sin.length) return null;
  const verbo = sin.length === 1 ? 'Sin marcar' : `${sin.length} sin marcar`;
  return `${verbo}: ${algunosNombres(sin.map(nombreDe))}.`;
}

/** El aviso al guardar, sin impedirlo (p. ej. quien entró ayer y todavía no está en la costumbre de la cuadrilla). */
export function avisoDeSinMarcar(dia: DiaEnEdicion): string | null {
  const quienes = quienesSinMarcar(dia);
  return quienes && `${quienes} A quien no se marca no se le anota nada ese día.`;
}

/** El mismo aviso como lo llevan los del servidor, para juntarlo con ellos al guardar. */
export function avisosDeSinMarcar(dia: DiaEnEdicion): { codigo: string; mensaje: string }[] {
  const mensaje = avisoDeSinMarcar(dia);
  return mensaje ? [{ codigo: 'sin_marcar', mensaje }] : [];
}

/** La barra lo dice antes de guardar, después de lo que ya decía; en descanso o asueto ya los cuenta. */
export function conSinMarcar(barra: TextoDeLaBarra, dia: DiaEnEdicion): TextoDeLaBarra {
  const quienes = quienesSinMarcar(dia);
  if (!quienes || barra.texto.includes('sin marcar')) return barra;
  return { ...barra, nota: [barra.nota, quienes].filter(Boolean).join(' ') };
}
