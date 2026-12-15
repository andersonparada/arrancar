import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { Sexo } from '../../servicios/animales.api';
import { apiCompras } from '../../servicios/compras.api';
import { opcionesDeRazas } from '../animales/opciones-de-animal';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import {
  compraNueva,
  conFilasAgregadas,
  datosDeCompra,
  erroresDeCompra,
  resumenDeCompra,
  type EdicionDeCompra,
} from './edicion-de-compra';
import type { ResultadoDeRegistro } from './usar-resultado-de-registro';

/** Los nombres de la finca y del vendedor elegidos, para que el resumen los diga con palabras. */
function usarNombresElegidos(edicion: Ref<EdicionDeCompra>) {
  const catalogos = usarCatalogos(['ganaderia.compras.crear']);
  const nombre = (opciones: { valor: string | null; texto: string }[], id: string | null) =>
    opciones.find((opcion) => opcion.valor === id && id !== null)?.texto ?? null;
  const nombres = () => ({
    finca: nombre(catalogos.fincas.value, edicion.value.localidadId),
    vendedor: nombre(catalogos.terceros.value, edicion.value.proveedorId),
  });
  return { catalogos, nombres };
}

interface ContextoDeCompra {
  edicion: Ref<EdicionDeCompra>;
  enKilos: (texto: string) => number | null;
  nombres: () => { finca: string | null; vendedor: string | null };
  errores: Ref<Record<string, string>>;
  enviar: (accion: () => Promise<void>) => Promise<boolean>;
}

/** Registra la compra, después de mostrar el resumen; devuelve su id y los avisos, o `null` si no se registró. */
async function registrarCompra(c: ContextoDeCompra): Promise<ResultadoDeRegistro | null> {
  const avisos = usarAvisos();
  const datos = datosDeCompra(c.edicion.value, c.enKilos);
  if (!datos) {
    c.errores.value = erroresDeCompra(c.edicion.value, c.enKilos);
    return null;
  }
  const confirmado = await avisos.confirmar({
    titulo: 'Registrar la compra',
    mensaje: `${resumenDeCompra(c.edicion.value, c.nombres())} Cada animal queda en el hato con su arete; si anula la compra, se eliminan.`,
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
function usarFilasDeCompra(edicion: Ref<EdicionDeCompra>) {
  const avisos = usarAvisos();

  function agregarAnimales(cantidad: number, sexo: Sexo): void {
    const { edicion: nueva, sobran } = conFilasAgregadas(edicion.value, cantidad, sexo);
    edicion.value = nueva;
    if (sobran) avisos.info(`Una compra admite hasta 1,000 animales: ${sobran} no se agregaron.`);
  }

  const quitarAnimal = (clave: number): void => {
    edicion.value.animales = edicion.value.animales.filter((fila) => fila.clave !== clave);
  };
  return { agregarAnimales, quitarAnimal };
}

/** Registrar una compra de ganado: lo escrito, las listas para elegir y el guardado con su confirmación. */
export function usarFormularioDeCompra() {
  const { enviando, errores, enviar } = usarFormulario();
  const unidad = usarUnidadDePeso();
  const habilitadas = usarEspeciesHabilitadas();
  const edicion = ref<EdicionDeCompra>(compraNueva(habilitadas.value[0] ?? 'bovino'));
  const { catalogos, nombres } = usarNombresElegidos(edicion);
  const razas = computed(() => opcionesDeRazas(catalogos.razas.value, edicion.value.especie));
  const guardar = () => registrarCompra({ edicion, enKilos: unidad.enKilos, nombres, errores, enviar });

  return {
    edicion,
    errores,
    enviando,
    catalogos,
    razas,
    unidad: unidad.unidad,
    guardar,
    habilitadas,
    ...usarFilasDeCompra(edicion),
  };
}
