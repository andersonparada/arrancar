import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import { sumarDias } from '../dominio/periodos-de-planilla.js';
import { fechaDePagoPropuesta } from '../dominio/vacaciones/fecha-de-pago-propuesta.js';
import { asuetosDelLugar, type DependenciasDeDescansos } from './casos-uso/dias-de-cuadrilla/leer-descansos.js';
import type { PoliticasDeLaPlanilla } from './puertos/puertos-de-calculo.js';

/** Hasta dónde se miran asuetos hacia atrás: de sobra para una seguidilla de descansos y asuetos. */
const DIAS_HACIA_ATRAS = 31;

export type DependenciasDeLaFechaDePago = DependenciasDeDescansos & {
  politicas: Pick<PoliticasDeLaPlanilla, 'paraCalcular'>;
  reloj: Reloj;
};

/** La fecha de pago que se propone a una planilla de vacaciones, con el descanso y los asuetos de su grupo. */
export class FechaDePagoDeVacaciones {
  constructor(private readonly dependencias: DependenciasDeLaFechaDePago) {}

  async proponer(
    operador: Operador,
    grupo: { fechaAncla: string; localidadId: string | null },
    primerDia: string,
  ): Promise<string> {
    const { politicas, reloj } = this.dependencias;
    const periodo = { desde: sumarDias(primerDia, -DIAS_HACIA_ATRAS), hasta: sumarDias(primerDia, -1) };
    const { configuracion } = await politicas.paraCalcular(operador);
    return fechaDePagoPropuesta({
      primerDia,
      fechaAncla: grupo.fechaAncla,
      diasDeLaSemana: Number(configuracion.septimoDiasDeLaSemana),
      asuetos: await asuetosDelLugar(this.dependencias, grupo.localidadId, periodo),
      hoy: await reloj.hoy(operador),
    });
  }
}
