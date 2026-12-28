import { computed, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiCabezas, type DatosDeMuertes } from '../../servicios/cabezas.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { crearClaveDeCaptura } from './clave-de-captura';
import {
  CODIGO_PIDE_CAUSA,
  causaDesdeElInicio,
  datosDeMuertes,
  erroresDeMuertes,
  muertesNuevas,
  resumenDeMuertes,
} from './edicion-de-muertes';
import { categoriaUnica, opcionesDeSaldos, textoDeCabezas } from './lotes-por-cabezas';
import { usarLotesPorCabezas, type LotesPorCabezas } from './usar-lotes-por-cabezas';

/** El lote elegido y lo que tiene; con un solo lote no hay nada que elegir. */
function usarLoteElegido(delDia: LotesPorCabezas, inicial: string | null) {
  const loteId = ref<string | null>(inicial);
  // Sin cabezas no hay de qué anotar muertes, ni hoy ni en un día anterior (el saldo quedaría en negativo).
  const lotes = computed(() => delDia.lotes.value.filter((l) => l.cabezas > 0));
  const lote = computed(() => lotes.value.find((l) => l.id === loteId.value) ?? null);
  const saldos = computed(() => delDia.saldos.de(loteId.value));
  watch(lotes, (conCabezas) => {
    if (conCabezas.some((l) => l.id === loteId.value)) return;
    if (conCabezas.length === 1) loteId.value = conCabezas[0]!.id;
    else if (delDia.lotes.value.some((l) => l.id === loteId.value)) loteId.value = null;
  });
  watch(loteId, delDia.saldos.pedir, { immediate: true });
  return { loteId, lote, saldos, lotes };
}

type Elegido = ReturnType<typeof usarLoteElegido>;

/** Guarda; si pasa el tope, devuelve lo que el servidor dice para pedir la causa. */
async function mandarMuertes(loteId: string, datos: DatosDeMuertes): Promise<string> {
  try {
    await apiCabezas.muertes(loteId, datos);
    return '';
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === CODIGO_PIDE_CAUSA) return error.message;
    throw error;
  }
}

/** Manda lo anotado con su clave, avisa y refresca el saldo; devuelve lo que falte si pide la causa. */
function crearEnvio(delDia: LotesPorCabezas, elegido: Elegido, alAnotar: (loteId: string) => void) {
  const clave = crearClaveDeCaptura();

  return async (loteId: string, datos: ReturnType<typeof datosDeMuertes>): Promise<string> => {
    const falta = await mandarMuertes(loteId, { ...datos, claveDeCaptura: clave.para([loteId, datos]) });
    if (falta) return falta;
    clave.usada();
    usarAvisos().exito(`Anotado: ${textoDeCabezas(datos.muertes + datos.descartes)} en ${elegido.lote.value?.nombre}.`);
    delDia.saldos.olvidar();
    alAnotar(loteId);
    await Promise.all([delDia.cargar(), delDia.saldos.pedir(loteId)]);
    return '';
  };
}

/** Lo escrito: se vacía al cambiar de lote y después de guardar, nunca porque llegue el saldo. */
function usarEscrito(elegido: Elegido, errores: Ref<Record<string, string>>) {
  const edicion = ref(muertesNuevas(hoyEnIso()));
  const aviso = ref('');

  function empezar(): void {
    edicion.value = muertesNuevas(edicion.value.fecha, categoriaUnica(elegido.saldos.value));
    aviso.value = '';
    errores.value = {};
  }

  /** El saldo puede llegar con las cantidades ya escritas: solo se pone la categoría si hay una sola. */
  function proponerCategoria(): void {
    edicion.value.categoria ??= categoriaUnica(elegido.saldos.value);
  }

  return { edicion, aviso, empezar, proponerCategoria };
}

/** El guardado, con la misma clave mientras no cambie lo que se anota. */
function usarCaptura(delDia: LotesPorCabezas, elegido: Elegido) {
  const { enviando, errores, enviar } = usarFormulario();
  const escrito = usarEscrito(elegido, errores);
  const { edicion, aviso } = escrito;
  const mandar = crearEnvio(delDia, elegido, (loteId) => {
    if (elegido.loteId.value === loteId) escrito.empezar();
  });

  async function guardar(hayVarias: boolean, quedanHoy: number | null): Promise<void> {
    const loteId = elegido.loteId.value;
    if (!loteId) return;
    errores.value = erroresDeMuertes(edicion.value, hayVarias, quedanHoy);
    if (Object.keys(errores.value).length) return;
    await enviar(async () => {
      const causa = await mandar(loteId, datosDeMuertes(edicion.value));
      if (!causa) return;
      edicion.value.pideCausa = true;
      aviso.value = causa;
    });
  }

  watch(elegido.loteId, escrito.empezar);
  watch(elegido.saldos, escrito.proponerCategoria);

  return { ...escrito, errores, enviando, guardar };
}

/** Pide la causa desde el inicio cuando sin ella no se puede guardar, y deja de pedirla si eso cambia. */
function pedirCausaDesdeElInicio(delDia: LotesPorCabezas, elegido: Elegido, captura: ReturnType<typeof usarCaptura>) {
  const exigida = computed(() =>
    causaDesdeElInicio(delDia.saldos.sinCausaDe(elegido.loteId.value), captura.edicion.value.fecha, hoyEnIso()),
  );
  watch(
    [exigida, () => captura.edicion.value],
    ([texto, edicion], [antes, anterior]) => {
      if (!texto && (!antes || edicion !== anterior)) return;
      edicion.pideCausa = !!texto;
      captura.aviso.value = texto;
    },
    { immediate: true },
  );
}

/** Anotar en segundos las muertes y los descartes del día de un lote; si pasan el tope, se pide la causa. */
export function usarMuertesDelDia(loteInicial: string | null) {
  const delDia = usarLotesPorCabezas();
  const elegido = usarLoteElegido(delDia, loteInicial);
  const captura = usarCaptura(delDia, elegido);
  const categorias = computed(() => opcionesDeSaldos(elegido.saldos.value));
  pedirCausaDesdeElInicio(delDia, elegido, captura);

  const deLaCategoria = computed(
    () => elegido.saldos.value.find((s) => s.categoria === captura.edicion.value.categoria)?.cabezas,
  );
  const quedan = computed(() => deLaCategoria.value ?? elegido.lote.value?.cabezas ?? 0);
  const resumen = computed(() =>
    resumenDeMuertes(captura.edicion.value, elegido.lote.value?.nombre ?? '', quedan.value),
  );

  return {
    ...captura,
    ...elegido,
    conCabezas: delDia.conCabezas,
    lotesDelDia: computed(() => elegido.lotes.value.filter((l) => !(l.fechaDeInicio > captura.edicion.value.fecha))),
    cargando: delDia.cargando,
    categorias,
    resumen,
    guardar: () => captura.guardar(categorias.value.length > 1, deLaCategoria.value ?? null),
  };
}
