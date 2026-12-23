import { reactive } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi, type Consulta } from '@/modulos/core/servicios/cliente-http';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiReportesDeCartera } from '../../servicios/reportes-de-cartera.api';
import { ARMADORES } from './armar-tabla';
import type { ClaveDeReporteDeCartera } from './definiciones-de-cartera';
import type { TablaDeCartera } from './tabla-de-cartera';

interface Pedido {
  clave: ClaveDeReporteDeCartera;
  consulta: Consulta;
}

interface Estado {
  tabla: TablaDeCartera | null;
  error: string | null;
  cargando: boolean;
  /** Lo que se puede llevar a Excel: el reporte a la vista, o el que no cupo en pantalla. */
  exportable: Pedido | null;
  turno: number;
}

const mensajeDe = (error: unknown, siNoHay: string): string => (error instanceof Error ? error.message : siNoHay);

const noCupo = (error: unknown): boolean =>
  error instanceof ErrorApi && error.codigo === 'reporte_con_demasiadas_lineas';

/** Trae el reporte; la respuesta de una petición que ya no es la última se descarta. */
async function traer(estado: Estado, pedido: Pedido): Promise<void> {
  const miTurno = ++estado.turno;
  Object.assign(estado, { cargando: true, error: null });
  try {
    const respuesta = await apiReportesDeCartera.ver<never>(pedido.clave, pedido.consulta);
    if (miTurno !== estado.turno) return;
    Object.assign(estado, { tabla: ARMADORES[pedido.clave](respuesta), exportable: pedido, cargando: false });
  } catch (error) {
    if (miTurno !== estado.turno) return;
    const mensaje = mensajeDe(error, 'No se pudo armar el reporte. Intente de nuevo.');
    const exportable = noCupo(error) ? pedido : null;
    Object.assign(estado, { tabla: null, error: mensaje, exportable, cargando: false });
  }
}

/** Pedir un reporte de cartera y llevarlo a Excel con los mismos filtros. */
export function usarPeticionDeCartera() {
  const avisos = usarAvisos();
  const estado = reactive<Estado>({ tabla: null, error: null, cargando: false, exportable: null, turno: 0 });

  const pedir = (clave: ClaveDeReporteDeCartera, consulta: Consulta) => traer(estado, { clave, consulta });

  async function exportar(): Promise<void> {
    if (!estado.exportable) return;
    const { clave, consulta } = estado.exportable;
    try {
      guardarArchivo(await apiReportesDeCartera.exportar(clave, consulta));
    } catch (error) {
      avisos.error(mensajeDe(error, 'No se pudo descargar el archivo.'));
    }
  }

  /** Al cambiar de reporte se olvida lo que había y lo que venga en camino. */
  const olvidar = (): void => {
    Object.assign(estado, { tabla: null, error: null, cargando: false, exportable: null, turno: estado.turno + 1 });
  };

  return { estado, pedir, exportar, olvidar };
}
