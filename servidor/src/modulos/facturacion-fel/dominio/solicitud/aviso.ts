import type { Conexion } from '../conexion.js';

/** El aviso general «sus facturas no están saliendo» (§10, pantalla 6), o que alguna espera que la revisen. */
export type CausaDelAviso = 'credencial' | 'restauracion' | 'nit' | 'a_mano' | 'demora' | 'revision';

export interface AvisoDeFacturas {
  desde: Date;
  causa: CausaDelAviso;
  /** Documentos sin certificar. */
  pendientes: number;
  /** Documentos que alguien tiene que revisar: no se resuelven solos. */
  porRevisar: number;
}

export interface SituacionDelEnvioDeLaEmpresa {
  conexiones: readonly Pick<Conexion, 'uso' | 'estado' | 'detenidaEn' | 'motivoDeDetencion'>[];
  sinCertificar: { cuantas: number; desde: Date | null };
  enRevision: { cuantas: number; desde: Date | null };
  minutosPendiente: number;
  ahora: Date;
}

/** Solo cuentan las activas que facturan de verdad: la de pruebas detenida no frena ninguna factura. */
const detenidaEnOperacion = ({ uso, estado, detenidaEn }: SituacionDelEnvioDeLaEmpresa['conexiones'][number]) =>
  uso === 'operacion' && estado === 'activa' && detenidaEn !== null;

function atraso({ sinCertificar, minutosPendiente, ahora }: SituacionDelEnvioDeLaEmpresa): Date | null {
  const { desde } = sinCertificar;
  return desde !== null && ahora.getTime() - desde.getTime() >= minutosPendiente * 60_000 ? desde : null;
}

/** La detención manda: dice qué revisar. Luego la demora y, si todo sale, lo que espera una revisión. */
export function avisoDeFacturas(situacion: SituacionDelEnvioDeLaEmpresa): AvisoDeFacturas | null {
  const { conexiones, sinCertificar, enRevision } = situacion;
  const [detenida] = conexiones
    .filter(detenidaEnOperacion)
    .sort((a, b) => a.detenidaEn!.getTime() - b.detenidaEn!.getTime());
  const cuentas = { pendientes: sinCertificar.cuantas, porRevisar: enRevision.cuantas };
  if (detenida) {
    return { desde: detenida.detenidaEn!, causa: detenida.motivoDeDetencion as CausaDelAviso, ...cuentas };
  }
  const tarde = atraso(situacion);
  if (tarde) return { desde: tarde, causa: 'demora', ...cuentas };
  return enRevision.desde ? { desde: enRevision.desde, causa: 'revision', ...cuentas } : null;
}
