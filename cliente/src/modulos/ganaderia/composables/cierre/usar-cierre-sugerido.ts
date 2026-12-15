import { computed } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiCierre, type EstadoDelCierre } from '../../servicios/cierre.api';
import { cierreSugerido, fechaDeHoy } from './cierre-sugerido';

const SIN_CIERRE: EstadoDelCierre = { cerradoHasta: null, historial: [] };

/** Pregunta, con el efecto explicado, si se cierra Ganadería hasta esa fecha. */
function confirmarCierre(texto: string): Promise<boolean> {
  return usarAvisos().confirmar({
    titulo: `Cerrar Ganadería al ${texto}`,
    mensaje: `Desde ahora no se podrán registrar ni corregir altas, bajas ni cambios de categoría con fecha hasta el ${texto}, porque esas existencias ya se informaron. Reabrir pide un permiso especial y un motivo.`,
    textoConfirmar: `Cerrar al ${texto}`,
  });
}

/** La sugerencia de cerrar Ganadería tras el 30-06 y el 31-12, con la acción de cerrar (pide confirmar y explica el efecto). */
export function usarCierreSugerido() {
  const sesion = usarSesion();
  const carga = usarCarga(
    () => (sesion.puede('ganaderia.periodos.ver') ? apiCierre.consultar() : Promise.resolve(SIN_CIERRE)),
    SIN_CIERRE,
    'No se pudo consultar el cierre de Ganadería.',
  );
  // Si la consulta falló no se sabe hasta cuándo está cerrado: no se sugiere nada.
  const sugerido = computed(() =>
    carga.fallo.value ? null : cierreSugerido(fechaDeHoy(), carga.datos.value.cerradoHasta),
  );

  async function cerrar(): Promise<void> {
    const fecha = sugerido.value;
    const avisos = usarAvisos();
    if (!fecha || !(await confirmarCierre(formatearFecha(fecha)))) return;
    try {
      carga.datos.value = await apiCierre.cerrar(fecha);
      avisos.exito(`Ganadería quedó cerrada al ${formatearFecha(fecha)}.`);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo cerrar Ganadería.');
    }
  }

  return { sugerido, cerradoHasta: computed(() => carga.datos.value.cerradoHasta), cerrar };
}
