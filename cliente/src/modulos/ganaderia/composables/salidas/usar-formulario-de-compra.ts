import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { sinAviso, usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCompras, type DatosDeCompra } from '../../servicios/compras.api';
import { crearClaveDeCaptura } from '../cabezas/clave-de-captura';
import { usarLotesPorCabezas } from '../cabezas/usar-lotes-por-cabezas';
import { opcionesDeRazas } from '../animales/opciones-de-animal';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarPotreroObligatorio } from '../potreros/usar-potrero-obligatorio';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { conRasgo, seLlamaPorNombre, type Especie } from '../especies';
import type { ClaseDeAnimal } from './clase-de-animal';
import {
  compraNueva,
  conFilasAgregadas,
  datosDeCompra,
  erroresDeCompra,
  sinClases,
  type EdicionDeCompra,
} from './edicion-de-compra';
import { sinErroresDeFilas } from './errores-de-las-filas';
import { conFilasPedidas } from './filas-pedidas';
import { resumenDeCompra, type NombresDeLaCompra } from './resumen-de-compra';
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
  clave: ReturnType<typeof crearClaveDeCaptura>;
  errores: Ref<Record<string, string>>;
  enviar: (accion: () => Promise<void>) => Promise<boolean>;
}

/** Cómo queda lo comprado y qué pasa si se anula, para la confirmación. */
function queQueda(edicion: EdicionDeCompra): string {
  if (edicion.porCabezas) return 'Si anula la compra, salen de sus lotes.';
  const conQue = seLlamaPorNombre(edicion.especie) ? 'arete o su nombre' : 'arete';
  return `Cada animal queda en el hato con su ${conQue}; si anula la compra, se eliminan.`;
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
    mensaje: `${resumenDeCompra(c.edicion.value, c.nombres())} ${queQueda(c.edicion.value)}`,
    textoConfirmar: 'Registrar la compra',
  });
  if (!confirmado) return null;
  return mandarCompra(c, datos);
}

async function mandarCompra(c: ContextoDeCompra, datos: DatosDeCompra): Promise<ResultadoDeRegistro | null> {
  let resultado: ResultadoDeRegistro | null = null;
  const bien = await c.enviar(async () => {
    const conClave = datos.lineasDeLote ? { ...datos, claveDeCaptura: c.clave.para(datos) } : datos;
    const respuesta = await apiCompras.registrar(conClave);
    resultado = { id: respuesta.compra.id, avisos: respuesta.avisos };
  });
  if (bien) {
    c.clave.usada();
    usarAvisos().exito('Compra registrada.');
  }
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

/** Empieza con una especie que se lleva por animal; si la empresa no tiene ninguna, con cabezas de lotes. */
function compraParaLaEmpresa(habilitadas: readonly Especie[]): EdicionDeCompra {
  const [primera] = conRasgo(habilitadas, 'porAnimal');
  return { ...compraNueva(primera ?? 'bovino'), porCabezas: primera === undefined };
}

/** Registrar una compra de ganado: lo escrito, las listas para elegir y el guardado con su confirmación. */
export function usarFormularioDeCompra() {
  const { enviando, errores, enviar } = usarFormulario();
  const unidad = usarUnidadDePeso();
  const habilitadas = usarEspeciesHabilitadas();
  const edicion = ref<EdicionDeCompra>(compraParaLaEmpresa(habilitadas.value));
  const { catalogos, nombres } = usarNombresElegidos(edicion);
  const razas = computed(() => opcionesDeRazas(catalogos.razas.value, edicion.value.especie));
  const potreroObligatorio = usarPotreroObligatorio();
  const clave = crearClaveDeCaptura();
  const guardar = () =>
    registrarCompra({ edicion, enKilos: unidad.enKilos, nombres, potreroObligatorio, clave, errores, enviar });

  return {
    edicion,
    errores,
    enviando,
    catalogos,
    razas,
    unidad: unidad.unidad,
    guardar,
    habilitadas,
    lotes: usarLotesPorCabezas(),
    ...usarFilasDeCompra(edicion, errores),
  };
}
