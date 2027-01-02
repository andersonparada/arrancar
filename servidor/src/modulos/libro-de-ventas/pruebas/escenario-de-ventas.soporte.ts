import type {
  EstadoContableDeLaFecha,
  PeriodosContables,
} from '../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { EnlaceDeLaBandeja } from '../aplicacion/casos-uso/bandeja/enlace-de-la-bandeja.js';
import { AnularDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/anular-documento-de-venta.js';
import { ObtenerDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/consultar-documentos-de-venta.js';
import { ReflejarAnulacionDeLaSat } from '../aplicacion/casos-uso/documentos/reflejar-anulacion-de-la-sat.js';
import { EliminarDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/eliminar-documento-de-venta.js';
import { MarcarDocumentoDeVentaProcesado } from '../aplicacion/casos-uso/documentos/marcar-documento-de-venta-procesado.js';
import { RegistrarDocumentoDeVenta } from '../aplicacion/casos-uso/documentos/registrar-documento-de-venta.js';
import type { SolicitudDeDocumentoDeVenta } from '../aplicacion/dto/solicitud-de-documento.js';
import { FuenteDeLunesAViernes } from '../dominio/calendario-laboral.js';
import { AjustarRetencion } from '../aplicacion/casos-uso/retenciones/ajustar-retencion.js';
import { AnularConstancia } from '../aplicacion/casos-uso/retenciones/anular-constancia.js';
import { AnularRetencion } from '../aplicacion/casos-uso/retenciones/anular-retencion.js';
import {
  AbrirArchivoDeConstancia,
  SubirArchivoDeConstancia,
} from '../aplicacion/casos-uso/retenciones/archivo-de-constancia.js';
import { CambiarPeriodoDeAplicacion } from '../aplicacion/casos-uso/retenciones/cambiar-periodo-de-aplicacion.js';
import {
  MarcarRetencionDescontada,
  RegistrarRetencionRecibidaPorOrden,
  RetencionesDelCliente,
} from '../aplicacion/casos-uso/retenciones/ordenes-de-retenciones.js';
import { RegistrarConstancia } from '../aplicacion/casos-uso/retenciones/registrar-constancia.js';
import { RegistrarRetencionInformada } from '../aplicacion/casos-uso/retenciones/registrar-retencion-informada.js';
import { RetencionesAlRegistrar } from '../aplicacion/casos-uso/retenciones/retenciones-al-registrar.js';
import { RetencionesDeLasBajas } from '../aplicacion/casos-uso/retenciones/retenciones-de-las-bajas.js';
import { DatosFiscalesDeClienteEnMemoria } from './dobles-de-datos-fiscales-de-cliente.js';
import { RepositorioDeDteEmitidosEnMemoria } from './dobles-de-la-bandeja.soporte.js';
import { RepositorioDeDocumentosDeVentaEnMemoria } from './dobles-de-documentos-de-venta.soporte.js';
import { VentasAnotadasEnMemoria } from './ventas-anotadas.soporte.js';
import { BancosEnMemoria, RepositorioDeLiquidacionesEnMemoria } from './dobles-de-liquidaciones.soporte.js';
import {
  ConfiguracionDeRetencionesEnMemoria,
  ConsultasDeRetencionesEnMemoria,
  DocumentosEnMemoria,
  MesDeAplicacionEnMemoria,
  RepositorioDeConstanciasEnMemoria,
  RepositorioDeRetencionesEnMemoria,
} from './dobles-de-retenciones.soporte.js';
import {
  CatalogosEnMemoria,
  ConfiguracionDeVentasEnMemoria,
  ControlDePeriodosEnMemoria,
  DatosDeLaEmpresaEnMemoria,
  DestinosEnMemoria,
  HistorialFiscalEnMemoria,
} from './vecinos-de-ventas-en-memoria.soporte.js';

export const CLIENTE = '44444444-4444-4444-8444-444444444444';
export const CONCEPTO = '22222222-2222-4222-8222-222222222222';
export const NIT_DEL_CLIENTE = '576937K';

/** Contabilidad en memoria: sin decir nada, todo mes está abierto. */
export class PeriodosContablesEnMemoria implements PeriodosContables {
  /** Con una fecha, todo lo anterior está cerrado y ése es el primer día abierto. */
  abiertoDesde: string | null = null;

  async estadoDe(_operador: Operador, fecha: string): Promise<EstadoContableDeLaFecha> {
    const abierta = this.abiertoDesde === null || fecha >= this.abiertoDesde;
    return { abierta, primerDiaAbierto: abierta ? fecha : this.abiertoDesde, definitiva: false };
  }
}

/** Todo lo que necesitan los casos de uso de documentos de venta, en memoria, con un cliente y un concepto dados de alta. */
export function armarEscenarioDeVentas() {
  const operador = operadorDePrueba();
  const repositorio = new RepositorioDeDocumentosDeVentaEnMemoria();
  const retenciones = new RepositorioDeRetencionesEnMemoria();
  const constancias = new RepositorioDeConstanciasEnMemoria();
  const datosFiscales = new DatosFiscalesDeClienteEnMemoria([CLIENTE]);
  const auditoria = new AuditoriaEnMemoria();
  const control = new ControlDePeriodosEnMemoria();
  const filasDeLaBandeja = new RepositorioDeDteEmitidosEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    publicadorEventos: new PublicadorEventosEnMemoria(),
    auditoria,
    reloj: new RelojFijo('2026-04-20'),
    repositorio,
    retenciones,
    constancias,
    datosFiscales,
    catalogos: new CatalogosEnMemoria(),
    historial: new HistorialFiscalEnMemoria(),
    control,
    periodosContables: new PeriodosContablesEnMemoria(),
    configuracion: new ConfiguracionDeVentasEnMemoria(),
    empresa: new DatosDeLaEmpresaEnMemoria(),
    destinos: new DestinosEnMemoria(),
    bandeja: new EnlaceDeLaBandeja(filasDeLaBandeja),
    filasDeLaBandeja,
    liquidaciones: new RepositorioDeLiquidacionesEnMemoria(),
    bancos: new BancosEnMemoria(),
    calendario: new FuenteDeLunesAViernes(),
    ventasAnotadas: new VentasAnotadasEnMemoria(),
    retencionesAlRegistrar: new RetencionesAlRegistrar({
      datosFiscales,
      configuracionDeRetenciones: new ConfiguracionDeRetencionesEnMemoria(),
      retenciones,
      constancias,
    }),
    sinCartera: { saldoTrasElIngreso: async (): Promise<number | null> => null },
    retencionesDeLasBajas: new RetencionesDeLasBajas({
      retenciones,
      constancias,
      repositorio,
      auditoria,
      control,
      sinCartera: { saldoTrasElIngreso: async () => null },
    }),
  };
  dependencias.catalogos.clientes.set(CLIENTE, {
    id: CLIENTE,
    nombre: 'Distribuidora Quiroa',
    nit: NIT_DEL_CLIENTE,
    dpi: null,
    activo: true,
  });
  dependencias.catalogos.conceptosDeIngreso.set(CONCEPTO, {
    id: CONCEPTO,
    tipo: 'bien',
    activo: true,
    claveDeSistema: null,
  });
  const deRetenciones = {
    ...dependencias,
    consultas: new ConsultasDeRetencionesEnMemoria(retenciones, constancias),
    documentos: new DocumentosEnMemoria(),
    datosDeLaEmpresa: dependencias.empresa,
    mesDeAplicacion: new MesDeAplicacionEnMemoria(),
  };
  const informar = new RegistrarRetencionInformada(deRetenciones);
  return {
    operador,
    ...deRetenciones,
    informar,
    informarPorOrden: new RegistrarRetencionRecibidaPorOrden(informar),
    ajustarRetencion: new AjustarRetencion(deRetenciones),
    anularRetencion: new AnularRetencion(deRetenciones),
    cambiarPeriodo: new CambiarPeriodoDeAplicacion(deRetenciones),
    registrarConstancia: new RegistrarConstancia(deRetenciones),
    anularConstancia: new AnularConstancia(deRetenciones),
    subirArchivo: new SubirArchivoDeConstancia(deRetenciones),
    abrirArchivo: new AbrirArchivoDeConstancia(deRetenciones),
    marcarDescontada: new MarcarRetencionDescontada(deRetenciones),
    retencionesDelCliente: new RetencionesDelCliente(deRetenciones),
    registrar: new RegistrarDocumentoDeVenta(dependencias),
    anular: new AnularDocumentoDeVenta(dependencias),
    reflejarAnulacion: new ReflejarAnulacionDeLaSat(dependencias),
    eliminar: new EliminarDocumentoDeVenta(dependencias),
    obtener: new ObtenerDocumentoDeVenta(dependencias),
    marcarProcesado: new MarcarDocumentoDeVentaProcesado(dependencias),
  };
}

export type EscenarioDeVentas = ReturnType<typeof armarEscenarioDeVentas>;

let consecutivo = 0;

/** Una factura válida a un cliente (una línea de Q112.00 con IVA, del 15 de marzo); `cambios` la ajusta. */
export function solicitudDeVenta(cambios: Partial<SolicitudDeDocumentoDeVenta> = {}): SolicitudDeDocumentoDeVenta {
  consecutivo += 1;
  return {
    tipo: 'factura',
    tipoDte: null,
    clienteId: CLIENTE,
    tipoDeIdentificacion: null,
    nitReceptor: null,
    nombreReceptor: null,
    serie: 'A',
    numero: String(consecutivo),
    autorizacionFel: null,
    localidadId: null,
    fechaEmision: '2026-03-15',
    documentoAfectadoId: null,
    facturaAnterior: null,
    destino: undefined,
    ivaDelDte: null,
    observaciones: null,
    lineas: [
      {
        conceptoDeIngresoId: CONCEPTO,
        tipo: null,
        claseFiscal: null,
        descripcion: null,
        total: '112.00',
        otrosImpuestos: null,
      },
    ],
    ...cambios,
  };
}
