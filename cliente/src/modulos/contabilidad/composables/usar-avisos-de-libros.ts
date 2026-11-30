import { onMounted, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiImpresiones } from '../servicios/impresiones.api';

/**
 * Los avisos de libros atrasados (P-5) para el inicio del módulo. Solo informan: si no se pueden traer o el usuario no
 * ve las impresiones, simplemente no se muestran.
 */
export function usarAvisosDeLibros() {
  const sesion = usarSesion();
  const avisos = ref<string[]>([]);
  onMounted(async () => {
    if (!sesion.puede('contabilidad.impresiones.ver')) return;
    avisos.value = (await apiImpresiones.listar().catch(() => null))?.avisos ?? [];
  });
  return { avisos };
}
