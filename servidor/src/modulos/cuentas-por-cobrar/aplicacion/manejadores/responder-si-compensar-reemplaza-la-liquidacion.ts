import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ModulosActivosDeLaCuenta } from '../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../guardia-de-funciones.js';
import type { FuncionesDeLaEmpresa } from '../puertos/puertos-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  funciones: FuncionesDeLaEmpresa;
  modulosActivos: ModulosActivosDeLaCuenta;
  /** Si Compensar ya se ofrece (deja de estar en preparación cuando exista su partida contable). */
  compensarSeOfrece: () => boolean;
}

/**
 * Responde la orden `cuentas-por-cobrar.compensacion_reemplaza_a_la_liquidacion` (COMP §5.9): si una venta que hoy se
 * liquidaría como «compensación» en Libro de ventas puede entrar a la cartera y compensarse de verdad, así no se rebaja
 * dos veces. Pide lo que Compensar necesita: que se ofrezca, la cartera encendida y Cuentas por pagar activo.
 */
export class ResponderSiCompensarReemplazaLaLiquidacion extends CasoDeUsoConFuncion<
  Record<string, never>,
  { reemplaza: boolean }
> {
  readonly requisito = exento('Solo lee si la cartera está encendida; no escribe nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<{ reemplaza: boolean }> {
    const { compensarSeOfrece, funciones, modulosActivos } = this.dependencias;
    if (!compensarSeOfrece() || !(await funciones.leer())?.cartera) return { reemplaza: false };
    return { reemplaza: (await modulosActivos.activosPara(operador.cuentaId)).has('cuentas-por-pagar') };
  }
}
