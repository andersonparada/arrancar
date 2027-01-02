import { computed, ref, watch, type Ref } from 'vue';
import { proveedoresEnCuentasPorPagar } from '../conceptos/compras-pagadas-en-el-libro';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCheques } from '../../servicios/cheques.api';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSugerencias } from '../../servicios/sugerencias.api';
import { usarSugerenciaAlCapturar } from '../sugerencias/usar-sugerencia-al-capturar';
import { liberarReservados, opcionesDeConceptoDeCheque } from '../conceptos/opciones-de-concepto';
import { usarCatalogoDeConceptos } from '../conceptos/usar-catalogo-de-conceptos';
import { mensajesDeAvisos } from '../movimientos/avisos-de-bancos';
import { enlaceParaImprimir } from '../impresion-de-cheques/enlace-de-impresion';
import { solicitudDeChequeElegido } from '../solicitudes/edicion-de-solicitud';
import { usarAprobacionRequerida } from '../solicitudes/usar-aprobacion-requerida';
import { datosDeEmisionDeCheque, edicionDeCheque, type EdicionDeCheque } from './edicion-de-cheque';
import { usarSeleccionDeCheque } from './usar-seleccion-de-cheque';

/** Los conceptos del cheque (con «Pago a proveedores» solo sin Cuentas por pagar) y el que propone el servidor. */
function usarConceptosDeCheque(edicion: Ref<EdicionDeCheque>) {
  const sesion = usarSesion();
  const { conceptos } = usarCatalogoDeConceptos();
  const opcionesDeConceptos = computed(() =>
    opcionesDeConceptoDeCheque(
      liberarReservados(conceptos.value, sesion.moduloActivo),
      proveedoresEnCuentasPorPagar(sesion),
    ),
  );
  const { sugerencia } = usarSugerenciaAlCapturar({
    edicion,
    opciones: opcionesDeConceptos,
    pregunta: (datos) => apiSugerencias.paraCheque(datos),
    habilitada: () => edicion.value.abierta && sesion.puede('bancos.cheques.emitir'),
  });
  return { opcionesDeConceptos, sugerencia };
}

/** Enviar la emisión: avisar, cerrar la ventana y recargar; los errores se reparten por campo. */
function usarEmision(edicion: Ref<EdicionDeCheque>, chequeraDe: Map<string, string>, alGuardar: () => Promise<void>) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();

  const { requerida, registrar, solicitar } = usarAprobacionRequerida({
    edicion,
    enviar,
    datos: () => solicitudDeChequeElegido(edicion.value, chequeraDe),
    alTerminar: alGuardar,
  });

  async function guardar(): Promise<void> {
    const { chequeId } = edicion.value;
    if (!chequeId) return;
    let respuesta: Awaited<ReturnType<typeof apiCheques.emitir>> | null = null;
    const emitido = await registrar(async () => {
      respuesta = await apiCheques.emitir(chequeId, datosDeEmisionDeCheque(edicion.value));
    });
    if (!emitido) return;
    avisos.exito('Cheque emitido.', enlaceParaImprimir(chequeId, sesion.puede('bancos.cheques.imprimir')));
    mensajesDeAvisos(respuesta).forEach((mensaje) => avisos.info(mensaje));
    edicion.value.abierta = false;
    await alGuardar();
  }

  return { enviando, errores, guardar, requerida, solicitar };
}

/** La ventana de emitir un cheque desde Cheques: elegir cuenta, número y concepto, y guardarlo. */
export function usarFormularioDeCheque(alGuardar: () => Promise<void>) {
  const edicion = ref<EdicionDeCheque>({ ...edicionDeCheque(), abierta: false });
  const cuentaElegida = computed(() => edicion.value.cuentaBancariaId);
  const { opciones: opcionesDeCheque, sugerido, chequeraDe } = usarSeleccionDeCheque(cuentaElegida);
  const { opcionesDeConceptos, sugerencia } = usarConceptosDeCheque(edicion);
  const emision = usarEmision(edicion, chequeraDe, alGuardar);

  watch(sugerido, (chequeId) => (edicion.value.chequeId = chequeId));

  function nueva(): void {
    edicion.value = edicionDeCheque();
    emision.errores.value = {};
  }

  return { edicion, ...emision, opcionesDeCheque, opcionesDeConcepto: opcionesDeConceptos, sugerencia, nueva };
}
