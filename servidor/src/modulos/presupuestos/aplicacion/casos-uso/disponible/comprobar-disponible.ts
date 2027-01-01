import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ConsultaDeDisponible, RubroExcedido } from '../../../../core/contratos/presupuestos-pedido.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { rubrosPasados } from '../../../dominio/contra-real/excedidos.js';
import { mesEsperado, mesDe } from '../../../dominio/pedido/lo-pedido.js';
import type { LecturaDeEnlacesContables } from '../../puertos/lecturas-del-dinero.js';
import type { LecturaDelPlan } from '../../puertos/lecturas-del-reporte.js';
import type { RepositorioPresupuestos } from '../../puertos/repositorio-presupuestos.js';
import type { ConsultarContraReal } from '../presupuestos/consultar-contra-real.js';
import { presupuestoLeido } from '../presupuestos/dependencias-de-presupuestos.js';

interface Dependencias {
  reloj: Reloj;
  modulosActivos: ModulosActivosDeLaCuenta;
  plan: LecturaDelPlan;
  repositorio: RepositorioPresupuestos;
  contraReal: ConsultarContraReal;
  enlaces: LecturaDeEnlacesContables;
}

/** Los montos del presupuesto son reservados. */
const VE_PRESUPUESTOS = 'presupuestos.presupuestos.ver';

export class ComprobarDisponible {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * Los rubros del presupuesto principal que quedan pasados con lo de una orden. Corre en la transacción de quien
   * pregunta; sin presupuesto principal para ese mes no hay nada que decir.
   */
  async ejecutar(operador: Operador, consulta: ConsultaDeDisponible): Promise<RubroExcedido[]> {
    const { reloj, plan, repositorio, modulosActivos, contraReal } = this.dependencias;
    const [primera] = consulta.lineas;
    if (!primera) return [];
    const mes = mesEsperado(primera.fecha, mesDe(await reloj.hoy(operador)));
    const presupuestoId = await plan.principalDel(mes);
    if (!presupuestoId) return [];
    const presupuesto = await presupuestoLeido(repositorio, presupuestoId);
    const activos = await modulosActivos.activosPara(operador.cuentaId);
    const datos = await contraReal.datos(operador, { presupuesto, activos });
    const cuentas = await this.cuentas(activos);
    const lineas = consulta.lineas.map((linea) => ({ ...linea, cuentaId: cuentas(linea.conceptoId) }));
    const veMontos = consulta.permisos.has(VE_PRESUPUESTOS);
    return rubrosPasados(datos, { lineas, yaContadas: consulta.yaContadas }).map(({ rubro, porCentavos }) => ({
      rubro,
      porCentavos: veMontos ? porCentavos : null,
    }));
  }

  private async cuentas(activos: ReadonlySet<string>): Promise<(conceptoId: string) => string | null> {
    if (!activos.has('contabilidad')) return () => null;
    const { cuentaDeConceptoDeGasto } = await this.dependencias.enlaces.enlaces();
    return (id) => cuentaDeConceptoDeGasto.get(id) ?? cuentaDeConceptoDeGasto.get(null) ?? null;
  }
}
