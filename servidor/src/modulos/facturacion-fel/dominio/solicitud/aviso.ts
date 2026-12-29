import type { Conexion } from '../conexion.js';

/** El aviso general «sus facturas no están saliendo» (§10, pantalla 6). */
export type CausaDelAviso = 'credencial' | 'restauracion' | 'nit' | 'a_mano' | 'demora';

export interface AvisoDeFacturas {
  desde: Date;
  causa: CausaDelAviso;
  /** Documentos sin certificar. */
  pendientes: number;
}

export interface SituacionDelEnvioDeLaEmpresa {
  conexiones: readonly Pick<Conexion, 'uso' | 'estado' | 'detenidaEn' | 'motivoDeDetencion'>[];
  sinCertificar: { cuantas: number; desde: Date | null };
  minutosPendiente: number;
  ahora: Date;
}

/** Solo cuentan las activas que facturan de verdad: la de pruebas detenida no frena ninguna factura. */
const detenidaEnOperacion = ({ uso, estado, detenidaEn }: SituacionDelEnvioDeLaEmpresa['conexiones'][number]) =>
  uso === 'operacion' && estado === 'activa' && detenidaEn !== null;

/** La detención manda: dice qué revisar. Sin ella, avisa cuando lo más viejo ya esperó demasiado. */
export function avisoDeFacturas(situacion: SituacionDelEnvioDeLaEmpresa): AvisoDeFacturas | null {
  const { conexiones, sinCertificar, minutosPendiente, ahora } = situacion;
  const [detenida] = conexiones
    .filter(detenidaEnOperacion)
    .sort((a, b) => a.detenidaEn!.getTime() - b.detenidaEn!.getTime());
  const pendientes = sinCertificar.cuantas;
  if (detenida) {
    return { desde: detenida.detenidaEn!, causa: detenida.motivoDeDetencion as CausaDelAviso, pendientes };
  }
  const { desde } = sinCertificar;
  const tarde = desde !== null && ahora.getTime() - desde.getTime() >= minutosPendiente * 60_000;
  return tarde ? { desde, causa: 'demora', pendientes } : null;
}
