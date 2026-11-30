import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { Mediador } from '../../core/mediador/aplicacion/mediador.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ModulosDeOrigen } from '../aplicacion/puertos/modulos-de-origen.js';

const MODULO_CUENTAS_POR_COBRAR = 'cuentas-por-cobrar';

/**
 * Lo dicen los módulos activos de la cuenta (los mismos que consulta el mediador). Con una excepción (§24.6-C):
 * Ventas y cobros activo pero con la cartera apagada **no cuenta como origen** en `activos()`, porque nadie
 * registraría los conceptos que Bancos le reserva (cobro, devolución y cheque rechazado) y tampoco se podrían elegir
 * a mano. `estaActivo()` sí lee el módulo tal cual: quien revisa cambios debe seguir avisándole.
 */
export class ModulosDeOrigenEnModulosActivos implements ModulosDeOrigen {
  constructor(
    private readonly modulosActivos: ModulosActivosDeLaCuenta,
    private readonly ordenes: Pick<Mediador, 'enviar'> = mediador,
  ) {}

  async estaActivo({ cuentaId }: Operador, modulo: string): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has(modulo);
  }

  async activos(operador: Operador): Promise<ReadonlySet<string>> {
    const activos = await this.modulosActivos.activosPara(operador.cuentaId);
    if (!activos.has(MODULO_CUENTAS_POR_COBRAR)) return activos;
    const { admite } = await this.ordenes.enviar(operador, 'cuentas-por-cobrar.admite_documentos_nuevos', {});
    return admite ? activos : new Set([...activos].filter((modulo) => modulo !== MODULO_CUENTAS_POR_COBRAR));
  }
}
