import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { TipoDeAprobacion } from './aprobaciones/evaluador-de-aprobacion.js';
import { aCentavos } from './centavos.js';
import { ConceptoObligatorio } from './errores-de-conceptos.js';
import { BeneficiarioObligatorio, MontoInvalido, TransferenciaALaMismaCuenta } from './errores.js';

export type SolicitudId = Identificador<'Solicitud'>;
export type EstadoDeSolicitud = 'solicitada' | 'aprobada' | 'rechazada' | 'cancelada';

/** Lo que quien solicita escribe; cada dato existe solo en los tipos que lo usan (diseño §3.3). */
export interface DatosDeSolicitud {
  tipo: TipoDeAprobacion;
  /** La cuenta de la que sale el dinero: la de la chequera, la de la nota o la de origen de la transferencia. */
  cuentaBancariaId: string;
  /** Solo la transferencia. */
  cuentaDestinoId: string | null;
  /** Solo el cheque. */
  chequeraId: string | null;
  fecha: string;
  monto: string;
  /** Del cheque y de la nota; la transferencia no lo lleva. */
  beneficiario: string | null;
  conceptoId: string | null;
  referencia: string | null;
  observaciones: string | null;
  noNegociable: boolean;
  paraAbonoEnCuenta: boolean;
}

/** Lo que la solicitud congela al nacer: cuántas personas la aprueban y la suma que lo decidió. */
export interface NivelDeLaSolicitud {
  aprobacionesRequeridas: 1 | 2;
  acumuladoAlSolicitar: string;
}

export interface PropiedadesDeSolicitud extends DatosDeSolicitud, NivelDeLaSolicitud {
  id: SolicitudId;
  empresaId: Identificador<'Empresa'>;
  numero: number;
  anioDeNumero: number;
  estado: EstadoDeSolicitud;
  resueltaPor: string | null;
  resueltaEn: Date | null;
  motivo: string | null;
  movimientoId: string | null;
  transferenciaId: string | null;
  ejecutadaEn: Date | null;
  ejecutadaPor: string | null;
}

const MAXIMO_DEL_BENEFICIARIO = 150;

/** @throws TransferenciaALaMismaCuenta si el destino es la cuenta de origen. */
function datosDeTransferencia(datos: DatosDeSolicitud): DatosDeSolicitud {
  if (datos.cuentaDestinoId === datos.cuentaBancariaId) throw new TransferenciaALaMismaCuenta();
  return { ...datos, beneficiario: null, noNegociable: false, paraAbonoEnCuenta: false };
}

/** @throws BeneficiarioObligatorio o ConceptoObligatorio si falta lo que el cheque y la nota piden. */
function datosDeChequeONota(datos: DatosDeSolicitud): DatosDeSolicitud {
  const beneficiario = datos.beneficiario?.trim() ?? '';
  if (!beneficiario || beneficiario.length > MAXIMO_DEL_BENEFICIARIO) throw new BeneficiarioObligatorio();
  if (!datos.conceptoId) throw new ConceptoObligatorio();
  const esCheque = datos.tipo === 'cheque';
  return {
    ...datos,
    beneficiario,
    noNegociable: esCheque && datos.noNegociable,
    paraAbonoEnCuenta: esCheque && datos.paraAbonoEnCuenta,
  };
}

/** @throws MontoInvalido, BeneficiarioObligatorio, ConceptoObligatorio o TransferenciaALaMismaCuenta. */
function datosValidos(datos: DatosDeSolicitud): DatosDeSolicitud {
  if (aCentavos(datos.monto) <= 0) throw new MontoInvalido();
  return datos.tipo === 'transferencia' ? datosDeTransferencia(datos) : datosDeChequeONota(datos);
}

/**
 * Lo que se pide aprobar antes de que exista: un cheque, una nota de débito o una transferencia. Nada «por aprobar»
 * vive en los movimientos: al aprobarse se crean y la solicitud apunta a ellos. No se edita: se cancela y se pide otra.
 */
export class Solicitud extends Entidad<SolicitudId> {
  private constructor(private readonly propiedades: PropiedadesDeSolicitud) {
    super(propiedades.id);
  }

  /** Una solicitud nueva, en estado «solicitada». */
  static crear(
    empresaId: Identificador<'Empresa'>,
    datos: DatosDeSolicitud,
    nivel: NivelDeLaSolicitud & { numero: number; anioDeNumero: number },
  ): Solicitud {
    return new Solicitud({
      ...datosValidos(datos),
      ...nivel,
      id: Identificador.nuevo(),
      empresaId,
      estado: 'solicitada',
      resueltaPor: null,
      resueltaEn: null,
      motivo: null,
      movimientoId: null,
      transferenciaId: null,
      ejecutadaEn: null,
      ejecutadaPor: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeSolicitud): Solicitud {
    return new Solicitud(propiedades);
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeSolicitud> {
    return { ...this.propiedades };
  }
}
