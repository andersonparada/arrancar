import { computed, reactive, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  edicionInicialDeCobro,
  pideClaseDelAnticipo,
  resumenDelCobro,
  retencionNuevaVacia,
  type EdicionDeCobro,
} from './edicion-de-cobro';
import { diferenciasDelCobro, faltantePerdonable } from '../saldos/diferencia-menor';
import { usarPermisosDeSaldos } from '../saldos/usar-permisos-de-saldos';
import {
  avisoDelCobro,
  ayudaDeEfectivo,
  ayudaDeRetenciones,
  formaInicial,
  formasDelCobro,
  formasDisponibles,
  mediosDeLaForma,
  type EntornoDelCobro,
} from './formas-del-cobro';
import { conCargosDeRetencion } from './cargo-de-la-retencion';
import {
  usarClaseSugerida,
  usarClientesDelCobro,
  usarCuentaDelCliente,
  usarCuentasParaDepositar,
} from './usar-datos-del-cobro';
import { usarMontosDelCobro } from './usar-montos-del-cobro';
import { usarInteresesAlCobrar } from '../intereses/usar-resumen-de-intereses';
import { hayInteresPrimero } from '../intereses/edicion-de-intereses';
import { cargosPropuestos } from './retenciones-iniciales';
import { usarRegistroDeCobro } from './usar-registro-de-cobro';
import { aplicadoDelDocumento, type DocumentoPorCobrar } from '../venta-con-factura/cobrar-ahora';

/** Lo que cambia solo al cambiar de cliente o de forma: lo de un cliente no sirve para otro, y cada forma tiene sus medios. */
function usarReinicios(edicion: EdicionDeCobro): void {
  watch(
    () => edicion.clienteId,
    () =>
      Object.assign(edicion, {
        aplicado: {},
        automaticos: [],
        retencionesElegidas: [],
        cargosDeRetencion: {},
        retencionesNuevas: [],
        perdonadas: [],
      }),
  );
  watch(
    () => edicion.forma,
    (forma) => {
      if (!mediosDeLaForma(forma).some(({ valor }) => valor === edicion.medio)) edicion.medio = null;
    },
  );
}

/** La forma marcada al abrir; sin ninguna el formulario no se muestra y el valor no se usa. */
const formaDeApertura = (entorno: EntornoDelCobro) => formaInicial(entorno) ?? 'deposito';

/** Los módulos, la función caja y los permisos de los que depende qué se ofrece. */
function usarEntornoDelCobro(bancosActivo: Ref<boolean>) {
  const sesion = usarSesion();
  return computed<EntornoDelCobro>(() => ({
    bancosActivo: bancosActivo.value,
    libroDeVentasActivo: sesion.moduloActivo('libro-de-ventas'),
    cajaEncendida: sesion.config('cuentas-por-cobrar.funciones.caja', false),
    puedeCobrarDirecto: sesion.puede('cuentas-por-cobrar.cobros.directo'),
  }));
}

/** Lo escrito y todo lo que se lee para elegir: clientes, cuentas, lo que debe el cliente y el resumen de lo que se cobra. */
function usarEdicionDelCobro(clienteInicial: string | null) {
  const clientes = usarClientesDelCobro();
  const cuentas = usarCuentasParaDepositar();
  const entorno = usarEntornoDelCobro(cuentas.bancosActivo);
  const edicion = reactive<EdicionDeCobro>({
    ...edicionInicialDeCobro(clienteInicial),
    forma: formaDeApertura(entorno.value),
  });
  const cuenta = usarCuentaDelCliente(computed(() => edicion.clienteId));
  const resumen = computed(() => resumenDelCobro(edicion, cuenta.retenciones.value));
  usarReinicios(edicion);
  // La retención de un saldo inicial que coincide con un solo documento viene con él ya propuesto.
  watch([cuenta.retenciones, cuenta.cargos], ([retenciones, cargos]) => {
    edicion.cargosDeRetencion = { ...cargosPropuestos(retenciones, cargos), ...edicion.cargosDeRetencion };
  });
  return { edicion, entorno, clientes, cuentas, cuenta, resumen };
}

/** Quien viene de «Cobrar ahora» encuentra marcado su documento, una sola vez, al cargar lo que debe el cliente. */
function conElDocumentoMarcado(datos: DatosDelCobro, documento: DocumentoPorCobrar | null): DatosDelCobro {
  if (!documento) return datos;
  const { edicion, cuenta } = datos;
  const dejar = watch(cuenta.cargos, (cargos) => {
    if (cargos.length === 0) return;
    edicion.aplicado = aplicadoDelDocumento(cargos, documento);
    edicion.automaticos = Object.keys(edicion.aplicado);
    dejar();
  });
  return datos;
}

