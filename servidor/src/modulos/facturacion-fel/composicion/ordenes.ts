import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { casosDeSolicitudes } from './solicitudes.js';

/** Las órdenes que da Factura electrónica a los módulos que emiten. */
export function atenderOrdenes(compartidas: DependenciasCompartidas): void {
  const { emitir, anular, cancelar, cerrarDelDocumento, estado } = casosDeSolicitudes(compartidas);
  const modulo = 'facturacion-fel';
  mediador.atender(modulo, 'facturacion-fel.revisar_emision', (datos, operador) => emitir.revisar(operador, datos));
  mediador.atender(modulo, 'facturacion-fel.solicitar_emision', (datos, operador) => emitir.ejecutar(operador, datos));
  mediador.atender(modulo, 'facturacion-fel.solicitar_anulacion', (datos, operador) =>
    anular.ejecutar(operador, datos),
  );
  mediador.atender(modulo, 'facturacion-fel.cancelar', (datos, operador) => cancelar.ejecutar(operador, datos));
  mediador.atender(modulo, 'facturacion-fel.cerrar_del_documento', (datos, operador) =>
    cerrarDelDocumento.ejecutar(operador, datos),
  );
  mediador.atender(modulo, 'facturacion-fel.estado', (datos, operador) => estado.ejecutar(operador, datos));
}
