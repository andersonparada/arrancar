import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { DatosDelDinero, ImpuestosDeLaEmpresa } from '../../../dominio/dinero/entrada.js';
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

interface Momento {
  operador: Operador;
  hoy: string;
  activos: ReadonlySet<string>;
}

/** Junta lo guardado, lo del Libro de compras y lo que responden los demás módulos. Corre en la transacción en curso. */
export class LectorDeDatosDelDinero {
  constructor(private readonly dependencias: DependenciasDeLectura) {}

  async leer(operador: Operador, { meses, permisos }: Consulta): Promise<DatosDelDinero> {
    const { reloj, modulosActivos, plan, vecinos, configuracion } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    const mesActual = `${hoy.slice(0, 7)}-01`;
    const renglones = await plan.renglones(desplazarMes(mesActual, meses));
    // Los hechos que interesan: desde lo más viejo previsto o, para los impuestos, desde el mes anterior.
    const desde = [desplazarMes(mesActual, -1), ...renglones.map(({ mes }) => mes)].sort()[0]!;
    const activos = await modulosActivos.activosPara(operador.cuentaId);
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
      ...(await this.delLibro({ operador, hoy, activos }, desde)),
    };
  }

  /** Sin el Libro de compras no hay compras que consuman, ni retenciones, ni de dónde saber el régimen. */
  private async delLibro({ operador, hoy, activos }: Momento, desde: string) {
    const { compras } = this.dependencias;
    if (!activos.has('libro-de-compras')) {
      return { compras: [], creditoPorMes: new Map<string, number>(), retencionesPorEnterar: [], impuestos: null };
    }
    return {
      compras: await compras.hechos(desde, activos.has('contabilidad')),
      creditoPorMes: await compras.creditoPorMes(desde),
      retencionesPorEnterar: await compras.retencionesPorEnterar(),
      impuestos: await this.impuestos(operador, hoy),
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
