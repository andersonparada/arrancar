import type { FotoDeCierre } from '../../dominio/foto-de-cierre.js';
import type { ClaseDeArqueo } from '../../dominio/arqueo.js';

/** Arqueo tal como lo ve el usuario. Con el arqueo ciego, lo esperado y las diferencias son nulos para quien no puede verlos. */
export interface ArqueoDto {
  id: string;
  turnoId: string;
  cajaId: string;
  clase: ClaseDeArqueo;
  realizadoEn: string;
  arqueadoPor: string;
  /** El nombre de quien contó, para mostrarlo en vez del id. */
  arqueadoPorNombre: string;
  conteo: { denominacion: string; cantidad: number }[];
  efectivoContado: string;
  efectivoEsperado: string | null;
  diferencia: string | null;
  cheques: { numero: string; banco: string; monto: string }[];
  chequesContados: string;
  chequesEsperados: string | null;
  diferenciaDeCheques: string | null;
  /** `sinDeclarar`: el medio quedó en blanco (no se declaró cero). */
  otrosMedios: { medioId: string; declarado: string; esperado: string | null; sinDeclarar: boolean }[];
  motivoDeDiferencia: string | null;
  eraCiego: boolean;
  estado: 'vigente' | 'anulada';
  motivoDeAnulacion: string | null;
}

/** Lo que cuenta la persona: el servidor recalcula los totales. */
export interface SolicitudDeArqueo {
  turnoId: string;
  clase: ClaseDeArqueo;
  conteo: { denominacion: string; cantidad: number }[];
  cheques: { numero: string; banco: string; monto: string }[];
  otrosMedios: { medioId: string; monto: string }[];
  motivoDeDiferencia: string | null;
}

export interface SolicitudDeAnulacionDeArqueo {
  motivo: string;
  /** La autorización de otra persona (`anular_arqueo`). */
  autorizacionId: string | null;
}

export interface FiltroDeArqueos {
  turnoId: string | null;
  cajaId: string | null;
}

/** Los totales del turno: en vivo si está abierto, la foto guardada si ya cerró. Nulos si el arqueo es ciego para quien pide. */
export interface ResumenDelTurnoDto {
  turnoId: string;
  estado: 'abierto' | 'cerrado';
  fondoInicial: string;
  oculto: boolean;
  efectivoEsperado: string | null;
  chequesEsperados: string | null;
  partidas: { origen: string; medioId: string; clase: string; monto: string }[] | null;
  cierre: FotoDeCierre | null;
}
