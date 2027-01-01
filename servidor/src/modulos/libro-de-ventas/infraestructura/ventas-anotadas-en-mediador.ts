import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import type {
  BusquedaDeVentasPorLigar,
  LigaPreparada,
  PeticionDeLiga,
  VentasPorLigar,
} from '../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { VentasAnotadas } from '../aplicacion/puertos/puertos-de-ligas.js';

export class VentasAnotadasEnMediador implements VentasAnotadas {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  async activo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('cuentas-por-cobrar');
  }

  buscar(operador: Operador, busqueda: BusquedaDeVentasPorLigar): Promise<VentasPorLigar> {
    return mediador.enviar(operador, 'cuentas-por-cobrar.ventas_por_ligar', busqueda);
  }

  preparar(operador: Operador, peticion: PeticionDeLiga): Promise<LigaPreparada> {
    return mediador.enviar(operador, 'cuentas-por-cobrar.preparar_liga', peticion);
  }

  async guardar(operador: Operador, datos: { documentoId: string; ventaIds: string[]; fecha: string }): Promise<void> {
    await mediador.enviar(operador, 'cuentas-por-cobrar.guardar_liga', datos);
  }
}
