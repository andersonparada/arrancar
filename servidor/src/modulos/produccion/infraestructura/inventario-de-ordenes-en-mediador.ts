import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../core/contratos/mediador.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { InventarioParaOrdenes } from '../aplicacion/puertos/inventario-para-ordenes.js';
import { InventarioEnMediador } from './inventario-en-mediador.js';

type Datos<K extends keyof OrdenesEntreModulos> = OrdenesEntreModulos[K]['datos'];

/** Las órdenes de un lote, por el mediador. */
export class InventarioDeOrdenesEnMediador extends InventarioEnMediador implements InventarioParaOrdenes {
  async tomarCandados(operador: Operador, datos: Datos<'inventarios.tomar_candados_de_produccion'>) {
    await mediador.enviar(operador, 'inventarios.tomar_candados_de_produccion', datos);
  }

  async exigirMesAbierto(operador: Operador, fecha: string) {
    await mediador.enviar(operador, 'inventarios.exigir_mes_abierto', { fecha });
  }

  async proponerLotes(operador: Operador, datos: Datos<'inventarios.proponer_lotes'>) {
    return (await mediador.enviar(operador, 'inventarios.proponer_lotes', datos)).renglones;
  }

  sacar(operador: Operador, datos: Datos<'inventarios.registrar_salida_a_produccion'>) {
    return mediador.enviar(operador, 'inventarios.registrar_salida_a_produccion', datos);
  }

  meter(operador: Operador, datos: Datos<'inventarios.registrar_entrada_de_produccion'>) {
    return mediador.enviar(operador, 'inventarios.registrar_entrada_de_produccion', datos);
  }

  anotarPerdida(operador: Operador, datos: Datos<'inventarios.registrar_perdida_de_produccion'>) {
    return mediador.enviar(operador, 'inventarios.registrar_perdida_de_produccion', datos);
  }

  anularPerdida(operador: Operador, datos: Datos<'inventarios.anular_perdida_de_produccion'>) {
    return mediador.enviar(operador, 'inventarios.anular_perdida_de_produccion', datos);
  }

  ajustarCosto(operador: Operador, datos: Datos<'inventarios.ajustar_costo_de_origen'>) {
    return mediador.enviar(operador, 'inventarios.ajustar_costo_de_origen', datos);
  }

  async anularDocumento(operador: Operador, datos: Datos<'inventarios.anular_documento_de_origen'>) {
    await mediador.enviar(operador, 'inventarios.anular_documento_de_origen', datos);
  }
}
