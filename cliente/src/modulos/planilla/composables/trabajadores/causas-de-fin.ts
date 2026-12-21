import type { CausaDeFin } from '../../servicios/trabajadores.api';
import { OPCIONES_DE_CAUSA_DE_FIN } from './opciones-de-trabajador';

/**
 * Las causas que puede llevar un lote: solo las que el patrono decide por su cuenta. La renuncia y el mutuo acuerdo son
 * actos individuales y escritos, y las demás causas también se eligen por persona (CT arts. 30 y 83). No es configurable.
 */
export const CAUSAS_DE_LOTE: CausaDeFin[] = ['fin_de_plazo_u_obra', 'despido_injustificado'];

/** La causa de quien termina su temporada. */
export const CAUSA_DE_TEMPORADA: CausaDeFin = 'fin_de_plazo_u_obra';

/** La renuncia y el mutuo acuerdo solo valen si constan por escrito y firmados por el trabajador (CT arts. 30 y 83). */
const CAUSAS_QUE_EXIGEN_ESCRITO: CausaDeFin[] = ['renuncia', 'mutuo_acuerdo'];

/** ¿Esta causa exige confirmar que consta por escrito y firmada por el trabajador? */
export const exigeConstanciaEscrita = (causa: CausaDeFin | null | undefined): boolean =>
  causa !== null && causa !== undefined && CAUSAS_QUE_EXIGEN_ESCRITO.includes(causa);

/** Lo que dice la casilla obligatoria de la renuncia y del mutuo acuerdo. */
export const TEXTO_DE_LA_CASILLA_POR_ESCRITO = 'Consta por escrito y firmado por el trabajador';

/** Lo que explica la casilla: sin el escrito firmado la renuncia o el mutuo acuerdo no valen. */
export const AYUDA_DE_LA_CASILLA_POR_ESCRITO =
  'La renuncia y el mutuo acuerdo solo valen si el trabajador los firmó por escrito (CT arts. 30 y 83). Guarde el documento. Esta confirmación queda en la auditoría.';

/** Lo que se explica al elegir el despido indirecto (CT art. 79): el sistema no calcula la indemnización. */
export const AYUDA_DEL_DESPIDO_INDIRECTO =
  'El trabajador comunicó que se retira por una causa que imputa al patrono (CT arts. 79 y 80). Úsela solo si hubo esa comunicación. Puede corresponderle indemnización, que este sistema no calcula. Guarde la comunicación o el acta de la Inspección.';

/** La ayuda propia de una causa, o `null` si no lleva. */
export const ayudaDeLaCausa = (causa: CausaDeFin | null | undefined): string | null =>
  causa === 'despido_indirecto' ? AYUDA_DEL_DESPIDO_INDIRECTO : null;

const aOpciones = (causas: CausaDeFin[]): { valor: CausaDeFin; texto: string }[] =>
  causas
    .map((valor) => ({ valor, texto: OPCIONES_DE_CAUSA_DE_FIN[valor] }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** Las causas que se ofrecen para todo el lote, por nombre. */
export const OPCIONES_DE_CAUSA_DEL_LOTE = aOpciones(CAUSAS_DE_LOTE);

/** Las causas que se pueden poner a una persona en vez de la del lote: todas menos la del lote, por nombre. */
export const opcionesDeOtraCausa = (causaDelLote: CausaDeFin) =>
  aOpciones((Object.keys(OPCIONES_DE_CAUSA_DE_FIN) as CausaDeFin[]).filter((causa) => causa !== causaDelLote));
