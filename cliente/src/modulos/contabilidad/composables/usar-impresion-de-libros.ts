import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import {
  apiImpresiones,
  type FoliosDelLibro,
  type ListaDeImpresiones,
  type ResultadoDeImpresion,
} from '../servicios/impresiones.api';
import { apiPeriodos, type Periodo } from '../servicios/periodos.api';
import { resumenDeConfirmacion, type FormularioDeImpresion } from './edicion-de-impresion';
import { imprimirConfirmando } from './impresion-con-confirmacion';
import { marcarFalloDeCarga } from './marcar-fallo-de-carga';
import { usarDescargasDeImpresion } from './usar-descargas-de-impresion';
import { usarFormularioDeImpresion } from './usar-formulario-de-impresion';

interface Datos {
  lista: ListaDeImpresiones;
  periodos: Periodo[];
}

const DATOS_VACIOS: Datos = { lista: { impresiones: [], folios: [], avisos: [] }, periodos: [] };

/** El estado de los meses solo se trae si el usuario puede verlo; sin él, la pantalla se las arregla sin esa pista. */
async function traerPeriodos(puede: boolean): Promise<Periodo[]> {
  if (!puede) return [];
  return (await apiPeriodos.listar().catch(() => ({ periodos: [] }))).periodos;
}

/** Las impresiones, los folios y avisos de los cuatro libros, y el estado de los períodos. */
function usarDatosDeImpresion() {
  const sesion = usarSesion();
  const fallo = ref(false);
  const traer = async (): Promise<Datos> => ({
    lista: await apiImpresiones.listar(),
    periodos: await traerPeriodos(sesion.puede('contabilidad.periodos.ver')),
  });
  const carga = usarCarga<Datos>(
    marcarFalloDeCarga(traer, fallo),
    DATOS_VACIOS,
    'No se pudo traer la impresión de libros.',
  );
  return { ...carga, fallo };
}

type Descargar = ReturnType<typeof usarDescargasDeImpresion>['descargar'];

const confirmarImpresion = (solicitud: FormularioDeImpresion, folios: FoliosDelLibro | undefined) =>
  usarAvisos().confirmar({
    titulo: 'Imprimir en definitivo',
    mensaje: resumenDeConfirmacion(solicitud, folios),
    textoConfirmar: 'Imprimir en definitivo',
    peligroso: true,
  });

type Enviar = ReturnType<typeof usarFormulario>['enviar'];

const confirmarAntesDelCierre = (mensaje: string) =>
  usarAvisos().confirmar({
    titulo: 'El cierre quedará en folios posteriores',
    mensaje,
    textoConfirmar: 'Imprimir de todos modos',
    peligroso: true,
  });

async function pedirImpresion(solicitud: FormularioDeImpresion, enviar: Enviar) {
  const guardado: { valor: ResultadoDeImpresion | null } = { valor: null };
  const pedir = (confirmaDiarioAntesDelCierre: boolean) =>
    apiImpresiones.imprimir({ ...solicitud, confirmaDiarioAntesDelCierre });
  await enviar(async () => (guardado.valor = await imprimirConfirmando(pedir, confirmarAntesDelCierre)));
  return guardado.valor;
}

/** Imprimir en definitivo: confirmar con el resumen, pedirlo al servidor y bajar el PDF que quedó. */
function usarImpresionEnDefinitivo(
  f: ReturnType<typeof usarFormularioDeImpresion>,
  recargar: () => Promise<void>,
  descargar: Descargar,
) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function imprimir(): Promise<void> {
    const solicitud = { ...f.formulario.value };
    if (!(await confirmarImpresion(solicitud, f.foliosDelLibro.value))) return;
    const hecha = await pedirImpresion(solicitud, enviar);
    if (!hecha) return;
    avisos.exito(`Quedó impreso: ${hecha.impresion.paginas} folio(s). Se baja el PDF para imprimirlo.`);
    if (hecha.aviso) avisos.info(hecha.aviso);
    await recargar();
    await descargar(() => apiImpresiones.pdf(hecha.impresion.id));
  }

  return { enviando, errores, imprimir };
}

/** La pantalla de impresión: pedir copias, imprimir en definitivo y bajar lo ya impreso. */
export function usarImpresionDeLibros() {
  const { descargando, descargar } = usarDescargasDeImpresion();
  const carga = usarDatosDeImpresion();
  const periodos = computed(() => carga.datos.value.periodos);
  const folios = computed(() => carga.datos.value.lista.folios);
  const f = usarFormularioDeImpresion(periodos, folios);
  const definitiva = usarImpresionEnDefinitivo(f, carga.cargar, descargar);
  const sacarCopia = () => descargar(() => apiImpresiones.copia(f.formulario.value));

  return { ...carga, ...f, ...definitiva, descargando, sacarCopia, descargar };
}
