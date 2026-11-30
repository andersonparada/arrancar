import type { FastifyPluginAsync } from 'fastify';
import type { Auditoria } from '../../core/compartido/aplicacion/auditoria.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/cuentas-por-cobrar.contratos.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularPorAviso } from '../aplicacion/casos-uso/avisos/anular-por-aviso.js';
import { EliminarPorAviso } from '../aplicacion/casos-uso/avisos/eliminar-por-aviso.js';
import { CambiarVencimiento } from '../aplicacion/casos-uso/documentos/cambiar-vencimiento.js';
import { ListarDocumentos } from '../aplicacion/casos-uso/documentos/listar-documentos.js';
import { ObtenerDocumento } from '../aplicacion/casos-uso/documentos/obtener-documento.js';
import { RegistrarContrasenaDelCliente } from '../aplicacion/casos-uso/documentos/registrar-contrasena.js';
import { RecibirDocumento } from '../aplicacion/casos-uso/recibir-documento.js';
import type { RepositorioDeDocumentos } from '../aplicacion/puertos/puertos-de-documentos.js';
import { DocumentosControlador } from '../http/documentos.controlador.js';
import { rutasDeDocumentos } from '../http/documentos.rutas.js';
import { CondicionesDeClientesDrizzle } from '../infraestructura/persistencia/condiciones-de-clientes.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { DatosDelLibroDrizzle } from '../infraestructura/persistencia/datos-del-libro.drizzle.js';
import { FuncionesDeLaCarteraDrizzle } from '../infraestructura/persistencia/funciones-de-la-cartera.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SaldosDeClientesDrizzle } from '../infraestructura/persistencia/saldos-de-clientes.drizzle.js';
import { PlazoPorOmisionEnConfiguracion } from '../infraestructura/plazo-por-omision-en-configuracion.js';

/**
 * Raíz de composición de los documentos por cobrar: el único lugar donde se eligen las implementaciones concretas.
 * Registra en el mediador la orden `recibir_documento` y los avisos de baja de Libro de ventas (corren dentro de su
 * transacción, sin permisos propios: el permiso lo exigió la ruta de origen) y devuelve las rutas de consulta y corrección.
 */
export function rutasDeDocumentosComponidas(): FastifyPluginAsync {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  const documentos = new RepositorioDeDocumentosDrizzle();
  const consultas = new ConsultasDeDocumentosDrizzle();
  atenderOrdenesYAvisos({ unidadDeTrabajo, documentos, auditoria });
  const paraEditar = { unidadDeTrabajo, documentos, consultas, reloj, auditoria };
  return rutasDeDocumentos(
    new DocumentosControlador({
      listar: new ListarDocumentos({ unidadDeTrabajo, consultas, reloj }),
      obtener: new ObtenerDocumento({ unidadDeTrabajo, consultas, reloj }),
      cambiarVencimiento: new CambiarVencimiento(paraEditar),
      registrarContrasena: new RegistrarContrasenaDelCliente(paraEditar),
    }),
  );
}

interface PiezasDeLasOrdenes {
  unidadDeTrabajo: UnidadDeTrabajo;
  documentos: RepositorioDeDocumentos;
  auditoria: Auditoria;
}

function atenderOrdenesYAvisos({ unidadDeTrabajo, documentos, auditoria }: PiezasDeLasOrdenes): void {
  const recibir = new RecibirDocumento({
    unidadDeTrabajo,
    documentos,
    condiciones: new CondicionesDeClientesDrizzle(),
    libro: new DatosDelLibroDrizzle(),
    funciones: new FuncionesDeLaCarteraDrizzle(),
    saldos: new SaldosDeClientesDrizzle(),
    plazo: new PlazoPorOmisionEnConfiguracion(),
  });
  const movimientos = new MovimientosDeDocumentosDrizzle();
  const anular = new AnularPorAviso({ unidadDeTrabajo, documentos, movimientos, auditoria });
  const eliminar = new EliminarPorAviso({ unidadDeTrabajo, documentos });
  const modulo = 'cuentas-por-cobrar';
  mediador.atender(modulo, 'cuentas-por-cobrar.recibir_documento', (documento, operador) =>
    recibir.ejecutar(operador, documento),
  );
  mediador.escuchar(modulo, 'libro-de-ventas.documento_por_anular', (aviso, operador) =>
    anular.ejecutar(operador, aviso),
  );
  mediador.escuchar(modulo, 'libro-de-ventas.documento_por_eliminar', (aviso, operador) =>
    eliminar.ejecutar(operador, aviso),
  );
}
