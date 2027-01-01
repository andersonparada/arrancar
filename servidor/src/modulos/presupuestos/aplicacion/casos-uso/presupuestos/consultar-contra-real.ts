import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { armarContraReal } from '../../../dominio/contra-real/armar-reporte.js';
import { ocultarDetalles } from '../../../dominio/contra-real/detalle-reservado.js';
import type { DatosDelReporte, Fuentes } from '../../../dominio/contra-real/entrada.js';
import { fuentesSegun } from '../../../dominio/contra-real/fuentes.js';
import type { ContraRealDto } from '../../../dominio/contra-real/salida.js';
import { desplazarMes } from '../../../dominio/meses.js';
import { comprasSinFactura, pedidosDelReporte } from '../../../dominio/pedido/en-el-reporte.js';
import { avisosDeLoPedido, mesDe } from '../../../dominio/pedido/lo-pedido.js';
import type { Presupuesto } from '../../../dominio/presupuesto.js';
import type {
  LecturaContable,
  LecturaDeCompras,
  LecturaDelPlan,
  RangoDelReporte,
} from '../../puertos/lecturas-del-reporte.js';
import type { LecturaDeEnlacesContables } from '../../puertos/lecturas-del-dinero.js';
import type { LecturaDeLoPedido } from '../../puertos/lo-pedido.js';
import type { RepositorioPresupuestos } from '../../puertos/repositorio-presupuestos.js';
import { presupuestoLeido } from './dependencias-de-presupuestos.js';

export interface DependenciasDeContraReal {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioPresupuestos;
  modulosActivos: ModulosActivosDeLaCuenta;
  plan: LecturaDelPlan;
  contable: LecturaContable;
  compras: LecturaDeCompras;
  pedido: LecturaDeLoPedido;
  enlaces: LecturaDeEnlacesContables;
  reloj: Reloj;
}

export interface SolicitudDeContraReal {
  presupuestoId: string;
  /** Los del usuario: deciden qué detalle se le entrega. */
  permisos: ReadonlySet<string>;
}

export interface Consulta {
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
      const datos = await this.datos(operador, { presupuesto, activos });
      return ocultarDetalles(armarContraReal(datos), { fuentes: datos.fuentes, permisos });
    });
  }

  /** Lo que se compara; también lo usa el aviso de las órdenes. Corre en la transacción en curso. */
  async datos(operador: Operador, { presupuesto, activos }: Consulta): Promise<DatosDelReporte> {
    const { mesInicial, meses, fuenteDelReal } = presupuesto.instantanea();
    const fuentes = fuentesSegun(fuenteDelReal, activos);
    const { plan } = this.dependencias;
    const conCultivos = activos.has('cultivos');
    const rango = { desde: mesInicial, antesDe: desplazarMes(mesInicial, meses) };
    const datos: DatosDelReporte = {
      periodo: { mesInicial, meses },
      fuentes,
      conCultivos,
      conInventarios: activos.has('inventarios'),
      rubros: await plan.rubros(),
      renglones: await plan.renglones(presupuesto.id.valor),
      ...(await this.loReal(rango, { fuentes, conCultivos })),
    };
    return this.conLoPedido(operador, datos);
  }

  /** Con Órdenes de compra: lo recibido sin factura entra en lo real y lo que falta por llegar, como pedido. */
  private async conLoPedido(operador: Operador, datos: DatosDelReporte): Promise<DatosDelReporte> {
    const { pedido, enlaces, reloj } = this.dependencias;
    const loPedido = await pedido.leer(operador);
    if (!loPedido) return datos;
    const cuentas = datos.fuentes.gasto === 'contabilidad' ? (await enlaces.enlaces()).cuentaDeConceptoDeGasto : null;
    const movimientos = pedidosDelReporte(loPedido, {
      mesActual: mesDe(await reloj.hoy(operador)),
      cuentaDelConcepto: (conceptoId) => cuentas?.get(conceptoId) ?? cuentas?.get(null) ?? null,
    });
    return {
      ...datos,
      compras: datos.fuentes.compra ? [...datos.compras, ...comprasSinFactura(loPedido)] : datos.compras,
      pedido: { movimientos, avisos: avisosDeLoPedido(loPedido) },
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
