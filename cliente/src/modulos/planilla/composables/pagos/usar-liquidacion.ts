import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRetiros } from '../../servicios/retiros.api';
import type { Retiro } from '../../servicios/pagos.tipos';
import {
  datosDeLiquidacion,
  faltanteDe,
  liquidacionCerrada,
  liquidacionInicial,
  problemasDeLiquidacion,
  resumenDeLiquidacion,
  type EdicionDeLiquidacion,
} from './liquidacion';
import { unicaOpcion } from './opciones-de-medios';
import type { usarMediosDePago } from './usar-medios-de-pago';

/** Pregunta con el resumen; un faltante se marca como acción peligrosa porque no se puede deshacer. */
function confirmarLiquidacion(edicion: EdicionDeLiquidacion, disponible: string): Promise<boolean> {
  return usarAvisos().confirmar({
    titulo: 'Cerrar el retiro',
    mensaje: resumenDeLiquidacion(edicion, disponible),
    textoConfirmar: 'Cerrar el retiro',
    peligroso: (faltanteDe(edicion, disponible) ?? 0) > 0,
  });
}

type Datos = { medios: ReturnType<typeof usarMediosDePago>; retiro: () => Retiro | null };

/** Lo que se escribe: se abre suponiendo que el custodio devuelve todo y con la cuenta si solo hay una. */
function usarEdicionDeLiquidacion(datos: Datos, alAbrir: () => void) {
  const edicion = ref<EdicionDeLiquidacion>(liquidacionCerrada());
  const disponible = (): string => datos.retiro()?.disponible ?? '0';
  const abrir = (): void => {
    alAbrir();
    const cuentaBancariaId = unicaOpcion(datos.medios.opcionesDeCuentas.value);
    edicion.value = { ...liquidacionInicial(disponible()), cuentaBancariaId };
  };
  const cerrar = (): void => {
    edicion.value.abierta = false;
  };
  return { edicion, disponible, abrir, cerrar };
}

/** Liquidar un retiro: lo que devuelve el custodio, el depósito y, si falta dinero, su motivo y su destino. */
export function usarLiquidacion(datos: Datos, alTerminar: (liquidado: Retiro) => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const { edicion, disponible, abrir, cerrar } = usarEdicionDeLiquidacion(datos, () => (errores.value = {}));

  async function guardar(): Promise<void> {
    errores.value = problemasDeLiquidacion(edicion.value, disponible());
    const retiro = datos.retiro();
    if (!retiro || Object.keys(errores.value).length > 0) return;
    if (!(await confirmarLiquidacion(edicion.value, disponible()))) return;
    let liquidado: Retiro | null = null;
    const datosEnviados = datosDeLiquidacion(edicion.value, disponible());
    const bien = await enviar(async () => {
      liquidado = await apiRetiros.liquidar(retiro.id, datosEnviados);
    });
    if (!bien || !liquidado) return;
    usarAvisos().exito('Retiro cerrado.');
    cerrar();
    await alTerminar(liquidado);
  }

  return { edicion, enviando, errores, abrir, cerrar, guardar };
}
