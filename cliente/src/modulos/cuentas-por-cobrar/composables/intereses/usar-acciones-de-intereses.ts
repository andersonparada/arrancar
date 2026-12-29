import { computed, reactive, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiIntereses, type InteresDeCargo, type InteresesDelCliente } from '../../servicios/intereses.api';
import { problemaDelReparto, repartirElDocumento } from './edicion-de-intereses';

type Datos = () => InteresesDelCliente | null;

/** Lo que se escribe para cobrar el interés: el documento y cuánto de él va a cada cargo. */
function usarRepartoDelDocumento(datos: Datos) {
  const edicion = reactive({ documentoId: '', importes: {} as Record<string, string> });
  const documento = computed(() => datos()?.documentos.find((d) => d.id === edicion.documentoId));
  const cargos = computed(() => (datos()?.cargos ?? []).filter((cargo) => cargo.pendiente !== '0.00'));
  const problema = computed(() =>
    documento.value ? problemaDelReparto(edicion.importes, documento.value.total) : 'Elija el documento.',
  );
  watch(documento, (elegido) => {
    edicion.importes = elegido ? repartirElDocumento(cargos.value, elegido.total) : {};
  });
  const solicitud = () => ({
    clienteId: cargos.value[0]?.clienteId ?? '',
    documentoId: edicion.documentoId,
    lineas: Object.entries(edicion.importes)
      .filter(([, importe]) => Number(importe) > 0)
      .map(([cargoId, importe]) => ({ cargoId, importe })),
  });
  return { edicion, cargos, problema, solicitud };
}

/** Cobrar interés con un documento ya registrado: se reparte su total entre los cargos con interés pendiente. */
export function usarDocumentacionDeIntereses(datos: Datos, alGuardar: () => Promise<void>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const abierta = ref(false);
  const reparto = usarRepartoDelDocumento(datos);
  const cerrar = () => void (abierta.value = false);

  function abrir(): void {
    reparto.edicion.documentoId = '';
    formulario.errores.value = {};
    abierta.value = true;
  }

  async function guardar(): Promise<void> {
    if (reparto.problema.value) return void avisos.error(reparto.problema.value);
    if (!(await formulario.enviar(() => apiIntereses.documentar(reparto.solicitud())))) return;
    cerrar();
    avisos.exito('El interés quedó cargado en ese documento. Registre el cobro cuando se lo paguen.');
    await alGuardar();
  }

  const { enviando, errores } = formulario;
  const { edicion, cargos, problema } = reparto;
  return reactive({ abierta, edicion, cargos, problema, enviando, errores, abrir, cerrar, guardar });
}

/** El cargo cuyo interés se condona y lo que se escribe en la ventana. */
function usarCargoPorCondonar() {
  const cargo = ref<InteresDeCargo | null>(null);
  const edicion = reactive({ motivo: '' });
  const importe = ref('');
  const abierta = computed(() => cargo.value !== null);
  const cerrar = () => void (cargo.value = null);
  const escribirImporte = (valor: string) => void (importe.value = valor);

  function elegir(elegido: InteresDeCargo): void {
    edicion.motivo = '';
    importe.value = elegido.pendiente;
    cargo.value = elegido;
  }

  return { cargo, edicion, importe, abierta, cerrar, escribirImporte, elegir };
}

/** Condonar interés de un cargo, todo o una parte, con motivo. */
export function usarCondonacionDeInteres(alGuardar: () => Promise<void>) {
  const avisos = usarAvisos();
  const formulario = usarFormulario();
  const eleccion = usarCargoPorCondonar();

  function abrir(elegido: InteresDeCargo): void {
    formulario.errores.value = {};
    eleccion.elegir(elegido);
  }

  async function guardar(): Promise<void> {
    const elegido = eleccion.cargo.value;
    if (!elegido) return;
    const { clienteId, cargoId } = elegido;
    const solicitud = { clienteId, cargoId, importe: eleccion.importe.value, motivo: eleccion.edicion.motivo };
    if (!(await formulario.enviar(() => apiIntereses.condonar(solicitud)))) return;
    eleccion.cerrar();
    avisos.exito('El interés quedó condonado.');
    await alGuardar();
  }

  const { enviando, errores } = formulario;
  return reactive({ ...eleccion, enviando, errores, abrir, guardar });
}
