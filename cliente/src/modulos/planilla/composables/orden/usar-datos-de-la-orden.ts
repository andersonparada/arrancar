import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import { apiEmbargos, type Autorizacion, type ResumenDeResoluciones } from '../../servicios/embargos.api';
import { apiInformes, type Informe } from '../../servicios/informes.api';
import { apiRetenciones, type PagoDeRetencion } from '../../servicios/retenciones.api';

export interface DatosDeLaFicha {
  orden: Descuento;
  /** `null` sin ver montos. */
  resumen: ResumenDeResoluciones | null;
  informes: Informe[];
  autorizaciones: Autorizacion[];
  /** `null` sin permiso de ver las retenciones. */
  pagos: PagoDeRetencion[] | null;
}

export interface LoQueVeDeLaOrden {
  verMontos: boolean;
  verPagos: boolean;
}

/** Cada parte pide su permiso: lo que no se puede ver no se pide. */
async function traer(id: string, { verMontos, verPagos }: LoQueVeDeLaOrden): Promise<DatosDeLaFicha> {
  const [orden, informes, resumen, autorizaciones, pagos] = await Promise.all([
    apiDescuentos.obtener(id),
    apiInformes.deLaOrden(id),
    verMontos ? apiEmbargos.resoluciones(id) : null,
    verMontos ? apiEmbargos.autorizaciones(null) : [],
    verPagos ? apiRetenciones.pagos(id) : null,
  ]);
  return { orden, informes, resumen, pagos, autorizaciones: autorizaciones.filter((a) => a.descuentoId === id) };
}

export function usarDatosDeLaOrden(id: string) {
  const sesion = usarSesion();
  const ve = {
    verMontos: sesion.puede('planilla.montos.ver'),
    verPagos: sesion.puede('planilla.retenciones.ver'),
  };
  const { datos, cargando, cargar } = usarCarga<DatosDeLaFicha | null>(
    () => traer(id, ve),
    null,
    'No se pudo cargar la orden.',
  );
  return { datos, cargando, cargar, ve, orden: computed(() => datos.value?.orden ?? null) };
}
