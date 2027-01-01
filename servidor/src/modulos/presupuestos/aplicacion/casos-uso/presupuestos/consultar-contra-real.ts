import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { armarContraReal } from '../../../dominio/contra-real/armar-reporte.js';
import { ocultarDetalles } from '../../../dominio/contra-real/detalle-reservado.js';
import type { DatosDelReporte, Fuentes } from '../../../dominio/contra-real/entrada.js';
import { fuentesSegun } from '../../../dominio/contra-real/fuentes.js';
import type { ContraRealDto } from '../../../dominio/contra-real/salida.js';
import { desplazarMes } from '../../../dominio/meses.js';
import type { Presupuesto } from '../../../dominio/presupuesto.js';
import type {
  LecturaContable,
  LecturaDeCompras,
  LecturaDelPlan,
  RangoDelReporte,
} from '../../puertos/lecturas-del-reporte.js';
import type { RepositorioPresupuestos } from '../../puertos/repositorio-presupuestos.js';
import { presupuestoLeido } from './dependencias-de-presupuestos.js';

export interface DependenciasDeContraReal {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioPresupuestos;
  modulosActivos: ModulosActivosDeLaCuenta;
  plan: LecturaDelPlan;
  contable: LecturaContable;
  compras: LecturaDeCompras;
}

export interface SolicitudDeContraReal {
  presupuestoId: string;
  /** Los del usuario: deciden qué detalle se le entrega. */
  permisos: ReadonlySet<string>;
}

interface Consulta {
  presupuesto: Presupuesto;
  activos: ReadonlySet<string>;
}

type LoReal = Pick<DatosDelReporte, 'cuentas' | 'contable' | 'compras' | 'sinContabilizar' | 'siembras'>;

export class ConsultarContraReal {
  constructor(private readonly dependencias: DependenciasDeContraReal) {}

  /**
   * Lo presupuestado contra lo gastado, mes por mes. No guarda nada: se calcula al consultar.
   * @throws RecursoNoEncontrado si el presupuesto no existe o no es de la empresa.
   */
  ejecutar(operador: Operador, { presupuestoId, permisos }: SolicitudDeContraReal): Promise<ContraRealDto> {
    const { unidadDeTrabajo, repositorio, modulosActivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const presupuesto = await presupuestoLeido(repositorio, presupuestoId);
      const activos = await modulosActivos.activosPara(operador.cuentaId);
      const datos = await this.datos({ presupuesto, activos });
      return ocultarDetalles(armarContraReal(datos), { fuentes: datos.fuentes, permisos });
    });
  }

  private async datos({ presupuesto, activos }: Consulta): Promise<DatosDelReporte> {
    const { mesInicial, meses, fuenteDelReal } = presupuesto.instantanea();
    const fuentes = fuentesSegun(fuenteDelReal, activos);
    const { plan } = this.dependencias;
    const conCultivos = activos.has('cultivos');
    const rango = { desde: mesInicial, antesDe: desplazarMes(mesInicial, meses) };
    return {
      periodo: { mesInicial, meses },
      fuentes,
      conCultivos,
      conInventarios: activos.has('inventarios'),
      rubros: await plan.rubros(),
      renglones: await plan.renglones(presupuesto.id.valor),
      ...(await this.loReal(rango, { fuentes, conCultivos })),
    };
  }

  /** Solo se lee de los módulos encendidos. */
  private async loReal(
    rango: RangoDelReporte,
    { fuentes, conCultivos }: { fuentes: Fuentes; conCultivos: boolean },
  ): Promise<LoReal> {
    const { contable, compras } = this.dependencias;
    const conContabilidad = fuentes.ingreso === 'contabilidad';
    return {
      cuentas: conContabilidad ? await contable.cuentas() : [],
      contable: conContabilidad ? await contable.movimientos(rango) : [],
      sinContabilizar: fuentes.gasto === 'contabilidad' ? await contable.sinContabilizar(rango) : [],
      siembras: conContabilidad && conCultivos ? await contable.siembras(rango) : null,
      compras: fuentes.compra ? await compras.movimientos(rango) : [],
    };
  }
}
