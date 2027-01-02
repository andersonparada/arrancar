import type { FastifyPluginAsync } from 'fastify';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  MarcarVentaConDocumentoAnulado,
  RechazarDocumentoLigadoAUnaCompra,
} from '../aplicacion/casos-uso/documentos/escuchas-de-los-libros.js';
import { CandadoDeRespaldosDrizzle } from '../infraestructura/persistencia/candado-de-respaldos.drizzle.js';
import {
  ComprasLigadasAlLibroDrizzle,
  MarcadorDeDocumentosAnuladosDrizzle,
} from '../infraestructura/persistencia/lineas-de-compras.drizzle.js';
import { RepositorioComprasDrizzle } from '../infraestructura/persistencia/repositorios-de-salidas.drizzle.js';

function escucharAlLibroDeCompras(unidadDeTrabajo: UnidadDeTrabajo): void {
  const rechazar = new RechazarDocumentoLigadoAUnaCompra({
    unidadDeTrabajo,
    comprasLigadas: new ComprasLigadasAlLibroDrizzle(),
    repositorio: new RepositorioComprasDrizzle(),
  });
  mediador.escuchar('ganaderia', 'libro-de-compras.documento_por_anular', (aviso, operador) =>
    rechazar.ejecutar(operador, { documentoId: aviso.documentoId, causa: aviso.causa }),
  );
  mediador.escuchar('ganaderia', 'libro-de-compras.documento_por_eliminar', (aviso, operador) =>
    rechazar.ejecutar(operador, { documentoId: aviso.documentoId }),
  );
  // El costo de un animal comprado con recibo no cambia solo al llegar su factura: se desliga antes (FAC-LLEGA).
  mediador.escuchar('ganaderia', 'libro-de-compras.recibo_por_respaldar', (aviso, operador) =>
    rechazar.ejecutar(operador, { documentoId: aviso.reciboId }),
  );
}

function escucharALosModulosDeVentas(unidadDeTrabajo: UnidadDeTrabajo): void {
  const marcar = new MarcarVentaConDocumentoAnulado({
    unidadDeTrabajo,
    candado: new CandadoDeRespaldosDrizzle(),
    marcador: new MarcadorDeDocumentosAnuladosDrizzle(),
  });
  const delLibro = (aviso: { documentoId: string }, operador: Operador) =>
    marcar.ejecutar(operador, { modulo: 'libro-de-ventas', documentoId: aviso.documentoId });
  mediador.escuchar('ganaderia', 'libro-de-ventas.documento_por_anular', delLibro);
  mediador.escuchar('ganaderia', 'libro-de-ventas.documento_por_eliminar', delLibro);
  mediador.escuchar('ganaderia', 'cuentas-por-cobrar.venta_por_anular', (aviso, operador) =>
    marcar.ejecutar(operador, { modulo: 'cuentas-por-cobrar', documentoId: aviso.ventaId }),
  );
}

/**
 * Escucha los avisos de los libros por el mediador: el Libro de compras no anula ni elimina un documento ligado a una
 * compra de ganado vigente. El Libro de ventas (con o sin destino) y Ventas y cobros avisan que el documento de una
 * venta de ganado ya no vale (la venta vuelve a «sin documento»). Devuelve un plugin vacío para encajar en la lista de
 * rutas del módulo.
 */
export function escucharALosLibros(): FastifyPluginAsync {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  escucharAlLibroDeCompras(unidadDeTrabajo);
  escucharALosModulosDeVentas(unidadDeTrabajo);
  return async () => {};
}
