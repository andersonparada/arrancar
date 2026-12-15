import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { MetodoDeCosteo } from '../../dominio/costeo/tipos.js';

/** La fecha de inicio de la empresa (`null` si todavía no tiene) y si su carga inicial ya se cerró. */
export interface EstadoDeLaCarga {
  fechaDeInicio: string | null;
  cerrada: boolean;
}

/** La carga inicial de la empresa activa, que vive en Empresas (se pregunta por el mediador). */
export interface CargaInicial {
  obtener(operador: Operador): Promise<EstadoDeLaCarga>;
}

/**
 * Los cierres mensuales del inventario (`inventarios.cierres`, INV-8). Las dos preguntas toman antes el candado compartido
 * del cierre: quien cierra o reabre lo toma exclusivo, así que lo que responden no cambia hasta el fin de la transacción.
 */
export interface MesesCerrados {
  estaCerrado(periodo: string): Promise<boolean>;
  /** Los períodos (`aaaa-mm-01`) cerrados desde `periodo` en adelante, del más antiguo al más reciente. */
  cerradosDesde(periodo: string): Promise<string[]>;
  /** Si ya existe algún cierre mensual (con uno, los saldos iniciales y la fecha de inicio ya no se tocan). */
  hayAlguno(): Promise<boolean>;
  /**
   * Lo mismo que `hayAlguno`, pero sin tomar el candado del cierre. Para quien ya tiene tomada la fila de la carga
   * inicial en otra dirección (el aviso del cambio de fecha de inicio): esa fila ya lo serializa con `CerrarMes`.
   */
  hayAlgunoSinCandado(): Promise<boolean>;
}

/**
 * Si Libro de compras está activo en la cuenta (VCJ-0b). Inventarios funciona sin él: sin el libro no hay bandeja
 * «Por recibir» y las salidas por consumo van a `consumo_interno` en vez de a gasto.
 */
export interface LibroDeComprasActivo {
  estaActivo(operador: Operador): Promise<boolean>;
}

/** Las políticas de la salida a obra de un activo fijo (U-6), de la configuración de la empresa; las dos encendidas por omisión. */
export interface PoliticasDeObra {
  /** `inventarios.salidas.exigir_uso_de_la_obra`: pedir si es material de obra o mercadería para uso propio. */
  exigeUsoDeLaObra(operador: Operador): Promise<boolean>;
  /** `inventarios.salidas.avisar_entradas_sin_documento`: el aviso de entradas sin documento en el mes. */
  avisaEntradasSinDocumento(operador: Operador): Promise<boolean>;
}

/** El método con que arranca la empresa si nadie lo eligió: `inventarios.costeo.metodo_inicial`. */
export interface LectorDelMetodoInicial {
  paraEmpresa(operador: Operador): Promise<MetodoDeCosteo>;
}

/** Si los traslados de la empresa pasan por «en tránsito»: `inventarios.traslados.con_transito` (§6.7). */
export interface LectorDeTransito {
  conTransito(operador: Operador): Promise<boolean>;
}

/**
 * El inventario físico en curso (INV-10, INV-A8): una bodega que se está contando con bloqueo no admite movimientos.
 * La pregunta toma antes el candado compartido de la bodega: quien abre un conteo lo toma exclusivo, así que un
 * movimiento en camino termina antes de que el conteo empiece y uno que llega después ya ve el conteo.
 */
export interface BodegasEnConteo {
  /** @throws BodegaEnConteo si la bodega tiene un conteo en curso que la bloquea (aunque el usuario no lo vea). */
  exigirLibre(bodegaId: string): Promise<void>;
}
