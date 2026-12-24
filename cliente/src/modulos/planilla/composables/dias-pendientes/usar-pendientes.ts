import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { PendientesDeDias, PrecioPendiente } from '../../servicios/dias-de-cuadrilla.tipos';
import { apiLabores } from '../../servicios/labores.api';
import { textoDePrecio } from './textos-de-pendientes';

const NADA: PendientesDeDias = { precios: [], porAtender: [] };

/** Los nombres de las fincas, para decir en cuál falta el precio; sin permiso de verlas no se dicen. */
function usarNombresDeFincas() {
  const puede = usarSesion().puede('empresas.localidades.ver');
  const nombres = ref(new Map<string, string>());
  async function cargar(): Promise<void> {
    if (!puede) return;
    const fincas = await apiLabores.localidades().catch(() => []);
    nombres.value = new Map(fincas.map((f) => [f.id, f.nombre]));
  }
  void cargar();
  return nombres;
}

/** Lo pendiente del día de la cuadrilla; sin permiso de ver los días no se pide ni se muestra nada. */
export function usarPendientes() {
  const ve = usarSesion().puede('planilla.dias-de-cuadrilla.ver');
  const carga = usarCarga(
    async () => (ve ? apiDiasDeCuadrilla.pendientes() : NADA),
    NADA,
    'No se pudieron traer los pendientes del día de la cuadrilla.',
  );
  const fincas = usarNombresDeFincas();
  const textosDePrecios = computed(
    () => (precios: readonly PrecioPendiente[]) =>
      precios.map((precio) => ({ precio, texto: textoDePrecio(precio, fincas.value.get(precio.localidadId) ?? null) })),
  );
  return { datos: carga.datos, cargar: carga.cargar, textosDePrecios };
}
