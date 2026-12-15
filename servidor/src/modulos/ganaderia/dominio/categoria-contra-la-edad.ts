import { esCategoriaDeSexo } from './categorias.js';
import {
  proponerCategoria,
  REGLAS_DE_CATEGORIA,
  type DatosParaProponerCategoria,
  type UmbralesDeCategoria,
} from './categoria-propuesta.js';
import { sumarMeses } from './edad.js';

/** Un animal del hato al corte de la carga inicial, con la categoría que tenía ese día. */
export interface AnimalParaRevisarCategoria extends Omit<DatosParaProponerCategoria, 'categoriaActual' | 'hoy'> {
  categoria: string;
  arete: string | null;
  localidadId: string;
  /** Con la fecha de nacimiento estimada (por la dentadura) la tolerancia de edad es el doble. */
  nacimientoEstimado: boolean;
}

/** Lo que la revisión encuentra en un animal (cada uno es un aviso aparte, nunca un bloqueo). */
export type HallazgoDeCategoria =
  | 'cria_registrada_como_adulta'
  | 'adulto_registrado_como_cria'
  | 'categoria_de_otro_sexo'
  | 'novillo_sin_marcar_castrado';

export interface OpcionesDeRevisionDeCategoria {
  umbrales: UmbralesDeCategoria;
  /** Meses de tolerancia en todos los umbrales de edad (el doble con nacimiento estimado). */
  toleranciaEnMeses: number;
}

/** La etapa de la categoría: cría (0), destete (1) o en desarrollo y adultos (2). Toro y torete, novilla y vaca valen lo mismo. */
const ETAPAS: Readonly<Record<string, number>> = { ternera: 0, ternero: 0, destete_hembra: 1, destete_macho: 1 };
const etapaDe = (categoria: string): number => ETAPAS[categoria] ?? 2;

/** La etapa que le tocaría por edad (y partos) a ese día. */
function etapaEsperada(animal: AnimalParaRevisarCategoria, hoy: string, umbrales: UmbralesDeCategoria): number {
  const { especie, sexo, castrado, proposito, fechaDeNacimiento, partos } = animal;
  const datos = { ...{ especie, sexo, castrado, proposito, fechaDeNacimiento, partos }, categoriaActual: '', hoy };
  const esperada = proponerCategoria(datos, umbrales);
  return esperada === null ? etapaDe(animal.categoria) : etapaDe(esperada);
}

/** Lo que no depende de la edad: la categoría de otro sexo y el novillo que no está marcado como castrado. */
function hallazgoSinEdad(animal: AnimalParaRevisarCategoria): HallazgoDeCategoria | null {
  if (!esCategoriaDeSexo(animal.especie, animal.sexo, animal.categoria)) return 'categoria_de_otro_sexo';
  if (animal.categoria === 'novillo' && !animal.castrado) return 'novillo_sin_marcar_castrado';
  return null;
}

/**
 * Qué anda mal en la categoría con que quedó el animal al corte (`diseno-ganaderia.md` §8), o `null`. Solo avisa lo claro:
 * una cría registrada como adulta, un adulto registrado como cría, una categoría del otro sexo y un novillo sin la marca
 * de castrado. La edad se juzga con tolerancia (el destete varía y la dentadura da edades aproximadas) y con las
 * etapas, no con la categoría exacta: toro y torete, novilla y vaca valen lo mismo. Con partos se espera una vaca. Sin fecha
 * de nacimiento o sin reglas para la especie no se juzga.
 */
export function revisarCategoriaContraLaEdad(
  animal: AnimalParaRevisarCategoria,
  corte: string,
  { umbrales, toleranciaEnMeses }: OpcionesDeRevisionDeCategoria,
): HallazgoDeCategoria | null {
  if (animal.fechaDeNacimiento === null || !REGLAS_DE_CATEGORIA[animal.especie]) return null;
  const sinEdad = hallazgoSinEdad(animal);
  if (sinEdad) return sinEdad;
  const meses = toleranciaEnMeses * (animal.nacimientoEstimado ? 2 : 1);
  const registrada = etapaDe(animal.categoria);
  if (registrada > etapaEsperada(animal, sumarMeses(corte, meses), umbrales)) return 'cria_registrada_como_adulta';
  if (registrada < etapaEsperada(animal, sumarMeses(corte, -meses), umbrales)) return 'adulto_registrado_como_cria';
  return null;
}
