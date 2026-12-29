import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { OrdenesEntreModulos } from '../../../../../core/contratos/mediador.contratos.js';
import type { MovimientoDelKardex } from '../../../../dominio/costeo/movimientos-del-kardex.js';
import type { SalidaDevolvible } from '../../../../dominio/devolucion-de-venta.js';
import type { DocumentoGuardado } from '../../../puertos/repositorio-de-documentos.js';
import type { ArchivosDeSoporte } from '../../../puertos/soporte-y-factura.js';
import type { DependenciasDeAjustes } from '../../ajustes/dependencias-de-ajustes.js';
import type { DependenciasDeVentas } from '../dependencias-de-ventas.js';

export type DatosDeReclasificacion = OrdenesEntreModulos['inventarios.reclasificar_salida_por_venta']['datos'] & {
  /** Lo que dicen los ajustes; sin ella, que la venta se anuló. */
  observaciones?: string;
};

/** La orden junta el kardex, los ajustes y las salidas de venta, y comprueba permisos del módulo. */
export interface DependenciasDeReclasificacion extends DependenciasDeAjustes, DependenciasDeVentas {
  permisos: { tiene(operador: Operador, permiso: string): Promise<boolean> };
  /** El acta de una merma la subió antes quien anula la venta. */
  archivos: ArchivosDeSoporte;
}

/** La salida por venta vigente de un origen, con sus movimientos en el orden en que salieron. */
export interface SalidaPorReemplazar {
  origenId: string;
  documento: DocumentoGuardado;
  /** Lo que queda por devolver de cada movimiento: siempre mayor que cero. */
  renglones: (SalidaDevolvible & { porDevolver: bigint })[];
  movimientos: readonly MovimientoDelKardex[];
}

/** Lo que un ajuste de faltante necesita de una salida: de qué documento viene y qué se declara perdido. */
export type SalidaPorAjustar = Pick<SalidaPorReemplazar, 'origenId' | 'documento'> & {
  renglones: Pick<SalidaPorReemplazar['renglones'][number], 'articuloId' | 'loteId' | 'porDevolver'>[];
};

/** Lo que se acaba de registrar para reemplazar una salida. */
export interface Reemplazo {
  documento: DocumentoGuardado;
  ajuste: { id: string; numero: number } | null;
  avisos: string[];
}
