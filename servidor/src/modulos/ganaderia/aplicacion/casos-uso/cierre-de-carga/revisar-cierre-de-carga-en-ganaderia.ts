import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { HallazgoDeCierre, RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { CabezasDelHato } from '../../puertos/cabezas-del-hato.js';
import type { LecturasDeCierreDeCarga } from '../../puertos/lecturas-de-cierre-de-carga.js';

export interface DependenciasDeLaRevisionDeCierre {
  unidadDeTrabajo: UnidadDeTrabajo;
  hato: CabezasDelHato;
  lecturas: LecturasDeCierreDeCarga;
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

/**
 * La revisión de Ganadería al cerrar la carga inicial (EM-2, `diseno-ganaderia.md` §8): Ganadería no lleva saldos, así que
 * nada pide motivo. Dice cuántas cabezas había en el hato al corte (de todas las fincas) y avisa de los animales sin peso al
 * alta. Sin animales no tiene nada que decir.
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
        hallazgos: hallazgoSinPeso(await lecturas.sinPesoAlAlta(corte)),
        cifras: [
          {
            clave: 'cabezas_en_el_hato',
            etiqueta: 'Cabezas en el hato al corte',
            tipo: 'cantidad',
            valor: String(cabezas),
            registro: null,
          },
        ],
      };
    });
  }
}
