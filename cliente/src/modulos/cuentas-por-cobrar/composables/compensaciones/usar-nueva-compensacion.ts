import { computed, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiCompensaciones,
  type CompensacionConDetalle,
  type PropuestaDeCompensacion,
} from '../../servicios/compensaciones.api';
import { fechaDeHoy } from '../reglas-de-acciones';
import {
  edicionInicial,
  igualar,
  resumenDeLados,
  resumenParaConfirmar,
  solicitudDeCompensacion,
  type EdicionDeCompensacion,
} from './edicion-de-compensacion';
import { erroresDeCompensacion } from './errores-de-compensacion';
import { usarConfirmacionesVigentes } from './usar-confirmaciones-vigentes';

interface Formulario {
  propuesta: Ref<PropuestaDeCompensacion | null>;
  edicion: Ref<EdicionDeCompensacion>;
}

function confirmarCompensacion(propuesta: PropuestaDeCompensacion, edicion: EdicionDeCompensacion) {
  const resumen = resumenDeLados(propuesta, edicion);
  const mensaje = resumenParaConfirmar(propuesta.nombre, resumen, edicion.tipoDeRespaldo);
  return usarAvisos().confirmar({ titulo: 'Compensar', mensaje, textoConfirmar: 'Compensar' });
}

/** Confirma con el resumen, envía y deja los errores en sus campos. La clave evita guardarla dos veces. */
function usarGuardado({ propuesta, edicion }: Formulario, alGuardar: (c: CompensacionConDetalle) => unknown) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const clave = crypto.randomUUID();
  let guardada: CompensacionConDetalle | null = null;

  async function guardar(): Promise<void> {
    const actual = propuesta.value;
    if (!actual || enviando.value) return;
    const faltan = erroresDeCompensacion(actual, edicion.value, fechaDeHoy());
    errores.value = faltan;
    if (Object.keys(faltan).length > 0 || !(await confirmarCompensacion(actual, edicion.value))) return;
    const bien = await enviar(async () => {
      guardada = await apiCompensaciones.registrar(solicitudDeCompensacion(actual, edicion.value, clave));
    });
    if (!bien || !guardada) return;
    avisos.exito(`Compensación ${guardada.numero} anotada.`);
    guardada.avisos.forEach((aviso) => avisos.info(aviso));
    await alGuardar(guardada);
  }

  return { enviando, errores, guardar };
}

/** La pantalla «Compensar lo que se deben» de un cliente que además es proveedor. */
export function usarNuevaCompensacion(clienteId: () => string) {
  const router = useRouter();
  const edicion = ref<EdicionDeCompensacion>(edicionInicial(null));
  const carga = usarCarga<PropuestaDeCompensacion | null>(
    async () => {
      const propuesta = await apiCompensaciones.proponer(clienteId());
      edicion.value = edicionInicial(propuesta);
      return propuesta;
    },
    null,
    'No se pudo preparar la compensación.',
  );
  const propuesta = carga.datos;
  const resumen = computed(() => (propuesta.value ? resumenDeLados(propuesta.value, edicion.value) : null));
  const guardado = usarGuardado({ propuesta, edicion }, ({ id }) =>
    router.push({ name: 'cuentas-por-cobrar.compensaciones.ficha', params: { id } }),
  );
  const preguntas = usarConfirmacionesVigentes(edicion, guardado.errores);
  const emparejar = (): void => {
    if (propuesta.value) edicion.value = igualar(propuesta.value, edicion.value);
  };
  return { ...carga, ...guardado, propuesta, edicion, resumen, preguntas, emparejar };
}
