import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { exigirFechaDeAplicacion, exigirInsumosPedidos } from '../../../dominio/datos-de-aplicacion.js';
import { AplicacionInvalida, RubroDeAplicacionRequerido } from '../../../dominio/errores-de-aplicaciones.js';
import type { SolicitudDeAplicacion } from '../../dto/aplicacion.dto.js';
import type { InsumoParaAplicar, ReferenciasDeAplicaciones } from '../../puertos/aplicaciones.js';
import type { FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';

/** Lo ya comprobado de una solicitud: el rubro al que cargar, los insumos que existen y el área en centésimas. */
export interface AplicacionPreparada {
  rubroId: string;
  insumos: Map<string, InsumoParaAplicar>;
  areaTratadaCentesimas: number | null;
}

interface Entrada {
  operador: Operador;
  ciclo: Ciclo;
  solicitud: SolicitudDeAplicacion;
  hoy: string;
}

/** Comprueba lo que una aplicación pide de otros registros antes de sacar nada de la bodega (§6.4 y §6.5). */
export class PreparadorDeAplicacion {
  constructor(
    private readonly puertos: { referencias: ReferenciasDeAplicaciones; fechaDeInicio: FechaDeInicioDeLaEmpresa },
  ) {}

  /**
   * @throws FechaDeAplicacionInvalida si la fecha es futura, inexistente o anterior al inicio de la empresa.
   * @throws RecursoNoEncontrado si la labor, el rubro o un insumo no existen o el operador no los ve.
   * @throws AplicacionInvalida si la parcela o la labor no son del ciclo, o la labor está anulada.
   * @throws RubroDeAplicacionRequerido si no hay rubro ni labor de la que tomarlo.
   */
  async preparar({ operador, ciclo, solicitud, hoy }: Entrada): Promise<AplicacionPreparada> {
    exigirInsumosPedidos(solicitud.renglones);
    exigirFechaDeAplicacion(solicitud.fecha, { hoy, inicio: await this.puertos.fechaDeInicio.obtener(operador) });
    this.exigirParcelaDelCiclo(ciclo, solicitud.parcelaId);
    return {
      rubroId: await this.rubroDe(ciclo, solicitud),
      insumos: await this.insumosDe(solicitud),
      areaTratadaCentesimas: solicitud.areaTratadaM2 === null ? null : aCentavos(solicitud.areaTratadaM2),
    };
  }

  private exigirParcelaDelCiclo(ciclo: Ciclo, parcelaId: string | null): void {
    const { parcelas } = ciclo.instantanea();
    if (parcelaId !== null && !parcelas.some((parcela) => parcela.parcelaId === parcelaId))
      throw new AplicacionInvalida('La parcela no es del ciclo.');
  }

  /** El rubro escrito o, si no, el de la labor; debe existir y estar activo. */
  private async rubroDe(ciclo: Ciclo, solicitud: SolicitudDeAplicacion): Promise<string> {
    const rubroDeLaLabor = solicitud.laborId === null ? null : await this.rubroDeLaLabor(ciclo, solicitud.laborId);
    const rubroId = solicitud.rubroId ?? rubroDeLaLabor;
    if (rubroId === null) throw new RubroDeAplicacionRequerido();
    if (!(await this.puertos.referencias.rubroActivo(rubroId))) throw new RecursoNoEncontrado('El rubro');
    return rubroId;
  }

  private async rubroDeLaLabor(ciclo: Ciclo, laborId: string): Promise<string> {
    const labor = await this.puertos.referencias.labor(laborId);
    if (!labor) throw new RecursoNoEncontrado('La labor');
    if (labor.cicloId !== ciclo.id.valor) throw new AplicacionInvalida('La labor no es del ciclo.');
    if (labor.estado === 'anulada') throw new AplicacionInvalida('La labor está anulada.');
    return labor.rubroId;
  }

  private async insumosDe(solicitud: SolicitudDeAplicacion): Promise<Map<string, InsumoParaAplicar>> {
    const ids = [...new Set(solicitud.renglones.map((renglon) => renglon.articuloId))];
    const insumos = await this.puertos.referencias.insumos(ids);
    if (ids.some((id) => !insumos.has(id))) throw new RecursoNoEncontrado('El insumo');
    return insumos;
  }
}
