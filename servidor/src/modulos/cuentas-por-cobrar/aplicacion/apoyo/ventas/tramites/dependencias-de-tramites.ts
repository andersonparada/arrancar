import type { Operador } from '../../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioDeDocumentos } from '../../../puertos/puertos-de-documentos.js';
import type { VentasConCertificadorLeidas } from '../../../puertos/puertos-de-factura-electronica.js';
import type {
  AnulacionesDelCertificador,
  AvisoDeAnulacionDelPasado,
  TramitesFel,
} from '../../../puertos/puertos-de-tramites-fel.js';
import type { SolicitudesDeNotas } from '../../devoluciones-de-venta/certificada/dependencias.js';
import type { FacturasDeLasNotas } from '../../notas-de-venta/dependencias.js';
import type { NotasDeVenta } from '../../../puertos/puertos-de-notas-de-venta.js';
import type { LiberadorDelCargo } from '../../avisos/liberador-del-cargo.js';
import type { DependenciasDeAnularVenta } from '../dependencias-de-ventas.js';

export const RECURSO_DE_TRAMITES = 'cuentas-por-cobrar.tramites-fel';

/** Lo que necesita anular una venta cuya factura emitió el certificador (§8.4). */
export type DependenciasDeTramites = DependenciasDeAnularVenta & {
  tramites: TramitesFel;
  avisoDelPasado: AvisoDeAnulacionDelPasado;
  anulaciones: AnulacionesDelCertificador;
  /** Las notas de devolución que rechazó el certificador: al anular la venta ya no se repiten. */
  notasDeDevolucion: Pick<SolicitudesDeNotas, 'cerrar'>;
  /** Las notas de débito y rebajas rechazadas: también se cierran al anular la venta. */
  notasDeVenta: Pick<NotasDeVenta, 'deLaVenta'>;
  facturasDeLasNotas: Pick<FacturasDeLasNotas, 'cerrar'>;
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'aislar'>;
  ventasCertificadas: VentasConCertificadorLeidas;
  plazoDeAnulacion: { diasParaConsumidorFinal(operador: Operador): Promise<number> };
  /** Para dejar anulada la factura aunque el dinero o la mercadería queden por completar. */
  liberador: LiberadorDelCargo;
  documentosDeCartera: Pick<RepositorioDeDocumentos, 'buscarPorId'>;
};
