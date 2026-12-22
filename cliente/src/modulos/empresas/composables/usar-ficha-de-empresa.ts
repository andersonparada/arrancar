import { computed, watch, type Ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import type { Empresa } from '../servicios/empresas.api';
import { apiDatosDeEmpresa, type CargaInicial, type DatosFiscales } from '../servicios/datos-de-empresa.api';
import { detallesDeCargaInicial, detallesDeEmpresa } from './detalles-de-empresa';
import { estadoDeFichaDeEmpresa } from './estado-de-ficha-de-empresa';
import { usarEmpresas } from './usar-empresas';

const estadoDeLaFicha = (
  pantalla: Pick<ReturnType<typeof usarEmpresas>, 'cargando' | 'fallo'>,
  empresa: Ref<Empresa | null>,
) =>
  computed(() =>
    estadoDeFichaDeEmpresa({
      cargando: pantalla.cargando.value,
      fallo: pantalla.fallo.value,
      hayEmpresa: empresa.value !== null,
    }),
  );

/** La carga inicial y los datos fiscales de la ficha; se vuelven a traer al cerrar la ventana de edición, que pudo cambiarlos. */
function usarDatosDeLaFicha(empresaId: string, edicion: Ref<{ abierta: boolean }>) {
  const carga = usarCarga<CargaInicial | null>(
    () => apiDatosDeEmpresa.obtenerCargaInicial(empresaId),
    null,
    'No se pudo cargar la carga inicial de la empresa.',
  );
  const fiscales = usarCarga<DatosFiscales | null>(
    () => apiDatosDeEmpresa.obtenerDatosFiscales(empresaId),
    null,
    'No se pudieron cargar los datos fiscales de la empresa.',
  );
  watch(
    () => edicion.value.abierta,
    (abierta) => {
      if (!abierta) void Promise.all([carga.cargar(), fiscales.cargar()]);
    },
  );
  return { carga: carga.datos, fiscales: fiscales.datos };
}

/** La ficha de una empresa: sus datos, la fecha de inicio y la ventana de edición, que es la misma de la lista. */
export function usarFichaDeEmpresa(empresaId: string) {
  const pantalla = usarEmpresas();
  const { carga, fiscales } = usarDatosDeLaFicha(empresaId, pantalla.edicion);
  const empresa = computed(() => pantalla.empresas.value.find(({ id }) => id === empresaId) ?? null);
  const detalles = computed(() => [
    ...(empresa.value ? detallesDeEmpresa(empresa.value, fiscales.value) : []),
    ...(carga.value ? detallesDeCargaInicial(carga.value) : []),
  ]);
  const estado = estadoDeLaFicha(pantalla, empresa);
  return { ...pantalla, empresa, detalles, estado };
}
