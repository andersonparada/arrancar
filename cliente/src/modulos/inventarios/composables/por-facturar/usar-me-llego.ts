import { computed, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { PDF_O_FOTO, problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { apiPorFacturar, type EntradaPorFacturar, type OpcionesParaAnotar } from '../../servicios/por-facturar.api';
import { REVISE_LOS_CAMPOS } from '../compartido/avisos-del-formulario';
import { fechaDeHoy } from '../compartido/fechas';
import { unaSolaVez } from '../compartido/una-sola-vez';
import { usarCatalogoDeRenglones, type CatalogoDeRenglones } from '../documentos/usar-catalogo-de-renglones';
import { usarBodegasDeDocumento } from '../documentos/usar-referencias-de-documento';
import {
  datosDeMeLlego,
  erroresDeMeLlego,
  meLlegoNuevo,
  renglonLlegadoNuevo,
  resumenDeMeLlego,
  type EdicionDeMeLlego,
} from './edicion-de-me-llego';

interface Contexto {
  edicion: Ref<EdicionDeMeLlego>;
  foto: Ref<File | null>;
  catalogo: CatalogoDeRenglones;
  nombres: () => { proveedor: string; bodega: string };
  formulario: ReturnType<typeof usarFormulario>;
  avisos: ReturnType<typeof usarAvisos>;
  router: ReturnType<typeof useRouter>;
}

/** La foto se sube cuando la entrada ya existe: si falla, lo anotado no se pierde y se sube desde su ficha. */
async function subirFoto({ foto, avisos }: Contexto, entrada: EntradaPorFacturar): Promise<void> {
  if (!foto.value) return;
  try {
    const conFoto = await apiPorFacturar.subirFoto(entrada.id, foto.value);
    conFoto.avisos.forEach((aviso) => avisos.info(aviso));
  } catch (error) {
    const causa = error instanceof Error ? error.message : '';
    avisos.error(`La entrada quedó anotada, pero la foto no se subió. Súbala desde esta ficha. ${causa}`);
  }
}

function faltantes({ edicion, foto, catalogo }: Contexto): Record<string, string> {
  const lotesDe = (id: string | null) => {
    const articulo = catalogo.articuloDe(id);
    return { llevaLotes: !!articulo?.manejaLotes, pideVencimiento: !!articulo?.manejaVencimiento };
  };
  const errores = erroresDeMeLlego(edicion.value, lotesDe);
  const problema = foto.value ? problemaDelDocumento(foto.value, PDF_O_FOTO) : null;
  return problema ? { ...errores, foto: problema } : errores;
}

/** En «Me llegó» se habla de productos y la unidad base se dice por su nombre. */
const opcionesDeProductos = (opciones: { valor: unknown; texto?: string }[]) =>
  opciones.map((o) => (o.valor === null ? { ...o, texto: 'Elija el producto' } : o)) as OpcionDeRegistro[];

const unidadesEnCampo = (catalogo: CatalogoDeRenglones, articuloId: string | null): OpcionDeRegistro[] =>
  articuloId
    ? catalogo.opcionesDeUnidadesDe(articuloId).map((o) => ({ ...o, texto: o.texto?.replace(' (base)', '') }))
    : [{ valor: null, texto: 'Elija el producto' }];

const nombresDelCatalogo = (catalogo: CatalogoDeRenglones) => ({
  articulos: (id: string | null) => catalogo.articuloDe(id)?.nombre ?? '',
  unidades: (articuloId: string | null, unidadId: string | null) =>
    unidadesEnCampo(catalogo, articuloId).find((o) => o.valor === unidadId)?.texto ?? '',
});

async function anotar(contexto: Contexto, clave: string): Promise<void> {
  const { edicion, catalogo, nombres, formulario, avisos, router } = contexto;
  avisos.cerrarErrores();
  formulario.errores.value = faltantes(contexto);
  if (Object.keys(formulario.errores.value).length) return avisos.error(REVISE_LOS_CAMPOS);
  const mensaje = resumenDeMeLlego(edicion.value, { ...nombres(), ...nombresDelCatalogo(catalogo) });
  if (!(await avisos.confirmar({ titulo: 'Anotar lo que llegó', mensaje, textoConfirmar: 'Anotar' }))) return;
  let entrada = null as EntradaPorFacturar | null;
  const datos = datosDeMeLlego(edicion.value, clave);
  if (!(await formulario.enviar(async () => (entrada = await apiPorFacturar.anotar(datos)))) || !entrada) return;
  avisos.exito(`Entrada n.º ${entrada.numero} anotada.`);
  entrada.avisos.forEach((aviso) => avisos.info(aviso));
  await subirFoto(contexto, entrada);
  await router.replace({ name: 'inventarios.por-facturar.ficha', params: { documentoId: entrada.id } });
}

const conVacia = (registros: { id: string; nombre: string }[], vacia: string) => [
  { valor: null as string | null, texto: vacia },
  ...registros.map((r) => ({ valor: r.id as string | null, texto: r.nombre })),
];

/** Proveedores y combustibles para anotar, ya por nombre desde el servidor. */
function usarOpcionesDeMeLlego() {
  const { datos, cargando } = usarCarga(
    () => apiPorFacturar.opciones(),
    { proveedores: [], combustibles: [] } as OpcionesParaAnotar,
    'No se pudieron cargar los proveedores.',
  );
  return {
    cargando,
    proveedores: computed(() => conVacia(datos.value.proveedores, 'Elija quién lo trajo')),
    combustibles: computed(() => conVacia(datos.value.combustibles, 'No es combustible')),
    sinProveedores: computed(() => !cargando.value && !datos.value.proveedores.length),
  };
}

function usarBodegasYNombres(edicion: Ref<EdicionDeMeLlego>, proveedores: () => { valor: unknown; texto?: string }[]) {
  const bodegas = usarBodegasDeDocumento((unica) => {
    if (unica && !edicion.value.bodegaId) edicion.value.bodegaId = unica;
  });
  const textoDe = (opciones: { valor: unknown; texto?: string }[], valor: string | null) =>
    opciones.find((o) => o.valor === valor)?.texto ?? '';
  const nombres = () => ({
    proveedor: textoDe(proveedores(), edicion.value.proveedorId),
    bodega: textoDe(bodegas.opcionesDeBodegas.value, edicion.value.bodegaId),
  });
  return { ...bodegas, nombres };
}

/** Lo que necesitan los selectores de cada renglón. */
const usarSelectoresDeRenglon = (catalogo: CatalogoDeRenglones) => ({
  opcionesDeProductos: computed(() => opcionesDeProductos(catalogo.opcionesDeArticulos.value)),
  opcionesDeUnidades: (articuloId: string | null) => unidadesEnCampo(catalogo, articuloId),
  pideVencimiento: (id: string | null) => catalogo.articuloDe(id)?.manejaVencimiento ?? false,
});

const usarRenglones = (edicion: Ref<EdicionDeMeLlego>) => ({
  agregar: () => edicion.value.renglones.push(renglonLlegadoNuevo()),
  quitar: (indice: number) => edicion.value.renglones.splice(indice, 1),
});

/** «Me llegó»: quién lo trajo, qué y cuánto, la foto del vale y, si lo dice, el precio. */
export function usarMeLlego() {
  const sesion = usarSesion();
  const quien = sesion.usuario?.nombre ?? '';
  const edicion = ref(meLlegoNuevo(fechaDeHoy(), quien));
  const foto = ref<File | null>(null);
  const catalogo = usarCatalogoDeRenglones();
  const opciones = usarOpcionesDeMeLlego();
  const bodegas = usarBodegasYNombres(edicion, () => opciones.proveedores.value);
  const formulario = usarFormulario();
  const contexto = { edicion, foto, catalogo, formulario, avisos: usarAvisos(), router: useRouter() };
  // Una clave por pantalla abierta: con mala señal, repetir no anota dos veces.
  const clave = crypto.randomUUID();
  const guardar = unaSolaVez<void>(() => anotar({ ...contexto, nombres: bodegas.nombres }, clave));
  return {
    ...{ edicion, foto, catalogo, opciones },
    ...usarSelectoresDeRenglon(catalogo),
    opcionesDeBodegas: bodegas.opcionesDeBodegas,
    avisoDeReferencias: bodegas.avisoDeReferencias,
    enviando: formulario.enviando,
    errores: formulario.errores,
    verCostos: sesion.puede('inventarios.costos.ver'),
    guardar: () => guardar(),
    ...usarRenglones(edicion),
    alElegirArticulo: (id: string | null) => catalogo.cargarDetalle(id),
  };
}
