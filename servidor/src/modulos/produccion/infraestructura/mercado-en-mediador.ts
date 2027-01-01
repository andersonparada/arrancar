import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import '../../core/contratos/cuentas-por-cobrar.contratos.js';
import '../../core/contratos/inventarios-produccion.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { MercadoDelLote, PrecioDeVenta } from '../aplicacion/puertos/mercado-del-lote.js';

export class MercadoDelLoteEnMediador implements MercadoDelLote {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async preciosDeVentas(operador: Operador, articuloIds: string[]): Promise<PrecioDeVenta[]> {
    if (!(await this.modulosActivos.activosPara(operador.cuentaId)).has('cuentas-por-cobrar')) return [];
    return (await mediador.enviar(operador, 'cuentas-por-cobrar.precios_de_articulos', { articuloIds })).precios;
  }

  async ivaDentroDelPrecio(operador: Operador, fecha: string): Promise<number> {
    const { conDebito } = await mediador.enviar(operador, 'inventarios.regimen_de_iva_en', { fecha });
    if (!conDebito) return 0;
    const { cuentaId, empresaId } = operador;
    return configuracion.lector.obtener<number>('libro-de-compras.iva.tasa', { cuentaId, empresaId });
  }
}
