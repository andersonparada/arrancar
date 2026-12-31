import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { OrigenDeNotaRechazada } from '../../../dominio/nota-rechazada-por-la-sat.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { OrdenesDeFactura, OrdenesDeNotas, OrdenesDeSustitucion } from '../../puertos/puertos-de-facturas.js';
import type { NotasDeVenta } from '../../puertos/puertos-de-notas-de-venta.js';
import type {
  LecturasDeNotasRechazadas,
  NotasRechazadas,
  OrdenesDeNotasRechazadas,
} from '../../puertos/puertos-de-notas-rechazadas.js';
import type { RepositorioDeDevolucionesDeVenta } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { TramitesFel } from '../../puertos/puertos-de-tramites-fel.js';
import type { CertificacionesDelCertificador } from '../../puertos/puertos-de-venta-certificada.js';
import type { DependenciasDeAutorizarAnulacion } from '../autorizaciones/autorizar-anulacion.js';
import type { LiberadorDelCargo } from '../avisos/liberador-del-cargo.js';
import { RECURSO_DE_LA_NOTA } from '../devoluciones-de-venta/certificada/dependencias.js';
import { RECURSO_DE_NOTAS_DE_VENTA } from '../notas-de-venta/dependencias.js';

/** El recurso de la solicitud según quién pidió la nota; su documento es el `origenId`. */
export const RECURSOS_DE_LAS_NOTAS: Record<OrigenDeNotaRechazada, string> = {
  nota_de_venta: RECURSO_DE_NOTAS_DE_VENTA,
  devolucion: RECURSO_DE_LA_NOTA,
};

export const PERMISOS_DE_LAS_NOTAS: Record<OrigenDeNotaRechazada, string> = {
  nota_de_venta: 'cuentas-por-cobrar.notas-de-venta.crear',
  devolucion: 'cuentas-por-cobrar.ventas.devolver',
};

export const origenDelRecurso = (recurso: string): OrigenDeNotaRechazada | null =>
  recurso === RECURSO_DE_NOTAS_DE_VENTA ? 'nota_de_venta' : recurso === RECURSO_DE_LA_NOTA ? 'devolucion' : null;

export interface AjustesDeNotasRechazadas {
  topeDeConsumidorFinalCentavos(operador: Operador): Promise<number>;
  notasAConsumidorFinal(operador: Operador): Promise<boolean>;
  /** Lo que se puede rebajar de una venta sin otra persona; con 0, siempre se pide. */
  montoDeRebajaSinAutorizacionCentavos(operador: Operador): Promise<number>;
}

export interface DependenciasDeNotasRechazadas extends DependenciasDeAutorizarAnulacion {
  guardia: GuardiaDeFunciones;
  auditoria: Auditoria;
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'aislar'>;
  publicadorDeEventos: PublicadorEventos;
  permisosDeUsuario: PermisosDeUsuario;
  reloj: { hoy(operador: Operador): Promise<string> };
  ahora: () => Date;
  modulos: { estanActivos(operador: Operador): Promise<boolean> };
  rechazadas: NotasRechazadas;
  lecturas: LecturasDeNotasRechazadas;
  ordenes: OrdenesDeNotasRechazadas;
  libro: OrdenesDeNotas & OrdenesDeSustitucion & Pick<OrdenesDeFactura, 'anular'>;
  certificaciones: CertificacionesDelCertificador & { rechazarPorLaSat(solicitudId: string): Promise<void> };
  ventas: Pick<RepositorioDeDevolucionesDeVenta, 'bloquearVenta' | 'leerVenta'>;
  documentos: Pick<RepositorioDeDocumentos, 'renumerarDelLibro' | 'buscarPorId' | 'buscarTodosPorDocumentoDeLibro'>;
  /** Quita de la cartera el abono de la rebaja que se vuelve a cobrar. */
  carteraPorAnular: {
    ejecutar(operador: Operador, aviso: { documentoId: string; destino: string; motivo: string }): Promise<void>;
  };
  liberador: LiberadorDelCargo;
  notas: Pick<NotasDeVenta, 'anotar' | 'porId' | 'deLaVenta'>;
  tramites: Pick<TramitesFel, 'anotar' | 'vivoDeLaVenta'>;
  ajustes: AjustesDeNotasRechazadas;
}
