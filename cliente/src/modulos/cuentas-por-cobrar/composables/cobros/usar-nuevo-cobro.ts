import { computed, reactive, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  aplicarAlMasViejo,
  edicionInicialDeCobro,
  pideClaseDelAnticipo,
  resumenDelCobro,
  retencionNuevaVacia,
  type EdicionDeCobro,
} from './edicion-de-cobro';
import { formaInicial, formasDisponibles, mediosDeLaForma } from './formas-del-cobro';
import {
  usarClaseSugerida,
  usarClientesDelCobro,
  usarCuentaDelCliente,
  usarCuentasParaDepositar,
} from './usar-datos-del-cobro';
import { usarRegistroDeCobro } from './usar-registro-de-cobro';

/** Lo que cambia solo al cambiar de cliente o de forma: lo de un cliente no sirve para otro, y cada forma tiene sus medios. */
function usarReinicios(edicion: EdicionDeCobro): void {
  watch(
    () => edicion.clienteId,
    () => Object.assign(edicion, { aplicado: {}, retencionesElegidas: [], retencionesNuevas: [] }),
  );
  watch(
    () => edicion.forma,
    (forma) => {
      if (!mediosDeLaForma(forma).some(({ valor }) => valor === edicion.medio)) edicion.medio = null;
    },
  );
}

/** Lo escrito y todo lo que se lee para elegir: clientes, cuentas, lo que debe el cliente y el resumen de lo que se cobra. */
function usarEdicionDelCobro(clienteInicial: string | null) {
  const sesion = usarSesion();
  const clientes = usarClientesDelCobro();
  const cuentas = usarCuentasParaDepositar();
  const entorno = computed(() => ({
    bancosActivo: cuentas.bancosActivo.value,
    puedeCobrarDirecto: sesion.puede('cuentas-por-cobrar.cobros.directo'),
  }));
  const edicion = reactive<EdicionDeCobro>({
    ...edicionInicialDeCobro(clienteInicial),
    forma: formaInicial(entorno.value),
  });
  const cuenta = usarCuentaDelCliente(computed(() => edicion.clienteId));
  const resumen = computed(() => resumenDelCobro(edicion, cuenta.retenciones.value));
  usarReinicios(edicion);
  return { edicion, entorno, clientes, cuentas, cuenta, resumen };
}

type DatosDelCobro = ReturnType<typeof usarEdicionDelCobro>;

/** Repartir lo recibido desde la factura más vieja y dejar la pantalla lista para otro cobro. */
function usarAccionesDelCobro(datos: DatosDelCobro, registro: ReturnType<typeof usarRegistroDeCobro>) {
  const avisos = usarAvisos();
  const { edicion, entorno, cuenta, resumen } = datos;
  const repartir = (): void => {
    if (resumen.value.recibidoCentavos <= 0)
      return avisos.error('Escriba primero el monto recibido y después reparta.');
    edicion.aplicado = aplicarAlMasViejo(cuenta.cargos.value, resumen.value.recibidoCentavos);
  };
  const cobrarOtro = (): void => {
    registro.resultado.value = null;
    Object.assign(edicion, edicionInicialDeCobro(null), { forma: formaInicial(entorno.value) });
    registro.errores.value = {};
  };
  return { repartir, cobrarOtro };
}

/** La pantalla «Cobrar»: lo escrito, lo que se puede elegir y el envío con su resumen de confirmación. */
export function usarNuevoCobro(clienteInicial: string | null) {
  const datos = usarEdicionDelCobro(clienteInicial);
  const { edicion, entorno, cuenta, resumen } = datos;
  const cargos = cuenta.cargos;
  const registro = usarRegistroDeCobro(edicion, {
    clientes: datos.clientes.clientes,
    cuentas: datos.cuentas.cuentas,
    cargos,
    fallo: cuenta.fallo,
    resumen,
  });
  return {
    claseSugerida: usarClaseSugerida(),
    pideClase: computed(() => pideClaseDelAnticipo(edicion, resumen.value)),
    ...registro,
    ...datos,
    ...usarAccionesDelCobro(datos, registro),
    formas: computed(() => formasDisponibles(entorno.value)),
    medios: computed(() => mediosDeLaForma(edicion.forma)),
    agregarRetencion: (cargoId: string | null = null) => edicion.retencionesNuevas.push(retencionNuevaVacia(cargoId)),
    quitarRetencion: (indice: number) => edicion.retencionesNuevas.splice(indice, 1),
  };
}
