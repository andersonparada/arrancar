import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarFaltaQueSeCorrige } from '@/modulos/core/composables/usar-revision-que-se-corrige';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiCosechas, type Cosecha } from '../../servicios/cosechas.api';
import { hoyEnIso } from '../siembra/fechas';
import {
  cosechaNueva,
  datosDeCosecha,
  faltaParaGuardar,
  otraCalidad,
  otraIgual,
  renglonNuevo,
  type EdicionDeCosecha,
} from './edicion-de-cosecha';
import { mensajeDeSubproductoTrasCierre } from './errores-de-subproducto';
import { vistaDeMedicion } from './medicion-de-cosecha';
import { bodegaPropuesta, proponerMermas, proponerPrincipal } from './opciones-de-cosecha';
import { usarParcelaDeCosecha } from './usar-parcela-de-cosecha';
import { usarReferenciasDeCosecha } from './usar-referencias-de-cosecha';

/** El ciclo con que se abre la pantalla: el de la dirección (`?cicloId=`), por ejemplo desde la ficha del ciclo. */
function cicloDeLaDireccion(): string | null {
  const { cicloId } = useRoute().query;
  return typeof cicloId === 'string' ? cicloId : null;
}

/** Agregar un producto, agregar otra calidad del mismo producto y quitar un renglón. */
function usarRenglones(edicion: Ref<EdicionDeCosecha>) {
  let siguiente = 2;
  return {
    agregarProducto: () => edicion.value.renglones.push(renglonNuevo(siguiente++)),
    agregarCalidad: (clave: number) => {
      const lista = edicion.value.renglones;
      const origen = lista.findIndex((renglon) => renglon.clave === clave);
      if (origen >= 0) lista.splice(origen + 1, 0, otraCalidad(lista[origen]!, siguiente++));
    },
    quitarRenglon: (clave: number) => {
      const quedan = edicion.value.renglones.filter((renglon) => renglon.clave !== clave);
      edicion.value.renglones = quedan.length ? quedan : [renglonNuevo(siguiente++)];
    },
  };
}

/** Lo que se ve en vivo de cada producto: lo medido y lo que entra a la bodega. */
function usarVistasDeMedicion(edicion: Ref<EdicionDeCosecha>) {
  return computed(() => new Map(edicion.value.renglones.map((renglon) => [renglon.clave, vistaDeMedicion(renglon)])));
}

/** Es el error de un subproducto que no entra porque el ciclo ya cerró. */
const esSubproductoDeCicloCerrado = (error: unknown): boolean =>
  error instanceof ErrorApi && error.codigo === 'subproducto_de_ciclo_cerrado';

/** Lo que el guardado anota si falla: si el ciclo cerrado no recibe el subproducto y el texto del servidor que lo explica. */
interface FalloDeSubproducto {
  cerrado: (cerrado: boolean) => void;
  mensaje: (mensaje: string | null) => void;
}

/**
 * Manda la cosecha; si falla porque el ciclo cerró y es un subproducto, lo anota para ofrecer el camino por Ventas, y
 * guarda el texto del servidor (fecha límite, umbral, cuenta) para dejarlo a la vista en la pantalla.
 */
async function mandar(edicion: EdicionDeCosecha, fallo: FalloDeSubproducto): Promise<Cosecha> {
  try {
    return await apiCosechas.registrar(datosDeCosecha(edicion));
  } catch (error) {
    fallo.cerrado(esSubproductoDeCicloCerrado(error));
    fallo.mensaje(mensajeDeSubproductoTrasCierre(error));
    throw error;
  }
}

/** «Otra igual»: deja de mostrar la registrada y vuelve a empezar con el mismo ciclo, fecha y bodega. */
function empezarOtraIgual(edicion: Ref<EdicionDeCosecha>, registrada: Ref<Cosecha | null>): void {
  edicion.value = otraIgual(edicion.value);
  registrada.value = null;
}

