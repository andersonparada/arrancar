import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  CifraDelCuadre,
  HallazgoDeCierre,
  RevisionDeCierreDeModulo,
} from '../../../../core/contratos/empresas.contratos.js';
import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import { umbralesDeLaEspecie } from '../animales/referencias-del-animal.js';
import type { CorteDeCabezas } from '../../../dominio/cabezas-del-hato.js';
import type { CabezasDelHato } from '../../puertos/cabezas-del-hato.js';
import {
  revisarCategoriaContraLaEdad,
  type AnimalParaRevisarCategoria,
  type HallazgoDeCategoria,
} from '../../../dominio/categoria-contra-la-edad.js';
import type { UmbralesDeCategoria } from '../../../dominio/categoria-propuesta.js';
import type { Especie } from '../../../dominio/especies.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { LocalidadesVisibles } from '../../puertos/referencias-de-establecimientos.js';
import type { LecturasDeCierreDeCarga } from '../../puertos/lecturas-de-cierre-de-carga.js';

export interface DependenciasDeLaRevisionDeCierre {
  unidadDeTrabajo: UnidadDeTrabajo;
  hato: CabezasDelHato;
  lecturas: LecturasDeCierreDeCarga;
  configuracion: ConfiguracionDeGanaderia;
  localidades: LocalidadesVisibles;
}

interface AnimalConFinca {
  animal: AnimalParaRevisarCategoria;
  finca: string;
}

const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');

function hallazgoSinPeso(cuantas: number): HallazgoDeCierre[] {
  if (cuantas === 0) return [];
  const animales = cuantas === 1 ? '1 animal del hato no tiene' : `${cuantas} animales del hato no tienen`;
  return [
    {
      codigo: 'animales_sin_peso_al_alta',
      nivel: 'aviso',
      mensaje: `${animales} peso al alta: hará falta para valorar el hato cuando exista su valoración.`,
      registro: null,
    },
  ];
}

const cifraDeCantidad = (clave: string, etiqueta: string, cabezas: number): CifraDelCuadre => ({
  ...{ clave, etiqueta, tipo: 'cantidad', valor: String(cabezas), registro: null },
});

/** Lo propio, lo propio en sociedad y el pastaje de terceros: el pastaje no es de la empresa (§3.10, NIIF pymes 34.3). */
interface CabezasAlCorte {
  propias: number;
  enSociedad: number;
  deTerceros: number;
}

function cabezasAlCorte(cortes: readonly CorteDeCabezas[]): CabezasAlCorte {
  const de = (propiedades: readonly string[]) =>
    cortes.filter((c) => propiedades.includes(c.propiedad)).reduce((suma, c) => suma + c.cabezas, 0);
  return { propias: de(['propio', 'en_sociedad']), enSociedad: de(['en_sociedad']), deTerceros: de(['de_tercero']) };
}

const textoDeCabezas = ({ propias, enSociedad, deTerceros }: CabezasAlCorte): string =>
  `Propias: ${propias} (de ellas en sociedad: ${enSociedad}) · De terceros en la finca: ${deTerceros}`;

const cifrasDeCabezas = ({ propias, enSociedad, deTerceros }: CabezasAlCorte): CifraDelCuadre[] => [
  cifraDeCantidad('cabezas_en_el_hato', 'Cabezas propias en el hato al corte', propias),
  cifraDeCantidad('cabezas_en_sociedad', 'De ellas, en sociedad', enSociedad),
  cifraDeCantidad(
    'cabezas_de_terceros',
    'Cabezas de terceros en la finca al corte (pastaje, no son de la empresa)',
    deTerceros,
  ),
];

const TEXTO_DE_HALLAZGO: Readonly<Record<HallazgoDeCategoria, string>> = {
  cria_registrada_como_adulta: 'cría registrada como adulta (por su edad es más joven que su categoría)',
  adulto_registrado_como_cria: 'adulto registrado como cría (por su edad es mayor que su categoría)',
  categoria_de_otro_sexo: 'categoría que es del otro sexo',
  novillo_sin_marcar_castrado: 'novillo sin la marca de castrado',
};

const MAXIMO_NOMBRADOS = 5;

