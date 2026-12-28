import { tiene } from '../especies';
import type { Sexo } from '../../servicios/animales.api';
import type { Especie } from '../especies';
import { ESPECIES_QUE_SE_ORDENAN } from '../leche/textos-de-leche';

/** Lo que el usuario puede ver y el animal que se mira: de ahí salen las pestañas de la ficha. */
export interface DatosParaLasPestanas {
  puede: (permiso: string) => boolean;
  animal: { sexo: Sexo; especie: Especie } | null;
}

const pestanaSi = (condicion: boolean, clave: string, texto: string) => (condicion ? [{ clave, texto }] : []);

/**
 * Las pestañas de la ficha del animal. Cada una sale con el permiso de ver su tema; Reproducción, además, solo para
 * las hembras (en cerdas todavía no se lleva), y Leche, para las hembras de una especie que se ordeña.
 */
export function pestanasDeLaFicha({ puede, animal }: DatosParaLasPestanas): { clave: string; texto: string }[] {
  const hembra = animal?.sexo === 'hembra';
  const daLeche = puede('ganaderia.leche.ver') && hembra && ESPECIES_QUE_SE_ORDENAN.includes(animal.especie);
  const seReproduce = hembra && !tiene(animal.especie, 'camadas');
  return [
    { clave: 'datos', texto: 'Datos' },
    { clave: 'linea', texto: 'Línea de tiempo' },
    ...pestanaSi(puede('ganaderia.pesajes.ver'), 'pesos', 'Pesos'),
    ...pestanaSi(puede('ganaderia.reproduccion.ver') && seReproduce, 'reproduccion', 'Reproducción'),
    ...pestanaSi(puede('ganaderia.sanidad.ver'), 'sanidad', 'Sanidad'),
    ...pestanaSi(daLeche, 'leche', 'Leche'),
  ];
}