/** El pequeño faltante que se puede perdonar en cada factura (con permiso de ajustar) y lo que ya se marcó. */
function usarDiferencias({ edicion, cuenta }: DatosDelCobro) {
  const permisos = usarPermisosDeSaldos();
  const tope = computed(() => (permisos.ajustar.value ? permisos.topeCentavos.value : 0));
  const contexto = computed(() => ({
    edicion: conCargosDeRetencion(edicion, cuenta.retenciones.value, cuenta.cargos.value),
    disponibles: cuenta.retenciones.value,
    topeCentavos: tope.value,
  }));
  const faltantes = computed(() =>
    Object.fromEntries(cuenta.cargos.value.map((cargo) => [cargo.id, faltantePerdonable(contexto.value, cargo)])),
  );
  const diferencias = computed(() => diferenciasDelCobro(contexto.value, cuenta.cargos.value));
  return { faltantes, diferencias };
}

type DatosDelCobro = ReturnType<typeof usarEdicionDelCobro>;

/** En qué recibo queda un anticipo que no abona nada: la sugerida y si hay que preguntarla. */
function usarClaseDelAnticipo({ edicion, resumen }: DatosDelCobro) {
  return {
    claseSugerida: usarClaseSugerida(),
    pideClase: computed(() => pideClaseDelAnticipo(edicion, resumen.value)),
  };
}

/** Deja la pantalla lista para otro cobro. */
function usarOtroCobro({ edicion, entorno }: DatosDelCobro, registro: ReturnType<typeof usarRegistroDeCobro>) {
  return (): void => {
    registro.resultado.value = null;
    Object.assign(edicion, edicionInicialDeCobro(null), { forma: formaDeApertura(entorno.value) });
    registro.errores.value = {};
    registro.otroCobro();
  };
}

/** Lo que se ofrece para cobrar y lo que se explica cuando algo no está. */
function usarFormasOfrecidas({ entorno, cuenta }: DatosDelCobro) {
  return {
    formas: computed(() => formasDelCobro(entorno.value)),
    hayFormas: computed(() => formasDisponibles(entorno.value).length > 0),
    aviso: computed(() => avisoDelCobro(entorno.value)),
    ayudaDeRetenciones: computed(() => ayudaDeRetenciones(entorno.value, cuenta.cargos.value)),
  };
}

const usarRetencionesNuevas = (edicion: EdicionDeCobro) => ({
  agregarRetencion: (cargoId: string | null = null) => edicion.retencionesNuevas.push(retencionNuevaVacia(cargoId)),
  quitarRetencion: (indice: number) => edicion.retencionesNuevas.splice(indice, 1),
});

/** Los montos del cobro; con interés por mora encendido, el reparto propone otro orden y se ve lo corrido. */
function usarMontosConInteres(datos: DatosDelCobro) {
  const intereses = usarInteresesAlCobrar(computed(() => datos.edicion.clienteId));
  const interesPrimero = computed(() => hayInteresPrimero(intereses.prioridades.value));
  return { intereses, interesPrimero, ...usarMontosDelCobro({ ...datos, prioridades: intereses.prioridades }) };
}

/** La pantalla «Cobrar»: lo escrito, lo que se puede elegir y el envío con su resumen de confirmación. */
export function usarNuevoCobro(clienteInicial: string | null, documento: DocumentoPorCobrar | null = null) {
  const datos = conElDocumentoMarcado(usarEdicionDelCobro(clienteInicial), documento);
  const { edicion, cuenta, resumen } = datos;
  const { faltantes, diferencias } = usarDiferencias(datos);
  const registro = usarRegistroDeCobro(edicion, {
    clientes: datos.clientes.clientes,
    cuentas: datos.cuentas.cuentas,
    cargos: cuenta.cargos,
    ...{ fallo: cuenta.fallo, retenciones: cuenta.retenciones },
    resumen,
    diferencias,
  });
  return {
    ...usarClaseDelAnticipo(datos),
    faltantes,
    ...registro,
    ...datos,
    ...usarMontosConInteres(datos),
    cobrarOtro: usarOtroCobro(datos, registro),
    ...usarFormasOfrecidas(datos),
    medios: computed(() => mediosDeLaForma(edicion.forma, datos.entorno.value)),
    ayudaDeEfectivo: computed(() => ayudaDeEfectivo(datos.entorno.value, edicion.forma)),
    ...usarRetencionesNuevas(edicion),
  };
}
