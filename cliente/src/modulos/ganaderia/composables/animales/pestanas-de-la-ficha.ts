import type { Sexo } from '../../servicios/animales.api';
import type { Especie } from '../especies';
import { ESPECIES_QUE_SE_ORDENAN } from '../leche/textos-de-leche';

/** Lo que el usuario puede ver y el animal que se mira: de ahí salen las pestañas de la ficha. */
export interface DatosParaLasPestanas {
  puede: (permiso: string) => boolean;
  animal: { sexo: Sexo; especie: Especie } | null;
}

/**
 * Las pestañas de la ficha del animal. Cada una sale con el permiso de ver su tema; Leche, además, solo para las
 * hembras de una especie que se ordeña.
 */
export function pestanasDeLaFicha({ puede, animal }: DatosParaLasPestanas): { clave: string; texto: string }[] {
  const daLeche =
    puede('ganaderia.leche.ver') && animal?.sexo === 'hembra' && ESPECIES_QUE_SE_ORDENAN.includes(animal.especie);
  return [
    { clave: 'datos', texto: 'Datos' },
    { clave: 'linea', texto: 'Línea de tiempo' },
    ...(puede('ganaderia.pesajes.ver') ? [{ clave: 'pesos', texto: 'Pesos' }] : []),
    ...(puede('ganaderia.sanidad.ver') ? [{ clave: 'sanidad', texto: 'Sanidad' }] : []),
    ...(daLeche ? [{ clave: 'leche', texto: 'Leche' }] : []),
  ];
}
