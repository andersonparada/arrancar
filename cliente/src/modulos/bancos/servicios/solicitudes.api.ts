import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AvisoDeBancos } from '../composables/movimientos/avisos-de-bancos';

export type TipoDeSolicitud = 'cheque' | 'nota_de_debito' | 'transferencia';
export type EstadoDeSolicitud = 'solicitada' | 'aprobada' | 'rechazada' | 'cancelada';

/** Quien aprobó una solicitud y cuándo. */
export interface Aprobacion {
  usuarioId: string;
  usuarioNombre: string;
  aprobadaEn: string;
}

/** Solicitud tal como la manda el servidor: con sus nombres, su historia y lo que quien la mira puede hacer. */
export interface Solicitud {
  id: string;
  numero: number;
  anioDeNumero: number;
  tipo: TipoDeSolicitud;
  estado: EstadoDeSolicitud;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  cuentaDestinoId: string | null;
  cuentaDestinoNombre: string | null;
  fecha: string;
  monto: string;
  beneficiario: string | null;
  terceroNombre?: string | null;
  conceptoNombre: string | null;
  referencia: string | null;
  observaciones: string | null;
  noNegociable: boolean;
  paraAbonoEnCuenta: boolean;
  aprobacionesRequeridas: number;
  /** Lo que vale `monto` en quetzales al tipo de la fecha: el umbral de aprobación se compara en quetzales. */
  montoEnQuetzales: string;
  acumuladoAlSolicitar: string;
  solicitadaPorNombre: string;
  solicitadaEn: string;
  resueltaPorNombre: string | null;
  resueltaEn: string | null;
  motivo: string | null;
  ejecutadaEn: string | null;
  aprobaciones: Aprobacion[];
  /** Lo que nació de aprobarla ya se anuló: la ficha lo dice. */
  movimientoAnulado: boolean;
  puedeAprobar: boolean;
  puedeRechazar: boolean;
  puedeCancelar: boolean;
  puedeRegistrarReferencia: boolean;
}

/** Una página de la bandeja con los avisos que no bloquean (referencias vencidas, faltan aprobadores). */
export interface PaginaDeSolicitudes {
  solicitudes: Solicitud[];
  total: number;
  pagina: number;
  porPagina: number;
  avisos: AvisoDeBancos[];
}

/** Qué solicitudes listar; lo que falte no filtra. */
export interface FiltroDeSolicitudes {
  estado?: EstadoDeSolicitud;
  tipo?: TipoDeSolicitud;
  cuentaBancariaId?: string;
  soloMias?: boolean;
  sinReferencia?: boolean;
  pagina?: number;
  [clave: string]: string | number | boolean | undefined;
}

interface DatosComunes {
  fecha: string;
  monto: string;
  referencia: string | null;
  observaciones: string | null;
}

/** Los mismos datos que pide registrar el pago, con el tipo (así los espera `POST /bancos/solicitudes`). */
export type DatosDeSolicitud =
  | (DatosComunes & {
      tipo: 'cheque';
      chequeraId: string;
      beneficiario: string;
      terceroId?: string | null;
      conceptoId: string;
      noNegociable: boolean;
      paraAbonoEnCuenta: boolean;
    })
  | (DatosComunes & {
      tipo: 'nota_de_debito';
      cuentaBancariaId: string;
      beneficiario: string;
      terceroId?: string | null;
      conceptoId: string;
    })
  | (DatosComunes & {
      tipo: 'transferencia';
      cuentaOrigenId: string;
      cuentaDestinoId: string;
      /** Solo si una de las dos cuentas es una tarjeta de crédito. */
      conceptoId?: string | null;
    });

/** Lo que responde solicitar: la solicitud creada y los avisos que no bloquean. */
export type SolicitudEnviada = Pick<Solicitud, 'id' | 'numero' | 'anioDeNumero' | 'aprobacionesRequeridas'> & {
  avisos: AvisoDeBancos[];
};

/** El último cambio de una variable de aprobación: quién, cuándo, por qué y qué regía antes y después. */
export interface CambioDeControl {
  clave: string;
  valorAnterior: unknown;
  valorVigente: unknown;
  motivo: string;
  usuarioNombre: string;
  cambiadoEn: string;
}

const RUTA = '/bancos/solicitudes';

/** Solicitudes de aprobación de cheques, notas de débito y transferencias (operación: sin Excel). */
export class ApiSolicitudes {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtro: FiltroDeSolicitudes = {}) {
    return this.http.obtener<PaginaDeSolicitudes>(RUTA, filtro);
  }

  /** Uno por variable de aprobación, del más reciente al más antiguo; pide el permiso de aprobar. */
  cambiosDeControles() {
    return this.http.obtener<CambioDeControl[]>(`${RUTA}/cambios-de-controles`);
  }

  solicitar(datos: DatosDeSolicitud) {
    return this.http.crear<SolicitudEnviada>(RUTA, datos);
  }

  /** Con la última aprobación necesaria el servidor también registra el pago; si eso falla, nada queda aprobado. */
  aprobar(id: string) {
    return this.http.crear<Solicitud>(`${RUTA}/${id}/aprobar`);
  }

  rechazar(id: string, motivo: string) {
    return this.http.crear<Solicitud>(`${RUTA}/${id}/rechazar`, { motivo });
  }

  cancelar(id: string, motivo: string) {
    return this.http.crear<Solicitud>(`${RUTA}/${id}/cancelar`, { motivo });
  }

  /** La referencia que dio el banco al ejecutar la nota o transferencia aprobada. */
  registrarReferencia(id: string, referencia: string) {
    return this.http.crear<Solicitud>(`${RUTA}/${id}/referencia`, { referencia });
  }
}

export const apiSolicitudes = new ApiSolicitudes(clienteHttp);
