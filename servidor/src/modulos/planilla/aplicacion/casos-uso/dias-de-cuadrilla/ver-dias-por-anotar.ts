import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { sumarDias } from '../../../dominio/periodos-de-planilla.js';
import type { CalcularDiasSinAnotar } from '../../dias-sin-anotar/calcular-dias-sin-anotar.js';
import type { PoliticasDeLaPlanilla } from '../../puertos/puertos-de-calculo.js';
import type { ConsultasDeDiasSinAnotar } from '../../puertos/puertos-de-dias-sin-anotar.js';

export interface DependenciasDeDiasPorAnotar {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  politicas: Pick<PoliticasDeLaPlanilla, 'paraAprobar'>;
  lecturas: ConsultasDeDiasSinAnotar;
  calcular: CalcularDiasSinAnotar;
}

export class VerDiasPorAnotar {
  constructor(private readonly dependencias: DependenciasDeDiasPorAnotar) {}

  /**
   * De la semana que termina en `fecha`, los días en que la cuadrilla no anotó nada, con las mismas reglas del aviso de la
   * planilla. El día abierto no se cuenta.
   */
  ejecutar(operador: Operador, { cuadrillaId, fecha }: { cuadrillaId: string; fecha: string }): Promise<string[]> {
    const { unidadDeTrabajo, reloj, politicas, lecturas, calcular } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const grupoDePagoId = await lecturas.grupoDeLaCuadrilla(cuadrillaId);
      if (!grupoDePagoId) return [];
      const { semanasDeFinDeSemana } = await politicas.paraAprobar(operador);
      const semana = { grupoDePagoId, desde: sumarDias(fecha, -6), hasta: fecha };
      const hoy = await reloj.hoy(operador);
      const { cuadrillas } = await calcular.ejecutar({ ...semana, hoy, semanasDeFinDeSemana });
      const suya = cuadrillas.find((c) => c.cuadrillaId === cuadrillaId);
      return (suya?.fechas ?? []).filter((dia) => dia !== fecha);
    });
  }
}
