import type { FastifyPluginAsync } from 'fastify';
import type { Auditoria } from '../../core/compartido/aplicacion/auditoria.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/cuentas-por-cobrar.contratos.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { atenderLigas } from './ligas.js';
import { DeshacerElTraslado } from '../aplicacion/apoyo/documentos/deshacer-el-traslado.js';
import { LiberadorDelCargo } from '../aplicacion/apoyo/avisos/liberador-del-cargo.js';
import { AnularPorAviso } from '../aplicacion/casos-uso/avisos/anular-por-aviso.js';
import { EliminarPorAviso } from '../aplicacion/casos-uso/avisos/eliminar-por-aviso.js';
import { CambiarVencimiento } from '../aplicacion/casos-uso/documentos/cambiar-vencimiento.js';
import { ListarDocumentos } from '../aplicacion/casos-uso/documentos/listar-documentos.js';
import { ObtenerDocumento } from '../aplicacion/casos-uso/documentos/obtener-documento.js';
import { RegistrarContrasenaDelCliente } from '../aplicacion/casos-uso/documentos/registrar-contrasena.js';
import { AplicarAbonoRecibido } from '../aplicacion/apoyo/aplicaciones/aplicar-abono-recibido.js';
import { RecibirDocumento } from '../aplicacion/casos-uso/recibir-documento.js';
import type { ConsultasDeDocumentos } from '../aplicacion/puertos/puertos-de-consultas.js';
import type { RepositorioDeDocumentos } from '../aplicacion/puertos/puertos-de-documentos.js';
import { DocumentosControlador } from '../http/documentos.controlador.js';
import { rutasDeDocumentos } from '../http/documentos.rutas.js';
import { CondicionesDeClientesDrizzle } from '../infraestructura/persistencia/condiciones-de-clientes.drizzle.js';
import { CabidaDeMovimientosDrizzle } from '../infraestructura/persistencia/cabida-de-movimientos.drizzle.js';
import { ConsultasDeDocumentosDrizzle } from '../infraestructura/persistencia/consultas-de-documentos.drizzle.js';
import { DatosDelLibroDrizzle } from '../infraestructura/persistencia/datos-del-libro.drizzle.js';
import { FuncionesDeLaCarteraDrizzle } from '../infraestructura/persistencia/funciones-de-la-cartera.drizzle.js';
import { MovimientosDeDocumentosDrizzle } from '../infraestructura/persistencia/movimientos-de-documentos.drizzle.js';
import { TrasladosDeDeudaDrizzle } from '../infraestructura/persistencia/traslados-de-deuda.drizzle.js';
import { TrasladoDeLaDeuda } from '../aplicacion/apoyo/documentos/traslado-de-la-deuda.js';
import { RepositorioDeDocumentosDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos.drizzle.js';
import { SaldosAlCorteDrizzle } from '../infraestructura/persistencia/saldos-al-corte.drizzle.js';
import { RepositorioDeAplicacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-aplicaciones.drizzle.js';
import { LibroDeVentasEnMediador } from '../infraestructura/libro-de-ventas-en-mediador.js';
import { PlazoPorOmisionEnConfiguracion } from '../infraestructura/plazo-por-omision-en-configuracion.js';
import { ConsultasDeAplicacionesDrizzle } from '../infraestructura/persistencia/consultas-de-aplicaciones.drizzle.js';
import { ConsultasDeCobrosDrizzle } from '../infraestructura/persistencia/consultas-de-cobros.drizzle.js';
import { RepositorioDeAjustesDrizzle } from '../infraestructura/persistencia/repositorio-de-ajustes.drizzle.js';
import { RepositorioDeCrucesDrizzle } from '../infraestructura/persistencia/repositorio-de-cruces.drizzle.js';
import { SaldosDeCobrosDrizzle } from '../infraestructura/persistencia/saldos-de-cobros.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';
import type { GuardiaDeFunciones } from '../aplicacion/guardia-de-funciones.js';

/**
 * Raíz de composición de los documentos por cobrar: el único lugar donde se eligen las implementaciones concretas.
 * Registra en el mediador la orden `recibir_documento` y los avisos de baja de Libro de ventas (corren dentro de su
 * transacción, sin permisos propios: el permiso lo exigió la ruta de origen) y devuelve las rutas de consulta y corrección.
 */
export function rutasDeDocumentosComponidas(): FastifyPluginAsync {
  const guardia = guardiaDeFunciones();
  const { auditoria, reloj } = dependenciasCompartidas();
  const documentos = new RepositorioDeDocumentosDrizzle();
  const consultas = new ConsultasDeDocumentosDrizzle();
  atenderOrdenesYAvisos({ guardia, documentos, consultas, auditoria });
  atenderLigas();
  const paraEditar = { guardia, documentos, consultas, reloj, auditoria };
  return rutasDeDocumentos(
    new DocumentosControlador({
      listar: new ListarDocumentos({ guardia, consultas, reloj }),
      obtener: new ObtenerDocumento({ guardia, consultas, reloj }),
      cambiarVencimiento: new CambiarVencimiento(paraEditar),
      registrarContrasena: new RegistrarContrasenaDelCliente(paraEditar),
    }),
  );
}

interface PiezasDeLasOrdenes {
  guardia: GuardiaDeFunciones;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  auditoria: Auditoria;
}

function recibirDocumento({ guardia, documentos, consultas, auditoria }: PiezasDeLasOrdenes): RecibirDocumento {
  return new RecibirDocumento({
    guardia,
    documentos,
    condiciones: new CondicionesDeClientesDrizzle(),
    libro: new DatosDelLibroDrizzle(),
    funciones: new FuncionesDeLaCarteraDrizzle(),
    saldos: new SaldosAlCorteDrizzle(),
    plazo: new PlazoPorOmisionEnConfiguracion(),
    traslado: new TrasladoDeLaDeuda({ documentos, traslados: new TrasladosDeDeudaDrizzle(), auditoria }),
    aplicador: new AplicarAbonoRecibido({
      documentos,
      consultas,
      aplicaciones: new RepositorioDeAplicacionesDrizzle(),
      libro: new LibroDeVentasEnMediador(),
      cabida: new CabidaDeMovimientosDrizzle(),
      reloj: dependenciasCompartidas().reloj,
    }),
  });
}

export function liberadorDelCargo(auditoria: Auditoria): LiberadorDelCargo {
  const { publicadorDeEventos, reloj } = dependenciasCompartidas();
  return new LiberadorDelCargo({
    auditoria,
    reloj,
    publicadorEventos: publicadorDeEventos,
    saldos: new SaldosDeCobrosDrizzle(),
    cruces: new RepositorioDeCrucesDrizzle(),
    ajustes: new RepositorioDeAjustesDrizzle(),
    aplicaciones: new RepositorioDeAplicacionesDrizzle(),
    consultasDeAplicaciones: new ConsultasDeAplicacionesDrizzle(),
    lecturas: new ConsultasDeCobrosDrizzle(),
  });
}

export function anulacionPorAviso(auditoria: Auditoria): AnularPorAviso {
  return new AnularPorAviso({
    guardia: guardiaDeFunciones(),
    liberador: liberadorDelCargo(auditoria),
    funciones: new FuncionesDeLaCarteraDrizzle(),
    documentos: new RepositorioDeDocumentosDrizzle(),
    movimientos: new MovimientosDeDocumentosDrizzle(),
    deshacer: new DeshacerElTraslado({
      documentos: new RepositorioDeDocumentosDrizzle(),
      traslados: new TrasladosDeDeudaDrizzle(),
      reloj: dependenciasCompartidas().reloj,
      auditoria,
    }),
    auditoria,
  });
}

function atenderOrdenesYAvisos(piezas: PiezasDeLasOrdenes): void {
  const { guardia, documentos, auditoria } = piezas;
  const recibir = recibirDocumento(piezas);
  const anular = anulacionPorAviso(auditoria);
  const eliminar = new EliminarPorAviso({ guardia, documentos });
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
