import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiPorFacturar, type EntradaPorFacturar } from '../../servicios/por-facturar.api';
import { estaPendiente } from './senales';

/** Los proveedores que tienen algo anotado sin factura; sin permiso de ligar no se pregunta nada. */
export function usarProveedoresPorLigar() {
  const sesion = usarSesion();
  const puede =
    sesion.puede('inventarios.entradas-por-facturar.ligar') && sesion.puede('inventarios.entradas-por-facturar.ver');
  const { datos } = usarCarga<EntradaPorFacturar[]>(
    async () => (puede ? apiPorFacturar.listar() : []),
    [],
    'No se pudo revisar lo anotado sin factura.',
  );
  return computed(() => datos.value.filter(estaPendiente).map((entrada) => entrada.proveedorNombre));
}
