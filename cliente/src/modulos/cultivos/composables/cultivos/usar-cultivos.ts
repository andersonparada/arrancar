import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCultivos, type Cultivo } from '../../servicios/cultivos.api';
import { datosDeCultivo, edicionDe, type EdicionDeCultivo } from './edicion-de-cultivo';

const SIN_REGISTROS: Cultivo[] = [];

const guardarCultivo = (edicion: EdicionDeCultivo) =>
  edicion.id ? apiCultivos.actualizar(edicion.id, datosDeCultivo(edicion)) : apiCultivos.crear(datosDeCultivo(edicion));

/**
 * La ventana de los cultivos: abrirla y guardar lo escrito, avisando. Un cultivo nuevo sigue con `alCrear` (la lista lo
 * lleva a su ficha para que le agregue variedades y productos); uno editado recarga lo que se ve.
 */
export function usarVentanaDeCultivos(cargar: () => Promise<void>, alCrear?: (cultivo: Cultivo) => unknown) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeCultivo>({ ...edicionDe(), abierta: false });

  function abrir(cultivo?: Cultivo): void {
    edicion.value = edicionDe(cultivo);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    let guardado: Cultivo | null = null;
    if (!(await enviar(async () => (guardado = await guardarCultivo(edicion.value))))) return;
    avisos.exito(esNuevo ? 'Cultivo registrado. Ahora agréguele sus variedades y productos.' : 'Cultivo actualizado.');
    edicion.value.abierta = false;
    if (esNuevo && guardado && alCrear) await alCrear(guardado);
    else await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los cultivos de la empresa: listarlos y registrarlos en una ventana; editarlos se hace en su ficha. */
export function usarCultivos() {
  const router = useRouter();
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiCultivos.listar(), SIN_REGISTROS, 'No se pudieron cargar los cultivos.');
  const ventana = usarVentanaDeCultivos(cargar, (cultivo) =>
    router.push({ name: 'cultivos.cultivos.ficha', params: { cultivoId: cultivo.id } }),
  );

  const intercambio = usarIntercambio(apiCultivos.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, ...ventana };
}