/** «arete (finca)» de hasta cinco animales y cuántos más hay. */
function nombrados(animales: readonly AnimalConFinca[]): string {
  const lista = animales
    .slice(0, MAXIMO_NOMBRADOS)
    .map(({ animal, finca }) => `${animal.arete ?? 'sin arete'} (${finca})`);
  const mas = animales.length - lista.length;
  return mas > 0 ? `${lista.join(', ')} y ${mas} más` : lista.join(', ');
}

/** Con capones o castrados (ovejas y cabras), el texto no habla solo de novillos. */
function textoDelHallazgo(codigo: HallazgoDeCategoria, animales: readonly AnimalConFinca[]): string {
  const soloNovillos = animales.every(({ animal }) => animal.categoria === 'novillo');
  if (codigo !== 'novillo_sin_marcar_castrado' || soloNovillos) return TEXTO_DE_HALLAZGO[codigo];
  return 'macho de categoría castrada sin la marca de castrado';
}

/** Un aviso por clase de hallazgo, con el arete y la finca de los primeros animales; nunca pide motivo ni bloquea. */
function hallazgosDeCategoria(encontrados: Map<HallazgoDeCategoria, AnimalConFinca[]>): HallazgoDeCierre[] {
  return [...encontrados.entries()].map(([codigo, animales]) => ({
    codigo,
    nivel: 'aviso',
    mensaje: `${animales.length} ${animales.length === 1 ? 'animal' : 'animales'}: ${textoDelHallazgo(codigo, animales)}. Revise ${nombrados(animales)}.`,
    registro: null,
  }));
}

/**
 * La revisión de Ganadería al cerrar la carga inicial (EM-2, `diseno-ganaderia.md` §8): Ganadería no lleva saldos, así que
 * nada pide motivo. Dice cuántas cabezas propias había en el hato al corte (de todas las fincas), cuántas de ellas en sociedad y cuántas de terceros en la finca (pastaje) y avisa de los animales sin peso al
 * alta y de los que tienen una categoría que no corresponde a su edad. Sin animales no tiene nada que decir.
 */
export class RevisarCierreDeCargaEnGanaderia {
  constructor(private readonly dependencias: DependenciasDeLaRevisionDeCierre) {}

  ejecutar(operador: Operador, { fechaDeInicio }: { fechaDeInicio: string }): Promise<RevisionDeCierreDeModulo | null> {
    const { unidadDeTrabajo, hato, lecturas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const corte = sumarDias(fechaDeInicio, -1);
      const cabezas = cabezasAlCorte(await hato.cortesEn(corte));
      if (cabezas.propias + cabezas.deTerceros === 0) return null;
      return {
        nombreDelModulo: 'Ganadería',
        resumen: `${textoDeCabezas(cabezas)} al ${fechaLegible(corte)}`,
        ruta: '/ganaderia/animales',
        hallazgos: [
          ...hallazgoSinPeso(await lecturas.sinPesoAlAlta(corte)),
          ...hallazgosDeCategoria(await this.conCategoriaDudosa(operador, corte)),
        ],
        cifras: cifrasDeCabezas(cabezas),
      };
    });
  }

  /** Los animales del hato al corte con algo dudoso en la categoría, por clase de hallazgo, con los umbrales de su especie. */
  private async conCategoriaDudosa(
    operador: Operador,
    corte: string,
  ): Promise<Map<HallazgoDeCategoria, AnimalConFinca[]>> {
    const { lecturas, configuracion, localidades } = this.dependencias;
    const toleranciaEnMeses = await configuracion.toleranciaDeEdadEnMeses(operador);
    const fincas = new Map((await localidades.listar()).map((finca) => [finca.id, finca.nombre]));
    const umbrales = new Map<Especie, UmbralesDeCategoria>();
    const encontrados = new Map<HallazgoDeCategoria, AnimalConFinca[]>();
    for (const animal of await lecturas.animalesDelCorte(corte)) {
      if (!umbrales.has(animal.especie))
        umbrales.set(animal.especie, await umbralesDeLaEspecie(configuracion, operador, animal.especie));
      const hallazgo = revisarCategoriaContraLaEdad(animal, corte, {
        umbrales: umbrales.get(animal.especie)!,
        toleranciaEnMeses,
      });
      if (hallazgo)
        encontrados.set(hallazgo, [
          ...(encontrados.get(hallazgo) ?? []),
          { animal, finca: fincas.get(animal.localidadId) ?? 'otra finca' },
        ]);
    }
    return encontrados;
  }
}
