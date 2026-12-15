import { ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiRetiros } from '../../servicios/retiros.api';
import type { Retiro } from '../../servicios/pagos.tipos';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarClaveDeIntento } from './clave-de-intento';
import {
  datosDeRetiro,
  problemasDelRetiro,
  resumenDelRetiro,
  retiroCerrado,
  type EdicionDeRetiro,
} from './edicion-de-retiro';
import { unicaOpcion } from './opciones-de-medios';
import type { usarCustodios } from './usar-custodios';
import type { usarMediosDePago } from './usar-medios-de-pago';

interface Catalogos {
  medios: ReturnType<typeof usarMediosDePago>;
  custodios: ReturnType<typeof usarCustodios>;
}

/** Lo que se escribe: se abre con la fecha de hoy y lo que solo tiene una opción ya elegido; al cambiar de forma se vuelve a escoger. */
function usarEdicionDelRetiro({ medios, custodios }: Catalogos) {
  const edicion = ref<EdicionDeRetiro>(retiroCerrado());
  const medioPorOmision = (forma: EdicionDeRetiro['forma']): string =>
    unicaOpcion(forma === 'cheque' ? medios.opcionesDeChequeras.value : medios.opcionesDeCuentas.value);

  function abrir(): void {
    const unico = custodios.opciones.value.length === 1 ? custodios.opciones.value[0]!.valor : '';
    const forma = retiroCerrado().forma;
    edicion.value = { ...retiroCerrado(), abierta: true, fecha: fechaDeHoy(), custodioUsuarioId: unico };
    edicion.value.medio = medioPorOmision(forma);
  }
  watch(
    () => edicion.value.forma,
    (forma) => {
      edicion.value.medio = medioPorOmision(forma);
    },
  );
  return {
    edicion,
    abrir,
    cerrar: () => {
      edicion.value.abierta = false;
    },
  };
}

/** Lo que se le cuenta al operador antes de confirmar: de qué cuenta o chequera sale y quién lleva el efectivo. */
function resumenAntesDeConfirmar(edicion: EdicionDeRetiro, { medios, custodios }: Catalogos): string {
  const opciones = edicion.forma === 'cheque' ? medios.opcionesDeChequeras : medios.opcionesDeCuentas;
  const medio = opciones.value.find((o) => o.valor === edicion.medio)?.texto.split(' · ')[0] ?? 'la cuenta';
  return resumenDelRetiro(edicion, { custodio: custodios.nombreDe(edicion.custodioUsuarioId), medio });
}

/** La pregunta de sí o no con el resumen de lo que va a pasar. */
function confirmarRetiro(edicion: EdicionDeRetiro, catalogos: Catalogos): Promise<boolean> {
  return usarAvisos().confirmar({
    titulo: 'Confirmar el retiro',
    mensaje: resumenAntesDeConfirmar(edicion, catalogos),
    textoConfirmar: 'Registrar el retiro',
  });
}

/** Abrir un retiro de efectivo: valida, confirma con un resumen y lo registra; el retiro creado llega a `alRegistrar`. */
export function usarRetiroNuevo(catalogos: Catalogos, alRegistrar: (retiro: Retiro) => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const claves = usarClaveDeIntento();
  const { edicion, abrir, cerrar } = usarEdicionDelRetiro(catalogos);

  async function guardar(): Promise<void> {
    errores.value = problemasDelRetiro(edicion.value, fechaDeHoy());
    if (Object.keys(errores.value).length > 0 || !(await confirmarRetiro(edicion.value, catalogos))) return;
    const datos = datosDeRetiro(edicion.value, claves.para(edicion.value));
    let creado: Retiro | null = null;
    const bien = await enviar(async () => {
      creado = await apiRetiros.abrir(datos);
    });
    if (!bien || !creado) return;
    claves.olvidar();
    cerrar();
    usarAvisos().exito('Retiro registrado. Ahora se reparte entre los recibos.');
    await alRegistrar(creado);
  }

  const abrirLimpio = (): void => {
    errores.value = {};
    abrir();
  };
  return { edicion, enviando, errores, abrir: abrirLimpio, cerrar, guardar };
}
