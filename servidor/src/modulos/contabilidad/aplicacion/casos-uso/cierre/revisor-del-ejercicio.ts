import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SaldoDeAuxiliarEnlazado } from '../../../dominio/cierre/cuadratura.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import { marcoVigente } from '../../../dominio/marcos/marco-vigente.js';
import { MES_DE_CIERRE, type ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import {
  hallazgoDeLaBolsaAgricola,
  hallazgoDeLaCosechaAlCosto,
  hallazgoDeLaVariacionEnEspera,
} from './hallazgos-de-cultivos.js';
import { fechasDeClave } from '../../../dominio/cierre/calendario-de-cierre.js';

const MES_DE_DICIEMBRE = 12;

type Usadas = Pick<DependenciasDeCierre, 'marcos' | 'configuracionDeMarco' | 'modulosActivos' | 'variacionEnEspera'>;

/**
 * Lo que la revisión del cierre dice solo al terminar el ejercicio (diciembre y el período de cierre) por lo que hace
 * Cultivos: la bolsa común con saldo, la variación con hechos en espera y la cosecha al costo con el marco NIIF (`docs/modulos/diseno-cultivos.md` §4.3).
 */
export class RevisorDelEjercicio {
  constructor(private readonly dependencias: Usadas) {}

  async revisar(
    operador: Operador,
    datos: { clave: ClaveDePeriodo; saldos: readonly SaldoDeAuxiliarEnlazado[] },
  ): Promise<HallazgoDeCierre[]> {
    const { clave, saldos } = datos;
    if (clave.mes !== MES_DE_DICIEMBRE && clave.mes !== MES_DE_CIERRE) return [];
    return [...hallazgoDeLaBolsaAgricola(saldos), ...(await this.deCultivos(operador, clave))];
  }

  private async deCultivos(operador: Operador, clave: ClaveDePeriodo): Promise<HallazgoDeCierre[]> {
    const { modulosActivos, variacionEnEspera } = this.dependencias;
    if (!(await modulosActivos.de(operador)).has('cultivos')) return [];
    const centavos = await variacionEnEspera.centavosHasta(operador, fechasDeClave(clave).hasta);
    return [...hallazgoDeLaVariacionEnEspera(centavos), ...(await this.delMarco(operador, clave.ejercicio))];
  }

  private async delMarco(operador: Operador, ejercicio: number): Promise<HallazgoDeCierre[]> {
    const { marcos, configuracionDeMarco } = this.dependencias;
    const vigente = marcoVigente({
      filas: await marcos.listar(),
      ejercicio,
      porOmision: await configuracionDeMarco.marcoPorOmision(operador),
    });
    return vigente.marco === 'niif_pymes' ? [hallazgoDeLaCosechaAlCosto()] : [];
  }
}
