import type { AnulacionNeutral, DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import type { FraseDelDocumento } from '../../dominio/documento/resolver-frases.js';
import type { Solicitud } from '../../dominio/solicitud/solicitud.js';

export type NuevaSolicitud = Pick<
  Solicitud,
  'conexionId' | 'operacion' | 'clase' | 'recursoDueno' | 'documentoDuenoId' | 'tipoDte' | 'huellaDelDocumento'
> & {
  versionDelCatalogo: string;
  emitidoEn: Date;
  solicitudAnuladaId?: string;
  reemplazaAId?: string | null;
};

export interface ContenidoDeSolicitud {
  documento: DocumentoNeutral | AnulacionNeutral;
  xmlEnviado: string;
  frases: readonly FraseDelDocumento[];
}

export type DuenoDeLaSolicitud = Pick<Solicitud, 'recursoDueno' | 'documentoDuenoId' | 'operacion'>;

export type ResolucionDelRechazo =
  { como: 'venta_anulada' | 'cierre_con_motivo' | 'nota_decidida' } | { como: 'sustituida_fuera'; sustituta: string };

export interface RechazadaPorLaSat {
  conexionId: string;
  documento: DocumentoNeutral;
}

/** Las solicitudes de la empresa de la transacción, para quien pide, cancela o consulta. */
export interface RepositorioDeSolicitudes {
  /** Guarda la solicitud y su contenido, a nombre del usuario y la cuenta de la transacción. */
  crear(nueva: NuevaSolicitud, contenido: ContenidoDeSolicitud): Promise<string>;
  /** La que todavía cuenta para ese documento del dueño: ni rechazada, ni cancelada, ni sustituida. */
  viva(dueno: DuenoDeLaSolicitud): Promise<Solicitud | null>;
  buscar(id: string): Promise<Solicitud | null>;
  /** Lo que se le mandó al certificador, si la SAT rechazó esa solicitud de ese documento. */
  rechazadaPorLaSat(dueno: DuenoDeLaSolicitud, id: string): Promise<RechazadaPorLaSat | null>;
  /** Si la SAT rechazó alguna factura de ese documento, o el certificador una enviada por esa conexión. */
  hayRechazada(dueno: DuenoDeLaSolicitud, conexionId: string): Promise<boolean>;
  /** Solo si la SAT la rechazó; con las demás no hace nada. */
  marcarSustituida(id: string): Promise<void>;
  /** Las que la SAT rechazó de ese documento y siguen sin resolver quedan resueltas; la de fuera, como sustituida. */
  resolverRechazadas(dueno: DuenoDeLaSolicitud, resolucion: ResolucionDelRechazo): Promise<void>;
  /** Si el dueño todavía no supo de un rechazo de ese documento. */
  hayRechazoSinEntregar(dueno: DuenoDeLaSolicitud): Promise<boolean>;
  /** Da por atendidas las rechazadas del documento; devuelve la más nueva. */
  atenderRechazadas(dueno: DuenoDeLaSolicitud): Promise<string | null>;
  /** En una sola sentencia: `false` si ya no estaba pendiente. */
  cancelarSiPendiente(id: string): Promise<boolean>;
  /** Cuántas de esa conexión siguen sin terminar. */
  contarSinResolver(conexionId: string): Promise<number>;
}
