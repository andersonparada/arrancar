import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { DatosDelDinero, EnlacesContables, ImpuestosDeLaEmpresa } from '../../../dominio/dinero/entrada.js';
import type { RenglonPrevisto } from '../../../dominio/dinero/previsto.js';
import type { Seguimiento } from '../../../dominio/dinero/seguimiento.js';
import { desplazarMes } from '../../../dominio/meses.js';
import { conLoPedido } from '../../../dominio/pedido/en-el-dinero.js';
import type {
  ComprasParaDinero,
  ConfiguracionDelDinero,
  LecturaDeEnlacesContables,
  LecturaDelPlanDeDinero,
  VecinosDelDinero,
} from '../../puertos/lecturas-del-dinero.js';
import type { LecturaDeLoPedido } from '../../puertos/lo-pedido.js';

export interface DependenciasDeLectura {
  reloj: Reloj;
  modulosActivos: ModulosActivosDeLaCuenta;
  plan: LecturaDelPlanDeDinero;
  compras: ComprasParaDinero;
  contabilidad: LecturaDeEnlacesContables;
  vecinos: VecinosDelDinero;
  configuracion: ConfiguracionDelDinero;
  pedido: LecturaDeLoPedido;
}

export interface Consulta {
  meses: number;
  permisos: ReadonlySet<string>;
}

/** Más meses de los que dura cualquier presupuesto principal: hace falta todo lo previsto, también lo movido. */
const TODOS_LOS_MESES = 240;

interface Guardado {
  impuestos: ImpuestosDeLaEmpresa | null;
  renglones: RenglonPrevisto[];
  seguimientos: Seguimiento[];
}

/** Desde lo más viejo previsto, movido o sin declarar y, al menos, el mes anterior. */
function desdeCuando(mesActual: string, { impuestos, renglones, seguimientos }: Guardado) {
  const meses = renglones.map(({ mes }) => mes);
  meses.push(...seguimientos.flatMap(({ mesNuevo }) => mesNuevo ?? []));
  if (impuestos?.primerMesSinDeclarar) meses.push(impuestos.primerMesSinDeclarar);
  return [desplazarMes(mesActual, -1), ...meses].sort()[0]!;
}

/** Junta lo guardado, lo del Libro de compras y lo que responden los demás módulos. Corre en la transacción en curso. */
export class LectorDeDatosDelDinero {
  constructor(private readonly dependencias: DependenciasDeLectura) {}

  async leer(operador: Operador, { meses, permisos }: Consulta): Promise<DatosDelDinero> {
    const { reloj, modulosActivos, plan, vecinos, configuracion, contabilidad } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const mesActual = `${hoy.slice(0, 7)}-01`;
    const activos = await modulosActivos.activosPara(operador.cuentaId);
    const guardado: Guardado = {
      impuestos: activos.has('libro-de-compras') ? await this.impuestos(operador, hoy) : null,
      renglones: await plan.renglones(desplazarMes(mesActual, TODOS_LOS_MESES)),
      seguimientos: await plan.seguimientos(),
    };
    const desde = desdeCuando(mesActual, guardado);
    const enlaces = activos.has('contabilidad') ? await contabilidad.enlaces() : null;
    const datos: DatosDelDinero = {
      ...{ hoy, meses, permisos, ...guardado, contabilidad: enlaces },
      conVentas: activos.has('libro-de-ventas') || activos.has('cuentas-por-cobrar'),
      conInventarios: activos.has('inventarios'),
      rubros: await plan.rubros(),
      ajustes: await plan.ajustes(mesActual),
      parametros: await configuracion.parametros(operador),
      aportes: await vecinos.aportes(operador, { hoy, desde, permisos }),
      ...(await this.delLibro(activos, { desde, enlaces })),
    };
    return conLoPedido(datos, await this.dependencias.pedido.leer(operador));
  }

  /** Sin el Libro de compras no hay compras que consuman, ni retenciones, ni de dónde saber el régimen. */
  private async delLibro(
    activos: ReadonlySet<string>,
    { desde, enlaces }: { desde: string; enlaces: EnlacesContables | null },
  ) {
    const { compras } = this.dependencias;
    if (!activos.has('libro-de-compras')) {
      return { compras: [], creditoPorMes: new Map<string, number>(), retencionesPorEnterar: [] };
    }
    return {
      compras: await compras.hechos(desde, enlaces),
      creditoPorMes: await compras.creditoPorMes(desde),
      retencionesPorEnterar: await compras.retencionesPorEnterar(),
    };
  }

  private async impuestos(operador: Operador, hoy: string): Promise<ImpuestosDeLaEmpresa> {
    const { compras, vecinos, configuracion } = this.dependencias;
    return {
      regimen: await vecinos.regimenEn(operador, hoy),
      tasas: await configuracion.tasas(operador),
      ...(await compras.declarado()),
    };
  }
}
