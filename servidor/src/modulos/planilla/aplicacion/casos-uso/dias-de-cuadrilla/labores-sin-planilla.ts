import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { costoEstimadoPorLabor } from '../../../dominio/dias-de-cuadrilla/costo-estimado.js';
import { resumirLaboresSinPlanilla } from '../../../dominio/dias-de-cuadrilla/labores-sin-planilla.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';
import type { ConsultasDeLaboresSinPlanilla, LectorDeReglasDelEstimado } from '../../puertos/puertos-del-estimado.js';
import type { RepositorioDeDatosPatronales } from '../../puertos/repositorio-de-datos-patronales.js';
import type { PrestacionesQueSeProvisionan } from './prestaciones-que-se-provisionan.js';

export interface LaboresSinPlanillaDto {
  hasta: string;
  labores: number;
  incompletas: number;
  /** Con las cargas y por confirmar; nulo para quien no ve montos o si no hay nada que estimar. */
  estimado: string | null;
}

export interface DependenciasDeLaboresSinPlanilla {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeLaboresSinPlanilla;
  estimado: LectorDeReglasDelEstimado;
  cifras: Pick<LectorDeCifras, 'parametro'>;
  datosPatronales: Pick<RepositorioDeDatosPatronales, 'obtener'>;
  prestaciones: Pick<PrestacionesQueSeProvisionan, 'ejecutar'>;
  reloj: Reloj;
}

interface Pedido {
  hasta: string;
  verMontos: boolean;
}

/** El último día del mes anterior a una fecha. */
const finDelMesAnterior = (hoy: string): string =>
  new Date(Date.parse(`${hoy.slice(0, 7)}-01`) - 86_400_000).toISOString().slice(0, 10);

/** El aviso de fin de mes: cuántas labores siguen sin planilla aprobada y cuánto costarían. */
export class ContarLaboresSinPlanilla {
  constructor(private readonly dependencias: DependenciasDeLaboresSinPlanilla) {}

  /** Lo que quedó de los meses anteriores, para quien hace la planilla. */
  async delMesAnterior(operador: Operador, verMontos: boolean): Promise<LaboresSinPlanillaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const hasta = finDelMesAnterior(await this.dependencias.reloj.hoy(operador));
      return this.contar(operador, { hasta, verMontos });
    });
  }

  /** Hasta esa fecha; corre en la transacción de quien pregunta. */
  async contar(operador: Operador, { hasta, verMontos }: Pedido): Promise<LaboresSinPlanillaDto> {
    const filas = await this.dependencias.consultas.pendientesDeTodas(hasta);
    if (filas.length === 0) return { hasta, labores: 0, incompletas: 0, estimado: null };
    const mensuales = await this.bonificaciones(filas.map(({ fecha }) => fecha));
    const labores = costoEstimadoPorLabor(
      filas.map((fila) => ({ ...fila, bonificacionMensualCentavos: mensuales.get(fila.fecha)! })),
      (await this.dependencias.estimado.reglas(operador)).divisorDelSeptimo,
    );
    const resumen = resumirLaboresSinPlanilla(labores, await this.cargas(operador, hasta));
    const estimado = verMontos && resumen.estimadoCentavos > 0 ? deCentavos(resumen.estimadoCentavos) : null;
    return { hasta, labores: resumen.labores, incompletas: resumen.incompletas, estimado };
  }

  private async bonificaciones(fechas: string[]): Promise<Map<string, number>> {
    const mensuales = new Map<string, number>();
    for (const fecha of new Set(fechas)) {
      const { valor } = await this.dependencias.cifras.parametro('bonificacion_incentivo_mensual', fecha);
      mensuales.set(fecha, aCentavos(valor));
    }
    return mensuales;
  }

  /** IGSS patronal y, si la empresa los paga, IRTRA e INTECAP, más lo que provisiona. */
  private async cargas(operador: Operador, fecha: string) {
    const { cifras, datosPatronales, prestaciones } = this.dependencias;
    const empresa = await datosPatronales.obtener();
    const pagadas = [
      'igss_patronal_pct' as const,
      ...(empresa?.aplicaIrtra ? ['irtra_pct' as const] : []),
      ...(empresa?.aplicaIntecap ? ['intecap_pct' as const] : []),
    ];
    let cuotasPatronales = 0;
    for (const clave of pagadas) cuotasPatronales += aCentavos((await cifras.parametro(clave, fecha)).valor);
    return { cuotasPatronales, prestaciones: (await prestaciones.ejecutar(operador)).factorDePrestaciones };
  }
}
