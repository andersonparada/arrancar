import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiAsignaciones, type Asignacion } from '../../servicios/asignaciones.api';
import type { ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import type { ContratoParaRenta } from '../../servicios/contratos-en-especie.api';
import { opcionesDeRubros, textoDeOpcion } from '../asignaciones/opciones-de-asignacion';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import {
  RENTA_CERRADA,
  datosDeRenta,
  faltaParaDevengar,
  previoDeRenta,
  rentaNueva,
  resumenAntesDeDevengar,
  type EdicionDeRenta,
} from './edicion-de-renta';
import { nombreDelMes, primerDiaDelMes } from './meses-de-renta';
import {
  avisoDeLotesDeOtroContrato,
  hoyLocal,
  opcionesDeArticulos,
  opcionesDeCiclosDelContrato,
  opcionesDeMeses,
} from './opciones-de-renta';
import { usarLotesDelContrato } from './usar-lotes-del-contrato';

/** Lo que se puede elegir en la ventana y el resumen de lo elegido. */
function usarOpcionesDeRenta(edicion: Ref<EdicionDeRenta>, articulos: Ref<ArticuloParaProducto[]>) {
  const catalogos = usarCatalogosDeCultivos();
  const lotes = usarLotesDelContrato(() => edicion.value.contrato?.id ?? null);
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
  const falta = computed(() => faltaParaDevengar(edicion.value));
  const resumen = computed(() =>
    falta.value
      ? ''
      : resumenAntesDeDevengar(edicion.value, {
          ciclo: textoDeOpcion(opcionesDeCiclo.value, edicion.value.cicloId),
          rubro: textoDeOpcion(opcionesDeRubro.value, edicion.value.rubroId),
          articulo: textoDeOpcion(opcionesDeArticulo.value, edicion.value.articuloId),
        }),
  );
  return { opcionesDeCiclo, opcionesDeRubro, opcionesDeArticulo, opcionesDeMes, avisoDeLotes, falta, resumen };
}

/** Dice que se devengó y repite los avisos del servidor (p. ej. la fecha que pasó a un período abierto). */
function avisarDevengo(avisos: ReturnType<typeof usarAvisos>, asignacion: Asignacion): void {
  const mes = asignacion.mes ? nombreDelMes(asignacion.mes) : 'el mes';
  avisos.exito(`Renta de ${mes} devengada: ${formatearMonto(asignacion.monto)} al costo.`);
  for (const aviso of asignacion.avisos) avisos.info(aviso.mensaje);
}

/** Envía el devengo: al salir bien cierra la ventana, avisa y recarga la lista. */
function usarEnvioDeRenta(edicion: Ref<EdicionDeRenta>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function devengar(): Promise<void> {
    const datos = datosDeRenta(edicion.value);
    const respuesta: { asignacion: Asignacion | null } = { asignacion: null };
    if (!(await enviar(async () => (respuesta.asignacion = await apiAsignaciones.devengarRenta(datos))))) return;
    edicion.value = { ...RENTA_CERRADA };
    if (respuesta.asignacion) avisarDevengo(avisos, respuesta.asignacion);
    await recargar();
  }

  return { enviando, errores, devengar };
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
  const { enviando, errores, devengar } = usarEnvioDeRenta(edicion, entrada.recargar);

  const abrir = (contrato: ContratoParaRenta, mes: string | null): void => {
    errores.value = {};
    const previo = previoDeRenta(contrato.id, entrada.rentas.value);
    edicion.value = rentaNueva(contrato, mes ?? primerDiaDelMes(hoyLocal()), previo);
  };

  const guardar = (): Promise<void> => (opciones.falta.value ? Promise.resolve() : devengar());
  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, ...opciones, abrir, guardar, cerrar };
}
