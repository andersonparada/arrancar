import { reactive, type ComputedRef } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiReportes } from '../../servicios/reportes.api';
import type { DefinicionDeReporte } from './definiciones-de-reportes';
import type { VistaDeReporte } from './vista-de-reporte';
import { usarUnidadesDeReporte } from './usar-unidades-de-reporte';
import type { UnidadesDeReporte } from './unidades-de-reporte';
import { vistaDe } from './vistas-de-reportes';

const mensajeDe = (error: unknown, siNoHay: string): string => (error instanceof Error ? error.message : siNoHay);

/** Lo que se ve de la petición: el reporte (o por qué no hay), si va en camino y con qué consulta se armó. */
export interface EstadoDePeticion {
  vista: VistaDeReporte | null;
  error: string | null;
  cargando: boolean;
  consulta: Consulta;
  turno: number;
}

interface Pedido {
  definicion: DefinicionDeReporte;
  consulta: Consulta;
  unidades: UnidadesDeReporte;
}

/** Trae el reporte y lo deja en el estado; la respuesta de una petición que ya no es la última se descarta. */
async function traer(estado: EstadoDePeticion, { definicion, consulta, unidades }: Pedido): Promise<void> {
  const miTurno = ++estado.turno;
  Object.assign(estado, { cargando: true, error: null });
  try {
    const datos = await apiReportes.ver(definicion.ruta, consulta);
    if (miTurno === estado.turno)
      Object.assign(estado, { vista: vistaDe(definicion.clave, datos, unidades), consulta });
  } catch (error) {
    if (miTurno !== estado.turno) return;
    Object.assign(estado, { vista: null, error: mensajeDe(error, 'No se pudo armar el reporte. Intente de nuevo.') });
  } finally {
    if (miTurno === estado.turno) estado.cargando = false;
  }
}

/**
 * Pedir un reporte al servidor y llevarlo a Excel. El Excel sale con la consulta del reporte que está a la vista, no
 * con lo que se haya escrito después en los filtros.
 */
export function usarPeticionDeReporte(definicion: ComputedRef<DefinicionDeReporte | undefined>) {
  const avisos = usarAvisos();
  const unidades = usarUnidadesDeReporte();
  const estado = reactive<EstadoDePeticion>({ vista: null, error: null, cargando: false, consulta: {}, turno: 0 });

  const pedir = async (consulta: Consulta): Promise<void> => {
    if (definicion.value) await traer(estado, { definicion: definicion.value, consulta, unidades: unidades.value });
  };

  async function exportar(): Promise<void> {
    if (!definicion.value || !estado.vista) return;
    try {
      guardarArchivo(await apiReportes.exportar(definicion.value.ruta, estado.consulta));
    } catch (error) {
      avisos.error(mensajeDe(error, 'No se pudo descargar el archivo.'));
    }
  }

  /** Olvida el reporte a la vista (al cambiar de reporte) y descarta lo que venga en camino. */
  const olvidar = (): void => {
    Object.assign(estado, { turno: estado.turno + 1, vista: null, error: null, cargando: false });
  };

  return { estado, pedir, exportar, olvidar };
}
