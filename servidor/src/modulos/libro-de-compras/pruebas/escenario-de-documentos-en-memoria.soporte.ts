import type {
  EstadoContableDeLaFecha,
  PeriodosContables,
} from '../../core/compartido/aplicacion/estado-contable-de-la-fecha.js';
import { respaldosEnMemoria } from './dobles-de-respaldo.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import { DatosFiscalesDeEmpresa } from '../dominio/datos-fiscales-de-empresa.js';
import { CODIGOS_DTE_DE_LA_FAMILIA } from '../dominio/tipos-de-documento.js';
import { FuenteDeLunesAViernes } from '../dominio/calendario-laboral.js';
import type { RetencionesDeUnDocumento } from '../aplicacion/puertos/puertos-de-retenciones.js';
import type { DependenciasDelPreparador } from '../aplicacion/casos-uso/documentos/preparador-de-documento.js';
import type { SolicitudSinResolver } from '../aplicacion/dto/solicitud-de-documento.js';
import type {
  CompletadorDeDpi,
  CompletadorDeNit,
  RepositorioDeDocumentos,
} from '../aplicacion/puertos/puertos-de-documentos.js';
import { MonedasEnMemoria, TiposDeCambioEnMemoria } from './dobles-de-moneda.js';
import { FacturasAnterioresEnMemoria } from './dobles-de-facturas-anteriores.js';
import { DocumentosGuardadosEnMemoria } from './dobles-de-bajas-de-documentos.js';
import { ConsultasDeEnterosEnMemoria, RetencionesDeUnDocumentoEnMemoria } from './dobles-de-retenciones.js';
import { DatosFiscalesDeEmpresaEnMemoria, DatosFiscalesDeProveedorEnMemoria } from './dobles-de-datos-fiscales.js';
import {
  CatalogosEnMemoria,
  CompletadorDeDpiEnMemoria,
  CompletadorDeNitEnMemoria,
  ConfiguracionFiscalEnMemoria,
  ConsultasDeDocumentosEnMemoria,
  ControlDePeriodosEnMemoria,
  DatosDeLaEmpresaEnMemoria,
  DestinosEnMemoria,
  EnlaceConLaBandejaEnMemoria,
  ProveedoresEnMemoria,
  RepositorioDeDocumentosEnMemoria,
} from './dobles-de-documentos.js';

export const operador = operadorDePrueba();
export const NIT_DEL_PROVEEDOR = '576937K';
export const proveedorId = crypto.randomUUID();
export const conceptoId = crypto.randomUUID();
export const combustibleId = crypto.randomUUID();

/** Una solicitud de factura; con FEL lleva el primer código de la SAT de su familia, salvo que se diga otro. */
export const solicitud = (cambios: Partial<SolicitudSinResolver> = {}): SolicitudSinResolver => {
  const completa = solicitudBase(cambios);
  if (completa.tipoDte !== undefined || !completa.autorizacionFel) return completa;
  return { ...completa, tipoDte: CODIGOS_DTE_DE_LA_FAMILIA[completa.tipo ?? 'factura'][0] };
};

