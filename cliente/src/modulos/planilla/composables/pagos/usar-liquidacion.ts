import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiReferenciasDePlanilla, type PersonaParaElegir } from '../../servicios/referencias-de-planilla.api';
import { apiRetiros } from '../../servicios/retiros.api';
import type { Retiro } from '../../servicios/pagos.tipos';
import {
  datosDeLiquidacion,
  faltanteDe,
  liquidacionCerrada,
  liquidacionInicial,
  problemasDeLiquidacion,
  resumenDeLiquidacion,
  terceroDelCustodio,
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

const SIN_TERCEROS: PersonaParaElegir[] = [];

/** Los terceros a quienes se les puede cobrar un faltante; sin permiso para verlos quedan vacíos y no se cobra. */
function usarTercerosDelCobro() {
  const sesion = usarSesion();
  const puedeVer = sesion.puede('terceros.ver');
  const carga = usarCarga(
    () => (puedeVer ? apiReferenciasDePlanilla.tercerosActivos() : Promise.resolve(SIN_TERCEROS)),
    SIN_TERCEROS,
    'No se pudieron cargar los terceros.',
  );
  return {
    cargar: carga.cargar,
    opciones: computed(() => carga.datos.value.map((tercero) => ({ valor: tercero.id, texto: tercero.nombreMostrar }))),
    cobroPermitido: computed(() => sesion.config<boolean>('planilla.pagos.permitir_cobro_al_custodio', true)),
  };
}

/** Lo que se escribe: se abre suponiendo que el custodio devuelve todo y con la cuenta si solo hay una. */
function usarEdicionDeLiquidacion(datos: Datos, alAbrir: () => void) {
  const terceros = usarTercerosDelCobro();
  const edicion = ref<EdicionDeLiquidacion>(liquidacionCerrada());
  const disponible = (): string => datos.retiro()?.disponible ?? '0';
  const abrir = async (): Promise<void> => {
    alAbrir();
    const cuentaBancariaId = unicaOpcion(datos.medios.opcionesDeCuentas.value);
    edicion.value = { ...liquidacionInicial(disponible()), cuentaBancariaId };
    await terceros.cargar();
    edicion.value.custodioTerceroId = terceroDelCustodio(terceros.opciones.value, datos.retiro()?.custodio ?? '');
  };
  const cerrar = (): void => {
    edicion.value.abierta = false;
  };
  return { edicion, disponible, abrir, cerrar, terceros };
}

/** Liquidar un retiro: lo que devuelve el custodio, el depósito y, si falta dinero, su motivo y su destino. */
export function usarLiquidacion(datos: Datos, alTerminar: (liquidado: Retiro) => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const { edicion, disponible, abrir, cerrar, terceros } = usarEdicionDeLiquidacion(datos, () => (errores.value = {}));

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

  return { edicion, enviando, errores, abrir, cerrar, guardar, terceros };
}
