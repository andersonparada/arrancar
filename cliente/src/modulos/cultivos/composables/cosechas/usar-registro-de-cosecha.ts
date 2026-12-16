import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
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
import { vistaDeMedicion } from './medicion-de-cosecha';
import { bodegaPropuesta, mermaPropuesta, principalUnico } from './opciones-de-cosecha';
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

/** Manda la cosecha; si falla porque el ciclo cerró y es un subproducto, lo anota para ofrecer el camino por Inventarios. */
async function mandar(edicion: EdicionDeCosecha, alCerrado: (cerrado: boolean) => void): Promise<Cosecha> {
  try {
    return await apiCosechas.registrar(datosDeCosecha(edicion));
  } catch (error) {
    alCerrado(esSubproductoDeCicloCerrado(error));
    throw error;
  }
}

/** Guardar la cosecha: revisa lo que falta, la manda y deja a la vista la registrada; «otra igual» vuelve a empezar. */
function usarGuardado(edicion: Ref<EdicionDeCosecha>) {
  const { enviando, errores, enviar } = usarFormulario();
  const registrada = ref<Cosecha | null>(null);
  const subproductoConCicloCerrado = ref(false);

  async function guardar(): Promise<void> {
    subproductoConCicloCerrado.value = false;
    const falta = faltaParaGuardar(edicion.value);
    if (falta) return void (errores.value = { general: falta });
    await enviar(async () => {
      registrada.value = await mandar(edicion.value, (cerrado) => (subproductoConCicloCerrado.value = cerrado));
    });
  }

  const otraIgualQueLaAnterior = () => {
    edicion.value = otraIgual(edicion.value);
    registrada.value = null;
  };
  return { registrada, enviando, errores, guardar, subproductoConCicloCerrado, otraIgual: otraIgualQueLaAnterior };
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
    () => edicion.value.renglones.forEach((renglon) => Object.assign(renglon, { articuloId: null })),
  );
  watch(referencias.productos, (productos) => {
    const [primero] = edicion.value.renglones;
    const principal = principalUnico(productos);
    if (primero && !primero.articuloId && principal) primero.articuloId = principal.articuloId;
  });
  watch(
    () => edicion.value.renglones.map(({ articuloId }) => articuloId),
    (_nuevos, anteriores) =>
      edicion.value.renglones.forEach((renglon, indice) => {
        if (renglon.articuloId !== anteriores[indice])
          renglon.mermaNormalPct = mermaPropuesta(referencias.productos.value, renglon.articuloId);
      }),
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
  return {
    ...referencias,
    ...usarRenglones(edicion),
    ...usarGuardado(edicion),
    vistas: usarVistasDeMedicion(edicion),
    edicion,
  };
}
