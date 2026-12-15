import { categoriaDeAlta, type DatosParaProponerCategoria, type UmbralesDeCategoria } from './categoria-propuesta.js';

/** Un animal del hato al corte de la carga inicial, con la categoría que tenía ese día. */
export interface AnimalParaRevisarCategoria extends Omit<DatosParaProponerCategoria, 'categoriaActual' | 'hoy'> {
  categoria: string;
}

/**
 * Si la categoría con que quedó el animal al corte no corresponde a su edad (`diseno-ganaderia.md` §8): la que le tocaría
 * por edad, sexo, castración y propósito (la misma que propone el dominio al dar de alta) es otra.
 * Una excepción: una novilla que ya tiene edad de parir puede estar como vaca aunque no se hayan registrado sus partos, porque
 * en una carga inicial rara vez se conoce la historia reproductiva. Sin fecha de nacimiento o sin reglas para la especie
 * no se puede juzgar y no se avisa.
 */
export function categoriaNoCorrespondeALaEdad(
  animal: AnimalParaRevisarCategoria,
  corte: string,
  umbrales: UmbralesDeCategoria,
): boolean {
  const { categoria, ...datos } = animal;
  const esperada = categoriaDeAlta({ ...datos, hoy: corte }, umbrales);
  if (esperada === null || esperada === categoria) return false;
  if (categoria === 'vaca' && esperada === 'novilla') return false;
  return true;
}
