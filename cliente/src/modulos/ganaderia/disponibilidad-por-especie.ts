import type { EntradaMenu } from '@/modulos/core/tipos';
import { algunaTiene, ESPECIES_POR_OMISION, type Especie } from './composables/especies';

type Disponible = NonNullable<EntradaMenu['disponible']>;

/**
 * La opción del menú solo se ofrece si alguna especie de la empresa tiene ese rasgo: a una granja de aves no se le
 * ofrece ordeño ni hato. Sin el dato en la sesión valen las especies de omisión.
 */
export const conEspeciesQue =
  (rasgo: Parameters<typeof algunaTiene>[1]): Disponible =>
  ({ config }) =>
    algunaTiene(
      config?.<Especie[]>('ganaderia.especies.habilitadas', ESPECIES_POR_OMISION) ?? ESPECIES_POR_OMISION,
      rasgo,
    );
