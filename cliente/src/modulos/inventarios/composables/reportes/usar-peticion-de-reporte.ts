import { reactive, type ComputedRef } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiReportes, type ReporteDeInventarios } from '../../servicios/reportes.api';

const mensajeDe = (error: unknown, siNoHay: string): string => (error instanceof Error ? error.message : siNoHay);

/** Lo que se ve de la petición: el reporte (o por qué no hay), si va en camino y con qué consulta se armó. */
interface EstadoDePeticion {
  reporte: ReporteDeInventarios | null;
  error: string | null;
  cargando: boolean;
  consulta: Consulta;
  turno: number;
}

/** Trae el reporte y lo deja en el estado; una respuesta de una petición que ya no es la última se descarta. */
async function traer(estado: EstadoDePeticion, ruta: string, consulta: Consulta): Promise<void> {
  const miTurno = ++estado.turno;
  Object.assign(estado, { cargando: true, error: null });
  try {
    const resultado = await apiReportes.ver(ruta, consulta);
    if (miTurno === estado.turno) Object.assign(estado, { reporte: resultado, consulta });
  } catch (error) {
    if (miTurno !== estado.turno) return;
    Object.assign(estado, { reporte: null, error: mensajeDe(error, 'No se pudo armar el reporte. Intente de nuevo.') });
  } finally {
    if (miTurno === estado.turno) estado.cargando = false;
  }
}

/**
 * Pedir un reporte al servidor y llevarlo a Excel. El Excel sale con la consulta del reporte que está a la vista, no
 * con lo que se haya escrito después en los filtros.
 */
export function usarPeticionDeReporte(ruta: ComputedRef<string | undefined>) {
  const avisos = usarAvisos();
  const estado = reactive<EstadoDePeticion>({ reporte: null, error: null, cargando: false, consulta: {}, turno: 0 });

  const pedir = async (consulta: Consulta): Promise<void> => {
    if (ruta.value) await traer(estado, ruta.value, consulta);
  };

  async function exportar(): Promise<void> {
    if (!ruta.value || !estado.reporte) return;
    try {
      guardarArchivo(await apiReportes.exportar(ruta.value, estado.consulta));
    } catch (error) {
      avisos.error(mensajeDe(error, 'No se pudo descargar el archivo.'));
    }
  }

  /** Olvida el reporte a la vista (al cambiar de reporte) y descarta lo que venga en camino. */
  const olvidar = (): void => {
    Object.assign(estado, { turno: estado.turno + 1, reporte: null, error: null, cargando: false });
  };

  return { estado, pedir, exportar, olvidar };
}
