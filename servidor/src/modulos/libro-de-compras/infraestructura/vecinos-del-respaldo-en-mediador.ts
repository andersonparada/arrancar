import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import '../../core/contratos/libro-de-compras-inventario.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { RepartoDeLaRebaja, VecinosDelRespaldo } from '../aplicacion/puertos/puertos-de-respaldo.js';

export class VecinosDelRespaldoEnMediador implements VecinosDelRespaldo {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  exigirCostoLibre(operador: Operador, datos: { reciboId: string; lineaIds: string[] }): Promise<void> {
    return mediador.avisar(operador, 'libro-de-compras.recibo_por_respaldar', datos);
  }

  async rebajarInventario(
    operador: Operador,
    datos: Parameters<VecinosDelRespaldo['rebajarInventario']>[1],
  ): Promise<RepartoDeLaRebaja | null> {
    const activos = await this.modulosActivos.activosPara(operador.cuentaId);
    if (!activos.has('inventarios')) return null;
    return mediador.enviar(operador, 'inventarios.respaldar_recibo', datos);
  }

  deshacerRebajas(operador: Operador, datos: Parameters<VecinosDelRespaldo['deshacerRebajas']>[1]): Promise<void> {
    return mediador.avisar(operador, 'libro-de-compras.respaldo_por_quitar', datos);
  }
}
