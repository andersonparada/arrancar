import { computed, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '../../almacenes/avisos';
import { usarSesion } from '../../almacenes/sesion';
import { ErrorApi } from '../../servicios/cliente-http';
import { apiPlataforma, type CuentaPlataforma, type EstadoDeAlta } from '../../servicios/plataforma.api';
import { armarGuiaDeAlta, mensajeDeFalloDeLaGuia } from './guia-de-alta';

/** Entrar a la empresa deja rastro en la bitácora de soporte; se lleva directo a Configuración. */
function usarEntradaALaEmpresa(abierta: Ref<boolean>) {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const router = useRouter();
  return async (empresaId: string): Promise<void> => {
    try {
      await sesion.cambiarEmpresa(empresaId);
      abierta.value = false;
      await router.push('/configuracion');
      avisos.info(`Trabajando en ${sesion.empresa?.nombre}`);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo entrar a la empresa.');
    }
  };
}

/** La guía «Alta de un cliente»: lo que soporte debe dejar listo en una cuenta, pedido solo al abrirla. */
export function usarGuiaDeAlta() {
  const sesion = usarSesion();
  const abierta = ref(false);
  const cuenta = ref<CuentaPlataforma | null>(null);
  const estado = ref<EstadoDeAlta | null>(null);
  const cargando = ref(false);
  const fallo = ref('');
  const vista = computed(() => (estado.value ? armarGuiaDeAlta(estado.value, sesion.empresasDisponibles) : null));

  async function abrir(nueva: CuentaPlataforma): Promise<void> {
    Object.assign(cuenta, { value: nueva });
    const sigueAbierta = () => cuenta.value?.id === nueva.id;
    [abierta.value, estado.value, fallo.value, cargando.value] = [true, null, '', true];
    try {
      const recibido = await apiPlataforma.estadoDeAlta(nueva.id);
      if (sigueAbierta()) estado.value = recibido;
    } catch (error) {
      if (sigueAbierta()) fallo.value = mensajeDeFalloDeLaGuia(error instanceof ErrorApi ? error.estado : undefined);
    } finally {
      if (sigueAbierta()) cargando.value = false;
    }
  }

  const entrarALaEmpresa = usarEntradaALaEmpresa(abierta);
  return { abierta, cuenta, vista, cargando, fallo, abrir, entrarALaEmpresa, cerrar: () => (abierta.value = false) };
}
