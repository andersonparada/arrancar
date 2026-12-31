import { ESCENARIOS_DE_EXENCION } from '../dominio/catalogo-de-la-sat/frases.js';
import type { DependenciasCompartidas } from '../../core/compartido/aplicacion/dependencias-compartidas.js';
import {
  crearArchivosXml,
  crearDocumentosProtegidos,
} from '../../core/archivos/infraestructura/documentos-protegidos.js';
import '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import '../../core/contratos/facturacion-fel-cambio.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { FacturaDelDocumento } from '../aplicacion/casos-uso/solicitudes/factura-del-documento.js';
import { FacturasDeDocumentosDrizzle } from '../infraestructura/persistencia/facturas-de-documentos.drizzle.js';
import { casosDeSolicitudes } from './solicitudes.js';

/** Las órdenes que da Factura electrónica a los módulos que emiten. */
export function atenderOrdenes(compartidas: DependenciasCompartidas): void {
  const { emitir, emitirDeNuevo, anular, cancelar, cerrarDelDocumento, resolverRechazada, estado } =
    casosDeSolicitudes(compartidas);
  const modulo = 'facturacion-fel';
  mediador.atender(modulo, 'facturacion-fel.revisar_emision', (datos, operador) => emitir.revisar(operador, datos));
  mediador.atender(modulo, 'facturacion-fel.solicitar_emision', (datos, operador) => emitir.ejecutar(operador, datos));
  mediador.atender(modulo, 'facturacion-fel.emitir_de_nuevo', (datos, operador) =>
    emitirDeNuevo.ejecutar(operador, datos),
  );
  mediador.atender(modulo, 'facturacion-fel.solicitar_anulacion', (datos, operador) =>
    anular.ejecutar(operador, datos),
  );
  mediador.atender(modulo, 'facturacion-fel.cancelar', (datos, operador) => cancelar.ejecutar(operador, datos));
  mediador.atender(modulo, 'facturacion-fel.cerrar_del_documento', (datos, operador) =>
    cerrarDelDocumento.ejecutar(operador, datos),
  );
  mediador.atender(modulo, 'facturacion-fel.resolver_rechazada', (datos, operador) =>
    resolverRechazada.ejecutar(operador, datos),
  );
  mediador.atender(modulo, 'facturacion-fel.estado', (datos, operador) => estado.ejecutar(operador, datos));
  atenderLecturas(compartidas);
}

/** Lo que el dueño de un documento lee de su factura. */
function atenderLecturas({ unidadDeTrabajo }: DependenciasCompartidas): void {
  mediador.responder('facturacion-fel', 'facturacion-fel.escenarios_de_exencion', () =>
    Promise.resolve(ESCENARIOS_DE_EXENCION),
  );
  const factura = new FacturaDelDocumento({
    unidadDeTrabajo,
    facturas: new FacturasDeDocumentosDrizzle(),
    documentos: crearDocumentosProtegidos(),
    xml: crearArchivosXml(),
  });
  const modulo = 'facturacion-fel';
  // Se pregunta a los módulos instalados: el XML se baja también con Factura electrónica apagada.
  mediador.responder(modulo, 'facturacion-fel.xml_guardado', (datos, operador) =>
    factura.archivo(operador, { ...datos, tipo: 'xml' }),
  );
  mediador.responder(modulo, 'facturacion-fel.sustituidas', ({ autorizaciones }, operador) =>
    factura.sustituidas(operador, autorizaciones),
  );
  mediador.atender(modulo, 'facturacion-fel.estado_del_documento', (datos, operador) =>
    factura.estado(operador, datos),
  );
  mediador.atender(modulo, 'facturacion-fel.archivo_del_documento', (datos, operador) =>
    factura.archivo(operador, datos),
  );
}
