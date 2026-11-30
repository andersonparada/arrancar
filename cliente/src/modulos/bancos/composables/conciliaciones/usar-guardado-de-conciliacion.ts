import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConciliaciones, type Conciliacion } from '../../servicios/conciliaciones.api';
import { mensajesDeAvisos } from '../movimientos/avisos-de-bancos';
import { juntarAvisosDeMarcas } from './avisos-de-marcas';

/** Guardar las marcas; los avisos que el servidor da (p. ej. posfechado cobrado pronto) se quedan a la vista en esta visita. */
function usarMarcasGuardadas(
  conciliacion: Ref<Conciliacion | null>,
  enviar: (accion: () => Promise<unknown>) => Promise<boolean>,
) {
  const avisosDeMarcas = ref<string[]>([]);
  /** `cuotas` solo cuenta en la conciliación de una tarjeta; en las demás no se mandan. */
  function guardarMarcas(marcados: ReadonlySet<string>, cuotas?: ReadonlySet<string>): Promise<boolean> {
    const id = conciliacion.value?.id;
    if (!id) return Promise.resolve(false);
    return enviar(async () => {
      const cuotaIds = conciliacion.value?.corte && cuotas ? [...cuotas] : undefined;
      conciliacion.value = await apiConciliaciones.guardarMarcas(id, [...marcados], cuotaIds);
      avisosDeMarcas.value = juntarAvisosDeMarcas(avisosDeMarcas.value, mensajesDeAvisos(conciliacion.value));
    });
  }
  return { avisosDeMarcas, guardarMarcas };
}

/** Guarda las marcas, termina y autoriza en el servidor; cada acción reemplaza el documento cargado. */
export function usarGuardadoDeConciliacion(conciliacion: Ref<Conciliacion | null>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { avisosDeMarcas, guardarMarcas } = usarMarcasGuardadas(conciliacion, enviar);

  /** Guarda el saldo transcrito; el servidor devuelve el documento con la comparación ya calculada. */
  async function guardarSaldo(saldo: string | null): Promise<void> {
    const id = conciliacion.value?.id;
    if (!id || enviando.value) return;
    await enviar(async () => (conciliacion.value = await apiConciliaciones.transcribirSaldo(id, saldo)));
  }

  async function terminar(): Promise<void> {
    const id = conciliacion.value?.id;
    if (!id || !(await enviar(async () => (conciliacion.value = await apiConciliaciones.terminar(id))))) return;
    avisos.exito('Conciliación terminada: queda elaborada, a la espera de autorización.');
  }

  async function autorizar(): Promise<void> {
    const id = conciliacion.value?.id;
    if (!id || !(await enviar(async () => (conciliacion.value = await apiConciliaciones.autorizar(id))))) return;
    avisos.exito('Conciliación autorizada: el mes queda bloqueado.');
  }

  return { guardando: enviando, errores, avisosDeMarcas, guardarMarcas, guardarSaldo, terminar, autorizar };
}
