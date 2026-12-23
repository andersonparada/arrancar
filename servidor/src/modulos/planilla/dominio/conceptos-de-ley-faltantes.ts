import { CONCEPTOS_DE_LEY, type ConceptoDeLey } from './conceptos-de-ley.js';

/** Lo que identifica a un concepto que la empresa ya tiene. */
export interface IdentidadDeConcepto {
  claveDeSistema: string | null;
  codigo: string;
  nombre: string;
}

/** Como lo compara la base (`core.nombre_normalizado`): sin tildes, mayúsculas ni espacios de más. */
const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();

const LARGO_DEL_CODIGO = 16;
const LARGO_DEL_NOMBRE = 80;

/** El texto, o el texto con el primer sufijo `_2`, `_3`… (o ` 2`, ` 3`…) que nadie use. */
function libre(texto: string, opciones: { usados: Set<string>; separador: string; largo: number }): string {
  const { usados, separador, largo } = opciones;
  let candidato = texto;
  for (let numero = 2; usados.has(normalizar(candidato)); numero += 1) {
    const sufijo = `${separador}${numero}`;
    candidato = `${texto.slice(0, largo - sufijo.length)}${sufijo}`;
  }
  usados.add(normalizar(candidato));
  return candidato;
}

/**
 * Los conceptos de ley que la empresa todavía no tiene. Si ya usa el código o el nombre en un concepto propio, el de
 * ley entra con otro (`COMPL_MINIMO_2`): sin él, la planilla no se podría calcular.
 */
export function conceptosDeLeyFaltantes(existentes: readonly IdentidadDeConcepto[]): ConceptoDeLey[] {
  const claves = new Set(existentes.map((concepto) => concepto.claveDeSistema));
  const codigos = new Set(existentes.map((concepto) => normalizar(concepto.codigo)));
  const nombres = new Set(existentes.map((concepto) => normalizar(concepto.nombre)));
  return CONCEPTOS_DE_LEY.filter(({ claveDeSistema }) => !claves.has(claveDeSistema)).map(
    ({ claveDeSistema, datos }) => ({
      claveDeSistema,
      datos: {
        ...datos,
        codigo: libre(datos.codigo, { usados: codigos, separador: '_', largo: LARGO_DEL_CODIGO }),
        nombre: libre(datos.nombre, { usados: nombres, separador: ' ', largo: LARGO_DEL_NOMBRE }),
      },
    }),
  );
}
