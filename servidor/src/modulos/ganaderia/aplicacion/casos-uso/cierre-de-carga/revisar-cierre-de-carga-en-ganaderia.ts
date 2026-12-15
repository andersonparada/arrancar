import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  CifraDelCuadre,
  HallazgoDeCierre,
  RevisionDeCierreDeModulo,
} from '../../../../core/contratos/empresas.contratos.js';
import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import { umbralesDeLaEspecie } from '../animales/referencias-del-animal.js';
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

const cifraDeCabezas = (cabezas: number): CifraDelCuadre => ({
  clave: 'cabezas_en_el_hato',
  etiqueta: 'Cabezas en el hato al corte',
  tipo: 'cantidad',
  valor: String(cabezas),
  registro: null,
});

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

/** Un aviso por clase de hallazgo, con el arete y la finca de los primeros animales; nunca pide motivo ni bloquea. */
function hallazgosDeCategoria(encontrados: Map<HallazgoDeCategoria, AnimalConFinca[]>): HallazgoDeCierre[] {
  return [...encontrados.entries()].map(([codigo, animales]) => ({
    codigo,
    nivel: 'aviso',
    mensaje: `${animales.length} ${animales.length === 1 ? 'animal' : 'animales'}: ${TEXTO_DE_HALLAZGO[codigo]}. Revise ${nombrados(animales)}.`,
    registro: null,
  }));
}

/**
 * La revisión de Ganadería al cerrar la carga inicial (EM-2, `diseno-ganaderia.md` §8): Ganadería no lleva saldos, así que
 * nada pide motivo. Dice cuántas cabezas había en el hato al corte (de todas las fincas) y avisa de los animales sin peso al
 * alta y de los que tienen una categoría que no corresponde a su edad. Sin animales no tiene nada que decir.
 */
export class RevisarCierreDeCargaEnGanaderia {
  constructor(private readonly dependencias: DependenciasDeLaRevisionDeCierre) {}

  ejecutar(operador: Operador, { fechaDeInicio }: { fechaDeInicio: string }): Promise<RevisionDeCierreDeModulo | null> {
    const { unidadDeTrabajo, hato, lecturas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const corte = sumarDias(fechaDeInicio, -1);
      const cabezas = (await hato.cortesEn(corte)).reduce((suma, corte) => suma + corte.cabezas, 0);
      if (cabezas === 0) return null;
      return {
        nombreDelModulo: 'Ganadería',
        resumen: `${cabezas} cabezas en el hato al ${fechaLegible(corte)}`,
        ruta: '/ganaderia/animales',
        hallazgos: [
          ...hallazgoSinPeso(await lecturas.sinPesoAlAlta(corte)),
          ...hallazgosDeCategoria(await this.conCategoriaDudosa(operador, corte)),
        ],
        cifras: [cifraDeCabezas(cabezas)],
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
