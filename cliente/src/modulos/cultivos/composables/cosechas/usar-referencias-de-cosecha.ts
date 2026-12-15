import { computed, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
import { apiProductosDeCultivo, type ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';
import { apiReferenciasDeAplicacion, type BodegaParaAplicar } from '../../servicios/referencias-de-aplicacion.api';
import { opcionesDeBodegas } from '../aplicaciones/opciones-de-aplicacion';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { opcionesDeCiclosParaCosecha, opcionesDeProductos, productosDelDestino } from './opciones-de-cosecha';

const SIN_PRODUCTOS: ProductoDeCultivo[] = [];
const SIN_BODEGAS: BodegaParaAplicar[] = [];

/** Pide la lista solo si el usuario puede verla; si no, queda vacía sin molestar con un error. */
function listaSiPuede<T>(puede: boolean, pedir: () => Promise<T>, vacia: T) {
  return usarCarga(() => (puede ? pedir() : Promise.resolve(vacia)), vacia, 'No se pudo cargar una lista.');
}

interface CicloConProductos {
  ciclo: Ciclo | null;
  productos: ProductoDeCultivo[];
}

const SIN_CICLO: CicloConProductos = { ciclo: null, productos: SIN_PRODUCTOS };

/** El ciclo elegido completo (cultivo y destino) y los productos de su cultivo que él da. */
function usarProductosDelCiclo(cicloId: Ref<string | null>, permisos: { ciclos: boolean; cultivos: boolean }) {
  const { datos, cargando, cargar } = listaSiPuede(
    permisos.ciclos && permisos.cultivos,
    async (): Promise<CicloConProductos> => {
      if (!cicloId.value) return SIN_CICLO;
      const ciclo = await apiCiclos.obtener(cicloId.value);
      return { ciclo, productos: await apiProductosDeCultivo.listar(ciclo.cultivoId) };
    },
    SIN_CICLO,
  );
  watch(cicloId, () => void cargar());
  const productos = computed(() => productosDelDestino(datos.value.productos, datos.value.ciclo?.destinoId ?? null));
  return { cargandoProductos: cargando, productos };
}

/**
 * Lo que se puede elegir al registrar una cosecha. Cada lista se pide solo si el usuario puede verla: sin ver ciclos
 * o cultivos no hay productos para elegir (la pantalla lo dice); sin ver bodegas, no hay bodega que elegir.
 */
export function usarReferenciasDeCosecha(cicloId: Ref<string | null>) {
  const sesion = usarSesion();
  const catalogos = usarCatalogosDeCultivos();
  const puedeVerCiclos = sesion.puede('cultivos.ciclos.ver');
  const puedeVerCultivos = sesion.puede('cultivos.cultivos.ver');
  const bodegas = listaSiPuede(
    sesion.puede('inventarios.bodegas.ver'),
    () => apiReferenciasDeAplicacion.bodegas(),
    SIN_BODEGAS,
  ).datos;
  const deProductos = usarProductosDelCiclo(cicloId, { ciclos: puedeVerCiclos, cultivos: puedeVerCultivos });
  return {
    ...deProductos,
    sinPermisoParaProductos: !puedeVerCiclos || !puedeVerCultivos,
    opcionesDeCiclos: computed(() => opcionesDeCiclosParaCosecha(catalogos.value.ciclosParaLabor)),
    opcionesDeBodegas: computed(() => opcionesDeBodegas(bodegas.value, [])),
    opcionesDeProductos: computed(() => opcionesDeProductos(deProductos.productos.value)),
  };
}
