import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-pagar-dinero-guardado.contratos.js';
import type { SalidaParaProveedor } from '../../core/contratos/cuentas-por-pagar-dinero-guardado.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DineroGuardadoDeVentas } from '../aplicacion/puertos/puertos-del-dinero-guardado.js';
import { DineroGuardadoNoDisponible } from '../dominio/errores-de-pagos-con-lo-guardado.js';

/** Las órdenes a quien guarda el efectivo de las ventas van por el mediador: este módulo no lo importa. */
export class DineroGuardadoEnMediador implements DineroGuardadoDeVentas {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  async exigirDisponible({ cuentaId }: Operador): Promise<void> {
    const activos = await this.modulosActivos.activosPara(cuentaId);
    if (!activos.has('cuentas-por-cobrar')) throw new DineroGuardadoNoDisponible();
  }

  async sacar(operador: Operador, salida: SalidaParaProveedor): Promise<void> {
    await mediador.enviar(operador, 'cuentas-por-cobrar.sacar_para_proveedor', salida);
  }
}
