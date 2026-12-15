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
import { categoriaNoCorrespondeALaEdad } from '../../../dominio/categoria-contra-la-edad.js';
import type { UmbralesDeCategoria } from '../../../dominio/categoria-propuesta.js';
import type { Especie } from '../../../dominio/especies.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { LecturasDeCierreDeCarga } from '../../puertos/lecturas-de-cierre-de-carga.js';

export interface DependenciasDeLaRevisionDeCierre {
  unidadDeTrabajo: UnidadDeTrabajo;
  hato: CabezasDelHato;
  lecturas: LecturasDeCierreDeCarga;
  configuracion: ConfiguracionDeGanaderia;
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

function hallazgoDeCategoria(cuantas: number): HallazgoDeCierre[] {
  if (cuantas === 0) return [];
  const animales = cuantas === 1 ? '1 animal tiene' : `${cuantas} animales tienen`;
  return [
    {
      codigo: 'categoria_no_corresponde_a_la_edad',
      nivel: 'aviso',
      mensaje: `${animales} una categoría que no corresponde a su edad: revise su categoría o su fecha de nacimiento.`,
      registro: null,
    },
  ];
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
          ...hallazgoDeCategoria(await this.conCategoriaFueraDeEdad(operador, corte)),
        ],
        cifras: [cifraDeCabezas(cabezas)],
      };
    });
  }

  /** Cuántos animales del hato al corte tienen una categoría que no corresponde a su edad, con los umbrales de su especie. */
  private async conCategoriaFueraDeEdad(operador: Operador, corte: string): Promise<number> {
    const { lecturas, configuracion } = this.dependencias;
    const umbrales = new Map<Especie, UmbralesDeCategoria>();
    let cuantos = 0;
    for (const animal of await lecturas.animalesDelCorte(corte)) {
      if (!umbrales.has(animal.especie))
        umbrales.set(animal.especie, await umbralesDeLaEspecie(configuracion, operador, animal.especie));
      if (categoriaNoCorrespondeALaEdad(animal, corte, umbrales.get(animal.especie)!)) cuantos++;
    }
    return cuantos;
  }
}
