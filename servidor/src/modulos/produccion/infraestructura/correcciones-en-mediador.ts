import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../core/contratos/mediador.contratos.js';
import '../../core/contratos/inventarios-correcciones.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { InventarioParaCorrecciones } from '../aplicacion/puertos/entorno-de-correcciones.js';

type Datos<K extends keyof OrdenesEntreModulos> = OrdenesEntreModulos[K]['datos'];

export class CorreccionesEnMediador implements InventarioParaCorrecciones {
  revisarConteos(operador: Operador, datos: Datos<'inventarios.revisar_articulos_ya_contados'>) {
    return mediador.enviar(operador, 'inventarios.revisar_articulos_ya_contados', datos);
  }

  corregir(operador: Operador, datos: Datos<'inventarios.corregir_entrada_de_produccion'>) {
    return mediador.enviar(operador, 'inventarios.corregir_entrada_de_produccion', datos);
  }
}
