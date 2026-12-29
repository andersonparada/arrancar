import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../core/contratos/mediador.contratos.js';
import '../../../core/contratos/inventarios-produccion.contratos.js';
import '../../../core/contratos/inventarios-perdidas.contratos.js';
import '../../../core/contratos/inventarios.contratos.js';
import type { RenglonMedido, RenglonPorMedir } from './inventario-para-recetas.js';

type Datos<K extends keyof OrdenesEntreModulos> = OrdenesEntreModulos[K]['datos'];
type Respuesta<K extends keyof OrdenesEntreModulos> = OrdenesEntreModulos[K]['respuesta'];

/** Todo lo que un lote le pide a Inventarios, en la transacción del lote. */
export interface InventarioParaOrdenes {
  medir(operador: Operador, renglones: RenglonPorMedir[], aceptarInactivos?: boolean): Promise<RenglonMedido[]>;
  tomarCandados(operador: Operador, datos: Datos<'inventarios.tomar_candados_de_produccion'>): Promise<void>;
  exigirMesAbierto(operador: Operador, fecha: string): Promise<void>;
  proponerLotes(
    operador: Operador,
    datos: Datos<'inventarios.proponer_lotes'>,
  ): Promise<Respuesta<'inventarios.proponer_lotes'>['renglones']>;
  sacar(
    operador: Operador,
    datos: Datos<'inventarios.registrar_salida_a_produccion'>,
  ): Promise<Respuesta<'inventarios.registrar_salida_a_produccion'>>;
  meter(
    operador: Operador,
    datos: Datos<'inventarios.registrar_entrada_de_produccion'>,
  ): Promise<Respuesta<'inventarios.registrar_entrada_de_produccion'>>;
  anotarPerdida(
    operador: Operador,
    datos: Datos<'inventarios.registrar_perdida_de_produccion'>,
  ): Promise<Respuesta<'inventarios.registrar_perdida_de_produccion'>>;
  anularPerdida(
    operador: Operador,
    datos: Datos<'inventarios.anular_perdida_de_produccion'>,
  ): Promise<Respuesta<'inventarios.anular_perdida_de_produccion'>>;
  /** Sube o baja el costo de la entrada de un lote; lo ya salido se reparte solo. */
  ajustarCosto(
    operador: Operador,
    datos: Datos<'inventarios.ajustar_costo_de_origen'>,
  ): Promise<Respuesta<'inventarios.ajustar_costo_de_origen'>>;
  anularDocumento(operador: Operador, datos: Datos<'inventarios.anular_documento_de_origen'>): Promise<void>;
}