/** Guardar la cosecha: revisa lo que falta, la manda y deja a la vista la registrada; «otra igual» vuelve a empezar. */
function usarGuardado(edicion: Ref<EdicionDeCosecha>, parcela: ReturnType<typeof usarParcelaDeCosecha>) {
  const { enviando, errores, enviar } = usarFormulario();
  const registrada = ref<Cosecha | null>(null);
  const subproductoConCicloCerrado = ref(false);

  const revisar = usarFaltaQueSeCorrige(errores, () => parcela.faltaLaParcela() ?? faltaParaGuardar(edicion.value));

  async function guardar(): Promise<void> {
    subproductoConCicloCerrado.value = false;
    let rechazo: string | null = null;
    if (!revisar()) return;
    const fallo = {
      cerrado: (cerrado: boolean) => (subproductoConCicloCerrado.value = cerrado),
      mensaje: (mensaje: string | null) => (rechazo = mensaje),
    };
    const enviada = parcela.conParcela();
    const guardada = await enviar(async () => {
      registrada.value = await mandar(enviada, fallo);
      parcela.recordar(enviada);
    });
    // El texto del servidor queda en la pantalla (el aviso emergente desaparece solo).
    if (!guardada && rechazo) errores.value = { general: rechazo };
  }

  return {
    ...{ registrada, enviando, errores, guardar, subproductoConCicloCerrado },
    otraIgual: () => empezarOtraIgual(edicion, registrada),
  };
}

/** Propone la bodega mientras no haya una elegida: la única que ve o la de su última cosecha de ese ciclo y producto. */
function usarBodegaPropuesta(edicion: Ref<EdicionDeCosecha>, referencias: ReturnType<typeof usarReferenciasDeCosecha>) {
  watch(
    () => [referencias.bodegas.value, edicion.value.cicloId, edicion.value.renglones[0]?.articuloId] as const,
    ([bodegas, cicloId, articuloId]) => {
      if (!edicion.value.bodegaId)
        edicion.value.bodegaId = bodegaPropuesta(bodegas, referencias.ultimasBodegas.value, {
          cicloId,
          articuloId: articuloId ?? null,
        });
    },
  );
}

/** Propone lo que se puede adivinar sin riesgo: la única bodega o la de su última cosecha, el único principal y la merma del producto elegido. */
function usarPropuestas(edicion: Ref<EdicionDeCosecha>, referencias: ReturnType<typeof usarReferenciasDeCosecha>) {
  watch(
    () => edicion.value.cicloId,
    () => {
      edicion.value.parcelaId = null;
      edicion.value.renglones.forEach((renglon) => Object.assign(renglon, { articuloId: null }));
    },
  );
  // También al empezar «Otra igual», que cambia la edición sin cambiar la lista de productos.
  watch([referencias.productos, () => edicion.value], ([productos]) =>
    proponerPrincipal(edicion.value.renglones, productos),
  );
  watch(
    () => new Map(edicion.value.renglones.map(({ clave, articuloId }) => [clave, articuloId] as const)),
    (_nuevos, anteriores) => proponerMermas(edicion.value.renglones, anteriores, referencias.productos.value),
  );
}

/**
 * Registrar una cosecha desde el campo. Abre con el ciclo de la dirección; al elegir el ciclo ofrece los productos de
 * su cultivo y propone el principal; al guardar deja a la vista la cosecha con sus avisos y ofrece «Otra igual».
 */
export function usarRegistroDeCosecha() {
  const edicion = ref<EdicionDeCosecha>(cosechaNueva(hoyEnIso(), { cicloId: cicloDeLaDireccion() }));
  const referencias = usarReferenciasDeCosecha(computed(() => edicion.value.cicloId));
  usarPropuestas(edicion, referencias);
  usarBodegaPropuesta(edicion, referencias);
  const parcela = usarParcelaDeCosecha(edicion, referencias.parcelas, referencias.baseDelCiclo);
  return {
    ...referencias,
    ...usarRenglones(edicion),
    ...usarGuardado(edicion, parcela),
    campoDeParcela: parcela.campoDeParcela,
    vistas: usarVistasDeMedicion(edicion),
    edicion,
  };
}
