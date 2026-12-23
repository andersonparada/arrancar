import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiJornadas, type DatosParaLasAltas } from '../../servicios/jornadas.api';

const SIN_DATOS: DatosParaLasAltas | null = null;

/** El plazo que falta, las jornadas anteriores y cómo cobrará quien se dé de alta. Solo si puede dar de alta. */
export function usarDatosParaAltas(jornadaId: string, puede: boolean) {
  const carga = usarCarga(
    async () => (puede ? apiJornadas.datosParaAltas(jornadaId) : SIN_DATOS),
    SIN_DATOS,
    'No se pudieron revisar los datos para dar de alta.',
  );
  return { datos: carga.datos, recargar: carga.cargar };
}