const solicitudBase = (cambios: Partial<SolicitudSinResolver>): SolicitudSinResolver => ({
  tipo: 'factura',
  proveedorId,
  destino: 'cuentas-por-pagar',
  nitEmisor: NIT_DEL_PROVEEDOR,
  serie: 'A',
  numero: '1',
  autorizacionFel: crypto.randomUUID(),
  nitReceptor: null,
  motivoFueraDelLibro: null,
  noVinculado: false,
  fechaEmision: '2026-10-01',
  fechaRecepcion: '2026-10-04',
  periodo: null,
  documentoAfectadoId: null,
  ivaDeLaFel: null,
  observaciones: null,
  lineas: [
    {
      conceptoId,
      descripcion: null,
      tipo: null,
      esActivoFijo: null,
      esInventario: null,
      combustibleId: null,
      galones: null,
      total: '1120.00',
      exento: null,
    },
  ],
  ajustesDeRetenciones: [],
  /** Por omisión el proveedor contesta lo de siempre; las pruebas de «faltan datos» pasan `null`. */
  datosFiscalesDelProveedor: { regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
  confirmarCambioDeRegimen: false,
  ...cambios,
});

/** Contabilidad en memoria: sin decir nada, no la hay y todo mes está abierto. */
class PeriodosContablesEnMemoria implements PeriodosContables {
  /** Con una fecha hay Contabilidad: todo lo anterior está cerrado y ése es el primer día abierto. */
  abiertoDesde: string | null = null;

  async estadoDe(_operador: unknown, fecha: string): Promise<EstadoContableDeLaFecha> {
    const abierta = this.abiertoDesde === null || fecha >= this.abiertoDesde;
    const sinContabilidad = this.abiertoDesde === null;
    const primerDiaAbierto = sinContabilidad ? null : abierta ? fecha : this.abiertoDesde;
    return { abierta, primerDiaAbierto, definitiva: false };
  }
}

/** La fecha de inicio que da Contabilidad; `null` mientras no la tenga. */
class InicioDeLaContabilidadEnMemoria {
  desde: string | null = null;

  async fecha(): Promise<string | null> {
    return this.desde;
  }
}

/** Todo lo que necesitan los casos de uso de documentos, con dobles en memoria y un proveedor sin NIT. */
export function crearEscenario() {
  const proveedores = new ProveedoresEnMemoria();
  proveedores.filas.set(proveedorId, {
    id: proveedorId,
    nombre: 'Veterinaria',
    nit: null,
    dpi: null,
    tipoDePersona: 'juridica',
    activo: true,
  });
  const catalogos = new CatalogosEnMemoria();
  catalogos.listaDeConceptos.push({
    id: conceptoId,
    nombre: 'Medicinas',
    tipoPorOmision: 'bien',
    esProductoAgropecuario: false,
    esActivoFijo: false,
    esInventario: false,
    activo: true,
  });
  const consultas = new ConsultasDeDocumentosEnMemoria();
  const repositorio = new RepositorioDeDocumentosEnMemoria();
  const facturasAnteriores = new FacturasAnterioresEnMemoria();
  const destinos = new DestinosEnMemoria();
  const empresa = new DatosDeLaEmpresaEnMemoria();
  const completadorDeNit = new CompletadorDeNitEnMemoria();
  const completadorDeDpi = new CompletadorDeDpiEnMemoria();
  const bandeja = new EnlaceConLaBandejaEnMemoria();
  const datosDeEmpresa = new DatosFiscalesDeEmpresaEnMemoria(DatosFiscalesDeEmpresa.porOmision());
  const datosDeProveedor = new DatosFiscalesDeProveedorEnMemoria();
  const publicadorEventos = new PublicadorEventosEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const control = new ControlDePeriodosEnMemoria();
  const guardados = new DocumentosGuardadosEnMemoria();
  const enteros = new ConsultasDeEnterosEnMemoria();
  const retenciones = new RetencionesDeUnDocumentoEnMemoria();
  const monedas = new MonedasEnMemoria();
  const tiposDeCambio = new TiposDeCambioEnMemoria();
  const periodosContables = new PeriodosContablesEnMemoria();
  const inicioDeLaContabilidad = new InicioDeLaContabilidadEnMemoria();
  const dependencias: DependenciasDelPreparador & {
    unidadDeTrabajo: UnidadDeTrabajoEnMemoria;
    repositorio: RepositorioDeDocumentos;
    completadorDeNit: CompletadorDeNit;
    completadorDeDpi: CompletadorDeDpi;
    bandeja: EnlaceConLaBandejaEnMemoria;
    auditoria: AuditoriaEnMemoria;
    publicadorEventos: PublicadorEventosEnMemoria;
    retenciones: RetencionesDeUnDocumento;
    modulosActivos: ModulosActivosDeLaCuenta;
  } & ReturnType<typeof respaldosEnMemoria> = {
    ...respaldosEnMemoria(),
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    reloj: new RelojFijo('2026-10-04'),
    empresa,
    proveedores,
    datosFiscalesDeEmpresa: datosDeEmpresa,
    datosFiscalesDeProveedor: datosDeProveedor,
    configuracion: new ConfiguracionFiscalEnMemoria(),
    calendario: new FuenteDeLunesAViernes(),
    catalogos,
    consultas,
    facturasAnteriores,
    destinos,
    monedas,
    tiposDeCambio,
    control,
    periodosContables,
    inicioDeLaContabilidad,
    repositorio,
    completadorDeNit,
    completadorDeDpi,
    bandeja,
    auditoria,
    publicadorEventos,
    enteros,
    retenciones,
    modulosActivos: { activosPara: async () => new Set(['inventarios']) },
  };
  return {
    proveedores,
    catalogos,
    consultas,
    facturasAnteriores,
    repositorio,
    destinos,
    empresa,
    completadorDeNit,
    completadorDeDpi,
    bandeja,
    datosDeEmpresa,
    datosDeProveedor,
    publicadorEventos,
    auditoria,
    control,
    guardados,
    enteros,
    retenciones,
    monedas,
    tiposDeCambio,
    periodosContables,
    inicioDeLaContabilidad,
    dependencias,
  };
}

export type EscenarioEnMemoria = ReturnType<typeof crearEscenario>;
