import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { sinAviso, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCompras } from '../../servicios/compras.api';
import { opcionesDeRazas } from '../animales/opciones-de-animal';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarPotreroObligatorio } from '../potreros/usar-potrero-obligatorio';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { seLlamaPorNombre } from '../especies';
import type { ClaseDeAnimal } from './clase-de-animal';
import {
  compraNueva,
  conFilasAgregadas,
  datosDeCompra,
  erroresDeCompra,
  resumenDeCompra,
  sinClases,
  type EdicionDeCompra,
  type NombresDeLaCompra,
} from './edicion-de-compra';
import { sinErroresDeFilas } from './errores-de-las-filas';
import { conFilasPedidas } from './filas-pedidas';
import type { ResultadoDeRegistro } from './usar-resultado-de-registro';

/** Los nombres de la finca y del vendedor elegidos, para que el resumen los diga con palabras. */
function usarNombresElegidos(edicion: Ref<EdicionDeCompra>) {
  const catalogos = usarCatalogos(['ganaderia.compras.crear']);
  const nombre = (opciones: { valor: string | null; texto: string }[], id: string | null) =>
    opciones.find((opcion) => opcion.valor === id && id !== null)?.texto ?? null;
  const nombres = () => ({
    finca: nombre(catalogos.fincas.value, edicion.value.localidadId),
    vendedor: nombre(catalogos.terceros.value, edicion.value.proveedorId),
    potrero: catalogos.potreros.value.find((potrero) => potrero.id === edicion.value.parcelaId)?.nombre ?? null,
  });
  return { catalogos, nombres };
}

interface ContextoDeCompra {
  edicion: Ref<EdicionDeCompra>;
  enKilos: (texto: string) => number | null;
  nombres: () => NombresDeLaCompra;
  potreroObligatorio: Ref<boolean>;
  errores: Ref<Record<string, string>>;
  enviar: (accion: () => Promise<void>) => Promise<boolean>;
}

/** Registra la compra, después de mostrar el resumen; devuelve su id y los avisos, o `null` si no se registró. */
async function registrarCompra(c: ContextoDeCompra): Promise<ResultadoDeRegistro | null> {
  const avisos = usarAvisos();
  const datos = datosDeCompra(c.edicion.value, c.enKilos, c.potreroObligatorio.value);
  if (!datos) {
    c.errores.value = erroresDeCompra(c.edicion.value, c.enKilos, c.potreroObligatorio.value);
    avisos.error('Revise los campos marcados antes de registrar la compra.');
    return null;
  }
  const confirmado = await avisos.confirmar({
    titulo: 'Registrar la compra',
    mensaje: `${resumenDeCompra(c.edicion.value, c.nombres())} Cada animal queda en el hato con su ${seLlamaPorNombre(c.edicion.value.especie) ? 'arete o su nombre' : 'arete'}; si anula la compra, se eliminan.`,
    textoConfirmar: 'Registrar la compra',
  });
  if (!confirmado) return null;
  let resultado: ResultadoDeRegistro | null = null;
  const bien = await c.enviar(async () => {
    const respuesta = await apiCompras.registrar(datos);
    resultado = { id: respuesta.compra.id, avisos: respuesta.avisos };
  });
  if (bien) avisos.exito('Compra registrada.');
  return bien ? resultado : null;
}

/** Agregar filas de animales (con tope) y quitarlas. */
function usarFilasDeCompra(edicion: Ref<EdicionDeCompra>, errores: Ref<Record<string, string>>) {
  const avisos = usarAvisos();

  function poner({ edicion: nueva, sobran }: ReturnType<typeof conFilasAgregadas>): void {
    edicion.value = nueva;
    if (sobran) avisos.info(`Una compra admite hasta 1,000 animales: ${sobran} no se agregaron.`);
  }

  const agregarAnimales = (cantidad: number, clase: ClaseDeAnimal | null): void =>
    poner(conFilasAgregadas(edicion.value, cantidad, clase));
  const agregarVarios = (cantidad: number, clase: ClaseDeAnimal | null): void =>
    poner(conFilasPedidas(edicion.value, cantidad, clase));

  const quitarAnimal = (clave: number): void => {
    errores.value = sinAviso(sinErroresDeFilas(errores.value));
    edicion.value.animales = edicion.value.animales.filter((fila) => fila.clave !== clave);
  };
  watch(
    () => edicion.value.especie,
    () => (edicion.value.animales = sinClases(edicion.value.animales)),
  );
  return { agregarAnimales, agregarVarios, quitarAnimal };
}

/** Registrar una compra de ganado: lo escrito, las listas para elegir y el guardado con su confirmación. */
export function usarFormularioDeCompra() {
  const { enviando, errores, enviar } = usarFormulario();
  const unidad = usarUnidadDePeso();
  const habilitadas = usarEspeciesHabilitadas();
  const edicion = ref<EdicionDeCompra>(compraNueva(habilitadas.value[0] ?? 'bovino'));
  const { catalogos, nombres } = usarNombresElegidos(edicion);
  const razas = computed(() => opcionesDeRazas(catalogos.razas.value, edicion.value.especie));
  const potreroObligatorio = usarPotreroObligatorio();
  const guardar = () =>
    registrarCompra({ edicion, enKilos: unidad.enKilos, nombres, potreroObligatorio, errores, enviar });

  return {
    edicion,
    errores,
    enviando,
    catalogos,
    razas,
    unidad: unidad.unidad,
    guardar,
    habilitadas,
    ...usarFilasDeCompra(edicion, errores),
  };
}
