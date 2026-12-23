import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiProductosDeCultivo, type ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';
import { nombrarSubproductos } from './guia-tras-cierre';

const SIN_PRODUCTOS: ProductoDeCultivo[] = [];

/** Cómo se llaman los subproductos del cultivo, para la guía de un ciclo cerrado. */
export function usarSubproductosDelCultivo(cultivoId: string) {
  const puedeVer = usarSesion().puede('cultivos.cultivos.ver');
  const { datos } = usarCarga(
    () => (puedeVer ? apiProductosDeCultivo.listar(cultivoId) : Promise.resolve(SIN_PRODUCTOS)),
    SIN_PRODUCTOS,
    'No se pudieron cargar los productos del cultivo.',
  );
  return computed(() => nombrarSubproductos(datos.value));
}
