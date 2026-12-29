import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { DatosDelDinero, ImpuestosDeLaEmpresa } from '../../../dominio/dinero/entrada.js';
import type { RenglonPrevisto } from '../../../dominio/dinero/previsto.js';
import { desplazarMes } from '../../../dominio/meses.js';
import type {
  ComprasParaDinero,
  ConfiguracionDelDinero,
  LecturaDelPlanDeDinero,
  VecinosDelDinero,
} from '../../puertos/lecturas-del-dinero.js';

export interface DependenciasDeLectura {
  reloj: Reloj;
  modulosActivos: ModulosActivosDeLaCuenta;
  plan: LecturaDelPlanDeDinero;
  compras: ComprasParaDinero;
  vecinos: VecinosDelDinero;
  configuracion: ConfiguracionDelDinero;
}

export interface Consulta {
  meses: number;
  permisos: ReadonlySet<string>;
}

/** Desde lo más viejo previsto o sin declarar y, al menos, el mes anterior. */
function desdeCuando(mesActual: string, impuestos: ImpuestosDeLaEmpresa | null, renglones: RenglonPrevisto[]) {
  const meses = renglones.map(({ mes }) => mes);
  if (impuestos?.primerMesSinDeclarar) meses.push(impuestos.primerMesSinDeclarar);
  return [desplazarMes(mesActual, -1), ...meses].sort()[0]!;
}

/** Junta lo guardado, lo del Libro de compras y lo que responden los demás módulos. Corre en la transacción en curso. */
export class LectorDeDatosDelDinero {
  constructor(private readonly dependencias: DependenciasDeLectura) {}

  async leer(operador: Operador, { meses, permisos }: Consulta): Promise<DatosDelDinero> {
    const { reloj, modulosActivos, plan, vecinos, configuracion } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const mesActual = `${hoy.slice(0, 7)}-01`;
    const renglones = await plan.renglones(desplazarMes(mesActual, meses));
    const activos = await modulosActivos.activosPara(operador.cuentaId);
    const impuestos = activos.has('libro-de-compras') ? await this.impuestos(operador, hoy) : null;
    const desde = desdeCuando(mesActual, impuestos, renglones);
    return {
      hoy,
      meses,
      permisos,
      renglones,
      rubros: await plan.rubros(),
      seguimientos: await plan.seguimientos(),
      ajustes: await plan.ajustes(mesActual),
      parametros: await configuracion.parametros(operador),
      aportes: await vecinos.aportes(operador, { hoy, desde, permisos }),
      impuestos,
      ...(await this.delLibro(activos, desde)),
    };
  }

  /** Sin el Libro de compras no hay compras que consuman, ni retenciones, ni de dónde saber el régimen. */
  private async delLibro(activos: ReadonlySet<string>, desde: string) {
    const { compras } = this.dependencias;
    if (!activos.has('libro-de-compras')) {
      return { compras: [], creditoPorMes: new Map<string, number>(), retencionesPorEnterar: [] };
    }
    return {
      compras: await compras.hechos(desde, activos.has('contabilidad')),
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
