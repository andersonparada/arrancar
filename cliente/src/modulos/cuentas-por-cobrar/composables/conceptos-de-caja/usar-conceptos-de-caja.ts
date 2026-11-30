import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiConceptosDeCaja, type ConceptoDeCaja } from '../../servicios/conceptos-de-caja.api';
import { datosDeConceptoDeCaja, edicionDe, type EdicionDeConceptoDeCaja } from './edicion-de-concepto-de-caja';

const SIN_REGISTROS: ConceptoDeCaja[] = [];

const guardarConceptoDeCaja = (edicion: EdicionDeConceptoDeCaja) =>
  edicion.id
    ? apiConceptosDeCaja.actualizar(edicion.id, datosDeConceptoDeCaja(edicion))
    : apiConceptosDeCaja.crear(datosDeConceptoDeCaja(edicion));

/** La ventana de los conceptos de caja: abrirla y guardar lo escrito, avisando y recargando la lista. */
function usarVentanaDeConceptosDeCaja(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeConceptoDeCaja>({ ...edicionDe(), abierta: false });

  function abrir(conceptoDeCaja?: ConceptoDeCaja): void {
    edicion.value = edicionDe(conceptoDeCaja);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const esNuevo = edicion.value.id === null;
    if (!(await enviar(() => guardarConceptoDeCaja(edicion.value)))) return;
    avisos.exito(esNuevo ? 'Concepto de caja registrado.' : 'Concepto de caja actualizado.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Los conceptos de caja de la empresa: listarlos, registrarlos y editarlos en una ventana. */
export function usarConceptosDeCaja() {
  const {
    datos: registros,
    cargando,
    cargar,
  } = usarCarga(() => apiConceptosDeCaja.listar(), SIN_REGISTROS, 'No se pudieron cargar los conceptos de caja.');
  const ventana = usarVentanaDeConceptosDeCaja(cargar);

  const intercambio = usarIntercambio(apiConceptosDeCaja.intercambio, cargar);

  return { registros, cargando, cargar, intercambio, ...ventana };
}
