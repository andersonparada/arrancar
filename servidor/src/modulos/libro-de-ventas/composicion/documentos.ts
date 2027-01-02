import { ConsultarVentasPorLigar } from '../aplicacion/casos-uso/ligas/consultar-ventas-por-ligar.js';
import { VentasAnotadasEnMediador } from '../infraestructura/ventas-anotadas-en-mediador.js';
import { documentosPorRevisar } from '../infraestructura/persistencia/sin-aclarar.drizzle.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/libro-de-ventas.contratos.js';
import '../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AvisarDeNotaDeUnaVenta } from '../aplicacion/casos-uso/documentos/avisar-de-nota-de-una-venta.js';
import { AnularFacturaDeUnaVenta } from '../aplicacion/casos-uso/documentos/anular-factura-de-una-venta.js';
import { RegistrarNotaDeUnaVenta } from '../aplicacion/casos-uso/documentos/registrar-nota-de-una-venta.js';
import { RegistrarFacturaDeUnaVenta } from '../aplicacion/casos-uso/documentos/registrar-factura-de-una-venta.js';
import { EnlaceDeLaBandeja } from '../aplicacion/casos-uso/bandeja/enlace-de-la-bandeja.js';
import { AnularDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/anular-documento-de-venta.js';
import {
  ListarDocumentosDeVenta,
  ObtenerDocumentoDeVenta,
} from '../aplicacion/casos-uso/documentos/consultar-documentos-de-venta.js';
import { ReflejarAnulacionDeLaSat } from '../aplicacion/casos-uso/documentos/reflejar-anulacion-de-la-sat.js';
import {
  ConsultarPendientesSinCartera,
  ConsultarSinAclarar,
  DarBajaSinCartera,
} from '../aplicacion/casos-uso/documentos/dar-baja-sin-cartera.js';
import { ConsultarTiposDeFactura } from '../aplicacion/casos-uso/documentos/consultar-tipos-de-factura.js';
import { EliminarDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/eliminar-documento-de-venta.js';
import { MarcarDocumentoDeVentaProcesado } from '../aplicacion/casos-uso/documentos/marcar-documento-de-venta-procesado.js';
import { RegistrarDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/registrar-documento-de-venta.js';
import { DocumentosControlador } from '../http/documentos.controlador.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { rutasDeDocumentos } from '../http/documentos.rutas.js';
import { BancosParaLiquidarEnRegistro } from '../infraestructura/bancos-para-liquidar.js';
import { RevisarAnulacionDeFactura } from '../aplicacion/casos-uso/documentos/revisar-anulacion-de-factura.js';
import { CalendarioDeFeriados } from '../infraestructura/calendario-de-feriados.js';
import { ConfiguracionDeVentasEnConfiguracion } from '../infraestructura/configuracion-de-ventas-en-configuracion.js';
import { CatalogosParaDocumentosDrizzle } from '../infraestructura/persistencia/catalogos-para-documentos.drizzle.js';
import { ConsultasDeDocumentosDeVentaDrizzle } from '../infraestructura/persistencia/consultas-de-documentos-de-venta.drizzle.js';
import { ControlDePeriodosParaVentasDrizzle } from '../infraestructura/persistencia/control-de-periodos-para-ventas.drizzle.js';
import { HistorialFiscalParaVentasDrizzle } from '../infraestructura/persistencia/historial-fiscal-para-ventas.drizzle.js';
import { RepositorioDeLiquidacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-liquidaciones.drizzle.js';
import { RepositorioDeDteEmitidosDrizzle } from '../infraestructura/persistencia/repositorio-de-dte-emitidos.drizzle.js';
import { RepositorioDeDocumentosDeVentaDrizzle } from '../infraestructura/persistencia/repositorio-de-documentos-de-venta.drizzle.js';
import { RepositorioSinCarteraDrizzle } from '../infraestructura/persistencia/repositorio-sin-cartera.drizzle.js';
import { DatosDeLaEmpresaEnMediador, DestinosDeVentaEnMediador } from '../infraestructura/vecinos-en-mediador.js';
import { atenderAceptacionDeLaSat } from './aceptacion-de-la-sat.js';
import { atenderRevisionPorEmitir } from './revision-por-emitir.js';
import { dependenciasDeRetenciones, retencionesDeLosDocumentos } from './dependencias-de-retenciones.js';

/** Si el mes de un documento ya se declaró y si ya cerró en Contabilidad. */
const controlDeLosMeses = () => ({
  control: new ControlDePeriodosParaVentasDrizzle(),
  periodosContables: new PeriodosContablesEnMediador(),
});

/** Todo lo que usan el registro y las bajas de documentos: las implementaciones concretas se eligen aquí. */
export function dependenciasDeDocumentos() {
  const compartidas = dependenciasCompartidas();
  const filasDeLaBandeja = new RepositorioDeDteEmitidosDrizzle();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    publicadorEventos: compartidas.publicadorDeEventos,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    repositorio: new RepositorioDeDocumentosDeVentaDrizzle(),
    consultas: new ConsultasDeDocumentosDeVentaDrizzle(),
    catalogos: new CatalogosParaDocumentosDrizzle(),
    historial: new HistorialFiscalParaVentasDrizzle(),
    ...controlDeLosMeses(),
    configuracion: new ConfiguracionDeVentasEnConfiguracion(),
    empresa: new DatosDeLaEmpresaEnMediador(),
    destinos: new DestinosDeVentaEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    filasDeLaBandeja,
    bandeja: new EnlaceDeLaBandeja(filasDeLaBandeja),
    liquidaciones: new RepositorioDeLiquidacionesDrizzle(),
    bancos: new BancosParaLiquidarEnRegistro(new ModulosActivosDeLaCuentaEnRegistro()),
    calendario: new CalendarioDeFeriados(),
    ventasAnotadas: new VentasAnotadasEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
    ...retencionesDeLosDocumentos(dependenciasDeRetenciones()),
  };
}

/** La cartera marca lo procesado con una orden; Libro de ventas la atiende con el mismo caso de uso que cualquier otra baja. */
function atenderMarcarProcesado(marcar: MarcarDocumentoDeVentaProcesado): void {
  mediador.atender('libro-de-ventas', 'libro-de-ventas.marcar_procesado', (datos, operador) =>
    marcar.ejecutar(operador, datos),
  );
}

/** La bandeja «Por cobrar sin cartera» de Ventas y cobros pregunta y da de baja por el mediador. */
function atenderSinCartera(dependencias: ReturnType<typeof dependenciasDeDocumentos>): void {
  const piezas = { unidadDeTrabajo: dependencias.unidadDeTrabajo, sinCartera: new RepositorioSinCarteraDrizzle() };
  const consultar = new ConsultarPendientesSinCartera(piezas);
  const darBaja = new DarBajaSinCartera(piezas);
  const sinAclarar = new ConsultarSinAclarar({
    unidadDeTrabajo: dependencias.unidadDeTrabajo,
    configuracion: dependencias.configuracion,
    documentosPorRevisar,
  });
  mediador.atender('libro-de-ventas', 'libro-de-ventas.sin_aclarar', (_datos, operador) =>
    sinAclarar.ejecutar(operador),
  );
  mediador.atender('libro-de-ventas', 'libro-de-ventas.por_cobrar_sin_cartera', (_datos, operador) =>
    consultar.ejecutar(operador),
  );
  mediador.atender('libro-de-ventas', 'libro-de-ventas.dar_baja_sin_cartera', (datos, operador) =>
    darBaja.ejecutar(operador, datos),
  );
}

/** Lo que Ventas y cobros pregunta al libro. */
function atenderConsultasDeVentas(dependencias: ReturnType<typeof dependenciasDeDocumentos>): void {
  atenderSinCartera(dependencias);
  atenderRevisionPorEmitir(dependencias);
  atenderAceptacionDeLaSat(dependencias);
  atenderRevisionDeAnulacion(dependencias);
  atenderAvisosDeNotas(dependencias);
}

/** Lo que Ventas y cobros muestra antes de pedir la nota de una devolución (FEL-C11). */
function atenderAvisosDeNotas(dependencias: ReturnType<typeof dependenciasDeDocumentos>): void {
  const avisar = new AvisarDeNotaDeUnaVenta(dependencias);
  mediador.atender('libro-de-ventas', 'libro-de-ventas.avisar_de_nota_de_una_venta', (datos, operador) =>
    avisar.ejecutar(operador, datos),
  );
}

/** Antes de pedir al certificador que anule la factura de una venta (FEL-C9). */
function atenderRevisionDeAnulacion(dependencias: ReturnType<typeof dependenciasDeDocumentos>): void {
  const revisar = new RevisarAnulacionDeFactura(dependencias);
  mediador.atender('libro-de-ventas', 'libro-de-ventas.revisar_anulacion_de_factura', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
}

/** La venta con factura hecha en otro sistema registra y anula su documento por el mediador (VCJ-9). */
function atenderFacturasDeVentas(
  registrar: RegistrarFacturaDeUnaVenta,
  anular: AnularFacturaDeUnaVenta,
  tipos: ConsultarTiposDeFactura,
): void {
  mediador.atender('libro-de-ventas', 'libro-de-ventas.tipos_de_factura', ({ fecha }, operador) =>
    tipos.ejecutar(operador, fecha),
  );
  mediador.atender('libro-de-ventas', 'libro-de-ventas.registrar_documento', (datos, operador) =>
    registrar.ejecutar(operador, datos),
  );
  mediador.atender('libro-de-ventas', 'libro-de-ventas.anular_documento', (datos, operador) =>
    anular.ejecutar(operador, datos),
  );
}

/** La nota de una devolución de venta (VCJ-14). */
function atenderNotasDeVentas(nota: RegistrarNotaDeUnaVenta): void {
  mediador.atender('libro-de-ventas', 'libro-de-ventas.registrar_nota_de_una_venta', (datos, operador) =>
    nota.ejecutar(operador, datos),
  );
}

/** Las órdenes de Ventas y cobros sobre las facturas y notas de sus ventas. */
function atenderLoDeVentas(
  dependencias: ReturnType<typeof dependenciasDeDocumentos>,
  {
    registrar,
    anular,
    tiposDeFactura,
  }: { registrar: RegistrarDocumentoDeVenta; anular: AnularDocumentoDeVenta; tiposDeFactura: ConsultarTiposDeFactura },
): void {
  atenderFacturasDeVentas(
    new RegistrarFacturaDeUnaVenta({ ...dependencias, registrar }),
    new AnularFacturaDeUnaVenta({ ...dependencias, anular }),
    tiposDeFactura,
  );
  atenderNotasDeVentas(new RegistrarNotaDeUnaVenta({ ...dependencias, registrar }));
}

/** Raíz de composición de los documentos de venta: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeDocumentosComponidas() {
  const dependencias = dependenciasDeDocumentos();
  atenderMarcarProcesado(new MarcarDocumentoDeVentaProcesado(dependencias));
  atenderConsultasDeVentas(dependencias);
  const registrar = new RegistrarDocumentoDeVenta(dependencias);
  const anular = new AnularDocumentoDeVenta(dependencias);
  const tiposDeFactura = new ConsultarTiposDeFactura(dependencias);
  atenderLoDeVentas(dependencias, { registrar, anular, tiposDeFactura });
  return rutasDeDocumentos(
    new DocumentosControlador({
      registrar,
      ventasPorLigar: new ConsultarVentasPorLigar(dependencias),
      listar: new ListarDocumentosDeVenta(dependencias),
      obtener: new ObtenerDocumentoDeVenta(dependencias),
      anular,
      eliminar: new EliminarDocumentoDeVenta(dependencias),
      reflejarAnulacion: new ReflejarAnulacionDeLaSat(dependencias),
      tiposDeFactura,
    }),
  );
}
