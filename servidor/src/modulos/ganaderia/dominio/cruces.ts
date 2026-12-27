import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { CATALOGO_DE_ESPECIES, type Especie } from './especies.js';

/** La madre o el padre no son de una especie que pueda dar esa cría. */
export class PadresDeOtraEspecie extends DatoInvalido {
  readonly codigo = 'especie_de_los_padres';
}

/** Caballo y burro se cruzan entre sí y la cría es mular. Es biología: no se configura. */
const SE_CRUZAN: ReadonlySet<Especie> = new Set(['equino', 'asnal']);

const esCruceDeMula = (una: Especie, otra: Especie): boolean =>
  una !== otra && SE_CRUZAN.has(una) && SE_CRUZAN.has(otra);

/** La especie de la cría: la de la madre, salvo la de yegua con burro o burra con caballo, que nace mular. */
export const especieDeLaCria = (madre: Especie, padre: Especie | null): Especie =>
  padre !== null && esCruceDeMula(madre, padre) ? 'mular' : madre;

function exigirQueSeReproduzca(especie: Especie): void {
  if (!CATALOGO_DE_ESPECIES[especie].seReproduce)
    throw new PadresDeOtraEspecie('Las mulas no se reproducen: no pueden ser madre ni padre.');
}

/**
 * A una hembra la sirve un macho de su especie, o el caballo a la burra y el burro a la yegua.
 * @throws PadresDeOtraEspecie si no.
 */
export function exigirPadreDeLaMadre(madre: Especie, padre: Especie): void {
  exigirQueSeReproduzca(padre);
  if (madre !== padre && !esCruceDeMula(madre, padre))
    throw new PadresDeOtraEspecie(
      `Un macho de ${CATALOGO_DE_ESPECIES[padre].nombre} no sirve a una hembra de ${CATALOGO_DE_ESPECIES[madre].nombre}.`,
    );
}

/**
 * La madre y el padre que se anotan a un animal deben poder dar uno de su especie: los dos de la misma, o un caballo y
 * un burro si es mular.
 * @throws PadresDeOtraEspecie si no.
 */
export function exigirPadresDeLaCria(
  cria: Especie,
  { madre, padre }: { madre: Especie | null; padre: Especie | null },
): void {
  const dados = [madre, padre].filter((especie): especie is Especie => especie !== null);
  dados.forEach(exigirQueSeReproduzca);
  const valen =
    cria === 'mular'
      ? dados.every((especie) => SE_CRUZAN.has(especie)) && (dados.length < 2 || madre !== padre)
      : dados.every((especie) => especie === cria);
  if (!valen)
    throw new PadresDeOtraEspecie(
      `La madre y el padre no pueden dar un animal de ${CATALOGO_DE_ESPECIES[cria].nombre}.`,
    );
}
