import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  apiAsignaciones,
  type Asignacion,
  type AvisoDeAsignacion,
  type DatosDeRentaEnEspecie,
} from '../../servicios/asignaciones.api';
import type { ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import type { ContratoParaRenta } from '../../servicios/contratos-en-especie.api';
import { opcionesDeRubros, textoDeOpcion } from '../asignaciones/opciones-de-asignacion';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { separarAvisosDeRenta } from './avisos-de-la-renta';
import {
  RENTA_CERRADA,
  conArticuloPorConfirmar,
  datosDeRenta,
  faltaParaDevengar,
  previoDeRenta,
  rentaNueva,
  resumenAntesDeDevengar,
  sinElArticuloDelContrato,
  unidadDeLaRenta,
  type EdicionDeRenta,
} from './edicion-de-renta';
import { nombreDelMes, primerDiaDelMes } from './meses-de-renta';
import {
  avisoDeLotesDeOtroContrato,
  cicloOfrecido,
  hoyLocal,
  opcionesDeArticulos,
  opcionesDeCiclosDelContrato,
  opcionesDeMeses,
} from './opciones-de-renta';
import { usarLotesDelContrato } from './usar-lotes-del-contrato';

/** Lo que falta para devengar y, si ya no falta nada, lo que va a pasar. */
function usarResumenDeRenta(
  edicion: Ref<EdicionDeRenta>,
  listas: Record<'opcionesDeCiclo' | 'opcionesDeRubro' | 'opcionesDeArticulo', Readonly<Ref<OpcionDeRegistro[]>>>,
  unidad: Readonly<Ref<string>>,
) {
  const falta = computed(() => {
    const cicloId = cicloOfrecido(edicion.value.cicloId, listas.opcionesDeCiclo.value);
    return faltaParaDevengar({ ...edicion.value, cicloId });
  });
  const resumen = computed(() =>
    falta.value
      ? ''
      : resumenAntesDeDevengar(edicion.value, {
          ciclo: textoDeOpcion(listas.opcionesDeCiclo.value, edicion.value.cicloId),
          rubro: textoDeOpcion(listas.opcionesDeRubro.value, edicion.value.rubroId),
          articulo: textoDeOpcion(listas.opcionesDeArticulo.value, edicion.value.articuloId),
          unidad: unidad.value,
        }),
  );
  return { falta, resumen };
}

/** Lo que se puede elegir en la ventana y el resumen de lo elegido. */
function usarOpcionesDeRenta(edicion: Ref<EdicionDeRenta>, articulos: Ref<ArticuloParaProducto[]>) {
  const catalogos = usarCatalogosDeCultivos();
  const { lotes, estado: estadoDeLotes, cargar: cargarLotes } = usarLotesDelContrato();
  const opcionesDeCiclo = computed(() =>
    opcionesDeCiclosDelContrato(catalogos.value.ciclosParaLabor, edicion.value.contrato, lotes.value),
  );
  const avisoDeLotes = computed(() => {
    const elegido = catalogos.value.ciclosParaLabor.find(({ id }) => id === edicion.value.cicloId);
    return edicion.value.destino === 'ciclo' ? avisoDeLotesDeOtroContrato(elegido, lotes.value) : null;
  });
  const opcionesDeRubro = computed(() => opcionesDeRubros(catalogos.value.rubros));
  const opcionesDeArticulo = computed(() => opcionesDeArticulos(articulos.value));
  const opcionesDeMes = computed(() => opcionesDeMeses(edicion.value.contrato, hoyLocal()));
  const listas = { opcionesDeCiclo, opcionesDeRubro, opcionesDeArticulo, opcionesDeMes };
  const unidad = computed(() => {
    const elegido = articulos.value.find(({ id }) => id === edicion.value.articuloId);
    return unidadDeLaRenta(edicion.value, elegido?.unidadBaseNombre ?? null);
  });
  const resumen = usarResumenDeRenta(edicion, listas, unidad);
  return { ...listas, unidad, estadoDeLotes, cargarLotes, avisoDeLotes, ...resumen };
}

/** Dice que se devengó y repite los avisos del servidor (p. ej. la fecha que pasó a un período abierto). */
function avisarDevengo(avisos: ReturnType<typeof usarAvisos>, asignacion: Asignacion): void {
  const mes = asignacion.mes ? nombreDelMes(asignacion.mes) : 'el mes';
  avisos.exito(`Renta de ${mes} anotada: ${formatearMonto(asignacion.monto)} al costo.`);
  for (const aviso of separarAvisosDeRenta(asignacion.avisos).pasajeros) avisos.info(aviso.mensaje);
}

/** Envía el devengo: al salir bien cierra la ventana, avisa y recarga la lista. */
function usarEnvioDeRenta(edicion: Ref<EdicionDeRenta>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const cuenta = ref<AvisoDeAsignacion[]>([]);

  const anotar = (datos: DatosDeRentaEnEspecie) =>
    apiAsignaciones.devengarRenta(datos).catch((error: unknown) => {
      edicion.value = conArticuloPorConfirmar(edicion.value, error);
      throw error;
    });

  async function devengar(): Promise<void> {
    const datos = datosDeRenta(edicion.value);
    const respuesta: { asignacion: Asignacion | null } = { asignacion: null };
    if (!(await enviar(async () => (respuesta.asignacion = await anotar(datos))))) return;
    edicion.value = { ...RENTA_CERRADA };
    if (respuesta.asignacion) {
      avisarDevengo(avisos, respuesta.asignacion);
      cuenta.value = separarAvisosDeRenta(respuesta.asignacion.avisos).cuenta;
    }
    await recargar();
  }

  return { enviando, errores, devengar, cuenta };
}

/**
 * La ventana de devengar la renta en especie de un mes. Trae de entrada el destino, rubro, artículo y valor de la
 * última renta del contrato, y la cantidad pactada, para que un mes normal sea revisar y guardar.
 */
export function usarDevengoDeRenta(entrada: {
  rentas: Ref<Asignacion[]>;
  articulos: Ref<ArticuloParaProducto[]>;
  recargar: () => Promise<void>;
}) {
  const edicion = ref<EdicionDeRenta>({ ...RENTA_CERRADA });
  const opciones = usarOpcionesDeRenta(edicion, entrada.articulos);
  const { enviando, errores, devengar, cuenta } = usarEnvioDeRenta(edicion, entrada.recargar);

  const abrir = (contrato: ContratoParaRenta, mes: string | null): void => {
    errores.value = {};
    const previo = previoDeRenta(contrato.id, entrada.rentas.value);
    const nueva = rentaNueva(contrato, mes ?? primerDiaDelMes(hoyLocal()), previo);
    const activo = entrada.articulos.value.some(({ id, activo }) => activo && id === contrato.articuloId);
    edicion.value = contrato.articuloId && !activo ? sinElArticuloDelContrato(nueva, previo) : nueva;
    void opciones.cargarLotes(contrato.id);
  };

  const guardar = (): Promise<void> => (opciones.falta.value ? Promise.resolve() : devengar());
  const cerrar = () => (edicion.value.abierta = false);
  const reintentarLotes = () => void opciones.cargarLotes(edicion.value.contrato?.id ?? '');
  const cerrarCuenta = () => (cuenta.value = []);
  return { edicion, enviando, errores, ...opciones, abrir, guardar, cerrar, reintentarLotes, cuenta, cerrarCuenta };
}
