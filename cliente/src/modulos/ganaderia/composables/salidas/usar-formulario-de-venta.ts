import { computed, onMounted, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAnimales } from '../../servicios/animales.api';
import { apiVentas } from '../../servicios/ventas.api';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import {
  datosDeVenta,
  erroresDeVenta,
  resumenDeVenta,
  ventaDeVariasFincas,
  ventaNueva,
  type EdicionDeVenta,
  type PesoDeLaVenta,
} from './edicion-de-venta';
import { usarForzadoDeRetiroDeCarne } from './usar-forzado-de-retiro-de-carne';
import type { ResultadoDeRegistro } from './usar-resultado-de-registro';

/** Si se llegó desde la ficha de un animal (`?animalId=`), ese animal ya viene marcado. */
async function marcarAnimalDeLaRuta(edicion: EdicionDeVenta, animalId: string | null): Promise<void> {
  if (!animalId) return;
  try {
    const animal = await apiAnimales.obtener(animalId);
    if (animal.estado === 'en_hato') edicion.animales = [animal];
  } catch {
    // Sin el animal la persona lo busca y lo marca a mano.
  }
}

type Forzado = ReturnType<typeof usarForzadoDeRetiroDeCarne>;

interface ContextoDeVenta {
  edicion: Ref<EdicionDeVenta>;
  peso: Ref<PesoDeLaVenta>;
  comprador: () => string | null;
  forzado: Forzado;
  errores: Ref<Record<string, string>>;
  enviar: (accion: () => Promise<void>) => Promise<boolean>;
}

/** El cliente elegido; sin elegir, la lista trae «Sin elegir», que no es el nombre del comprador. */
const nombreDelCliente = (terceros: { valor: string | null; texto: string }[], id: string | null): string | null =>
  id ? (terceros.find((tercero) => tercero.valor === id)?.texto ?? null) : null;

/** Pide confirmar la primera vez; con el forzado ya explicado en pantalla, no repite la pregunta. */
const confirmarVenta = (c: ContextoDeVenta): Promise<boolean> | boolean =>
  c.edicion.value.pideForzar ||
  usarAvisos().confirmar({
    titulo: 'Registrar la venta',
    mensaje: resumenDeVenta(c.edicion.value, c.comprador()),
    textoConfirmar: 'Registrar la venta',
  });

/** Registra la venta; devuelve su id y los avisos, o `null` si no se registró o falta el motivo del forzado. */
async function registrarVenta(c: ContextoDeVenta): Promise<ResultadoDeRegistro | null> {
  const datos = datosDeVenta(c.edicion.value, c.peso.value);
  if (!datos) {
    c.errores.value = erroresDeVenta(c.edicion.value, c.peso.value);
    return null;
  }
  if (!(await confirmarVenta(c))) return null;
  let resultado: ResultadoDeRegistro | null = null;
  const bien = await c.enviar(async () => {
    const respuesta = await c.forzado.intentar(() => apiVentas.registrar(datos));
    if (respuesta) resultado = { id: respuesta.venta.id, avisos: respuesta.avisos };
  });
  if (bien && resultado) usarAvisos().exito('Venta registrada.');
  return bien ? resultado : null;
}

/** Registrar una venta de ganado: lo escrito, los animales marcados, el forzado del retiro y el guardado. */
export function usarFormularioDeVenta(animalId: string | null) {
  const { enviando, errores, enviar } = usarFormulario();
  const unidad = usarUnidadDePeso();
  const catalogos = usarCatalogos(['ganaderia.ventas.crear']);
  const edicion = ref<EdicionDeVenta>(ventaNueva());
  const forzado = usarForzadoDeRetiroDeCarne(edicion, () => [
    edicion.value.animales.map((animal) => animal.id).join(','),
    edicion.value.fecha,
  ]);
  onMounted(() => marcarAnimalDeLaRuta(edicion.value, animalId));

  const comprador = () => nombreDelCliente(catalogos.terceros.value, edicion.value.clienteId);
  const falta = computed(() => Object.values(erroresDeVenta(edicion.value, unidad.deLaEmpresa.value))[0] ?? '');
  const guardar = () => registrarVenta({ edicion, peso: unidad.deLaEmpresa, comprador, forzado, errores, enviar });
  return {
    edicion,
    errores,
    enviando,
    catalogos,
    forzado,
    falta,
    guardar,
    unidad: unidad.unidad,
    variasFincas: computed(() => ventaDeVariasFincas(edicion.value)),
  };
}
