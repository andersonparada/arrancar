import { numeroConAnio } from '../../../core/compartido/dominio/numero-con-anio.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { avisosDelCastigo, avisosDeLaRecuperacion, type DatosDelAviso } from '../../dominio/avisos-de-castigo.js';
import { recuperadoDe, type Recuperacion } from '../../dominio/castigo.js';
import { etiquetaDe } from '../../dominio/documento-por-cobrar.js';
import type { CastigoLeido } from '../puertos/puertos-de-castigos.js';

export interface RecuperacionDto {
  id: string;
  castigoId: string;
  fecha: string;
  monto: string;
  motivo: string;
  estado: string;
}

/** El castigo como viaja en la API y en la auditoría. */
export interface CastigoDto {
  id: string;
  /** El correlativo, como `3/2026`. */
  numero: string;
  clienteId: string;
  clienteNombre: string;
  cargoId: string;
  documento: string;
  clase: string;
  tipoDelDocumento: string;
  fecha: string;
  monto: string;
  recuperado: string;
  causa: string;
  motivo: string;
  respaldo: string;
  tieneArchivo: boolean;
  regimenIsr: string;
  estado: string;
  motivoDeAnulacion: string | null;
  recuperaciones: RecuperacionDto[];
  /** Advertencias fiscales y de respaldo; ninguna impide nada. */
  avisos: string[];
}

export const SIN_ARCHIVO_DE_RESPALDO = 'Falta el archivo del respaldo: adjúntelo para tenerlo a mano.';

export const recuperacionDto = ({ montoCentavos, ...resto }: Recuperacion): RecuperacionDto => ({
  ...resto,
  monto: deCentavos(montoCentavos),
});

/** Lo de la empresa que entra en los avisos. */
export type EntornoDelAviso = Pick<DatosDelAviso, 'inscrita' | 'libroDeComprasActivo'>;

function avisosDe(castigo: CastigoLeido, recuperado: number, entorno: EntornoDelAviso): string[] {
  if (castigo.estado !== 'vigente') return [];
  const datos = { ...entorno, clase: castigo.clase, tipo: castigo.tipoDelDocumento, regimenIsr: castigo.regimenIsr };
  const avisos = [
    ...avisosDelCastigo(datos),
    ...(recuperado > 0 ? avisosDeLaRecuperacion(datos) : []),
    ...(castigo.archivoId === null ? [SIN_ARCHIVO_DE_RESPALDO] : []),
  ];
  // En los regímenes sin efecto, castigo y recuperación dicen lo mismo.
  return [...new Set(avisos)];
}

export function castigoDto(
  castigo: CastigoLeido,
  recuperaciones: readonly Recuperacion[],
  entorno: EntornoDelAviso,
): CastigoDto {
  const propias = recuperaciones.filter((r) => r.castigoId === castigo.id);
  const recuperado = recuperadoDe(propias);
  const { numero, anioDeNumero, montoCentavos, archivoId, serie, numeroDelDocumento, reciboDeOrigen, ...resto } =
    castigo;
  return {
    ...resto,
    numero: numeroConAnio(numero, anioDeNumero, '/'),
    documento: etiquetaDe({ serie, numero: numeroDelDocumento, reciboDeOrigen, tipo: castigo.tipoDelDocumento }),
    monto: deCentavos(montoCentavos),
    recuperado: deCentavos(recuperado),
    tieneArchivo: archivoId !== null,
    recuperaciones: propias.map(recuperacionDto),
    avisos: avisosDe(castigo, recuperado, entorno),
  };
}
