import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCabezas, type LibroDeLote, type MovimientoDeLote } from '../../servicios/cabezas.api';
import type { Lote } from '../../servicios/lotes.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { usarAnulacion } from '../salidas/usar-anulacion';
import { nombreDeCategoria } from '../animales/textos-de-animales';
import { crearClaveDeCaptura } from './clave-de-captura';
import {
  datosDeEntrada,
  datosDePaso,
  entradaNueva,
  erroresDeEntrada,
  erroresDePaso,
  pasoNuevo,
} from './edicion-de-movimientos';
import { categoriaUnica, textoDeCabezas } from './lotes-por-cabezas';

/** Revisa lo escrito, confirma si hace falta y guarda con la clave de esa captura. */
function usarGuardado() {
  const clave = crearClaveDeCaptura();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar<T>(datos: T, mandar: (datos: T & { claveDeCaptura: string }) => Promise<unknown>) {
    const ok = await enviar(() => mandar({ ...datos, claveDeCaptura: clave.para(datos) }));
    if (ok) clave.usada();
    return ok;
  }

  return { enviando, errores, guardar };
}

/** La ventana «Anotar entrada»: nacimientos, inventario inicial y lo que no entra por una compra. */
export function usarEntrada(lote: () => Lote, alGuardar: () => Promise<void>) {
  const edicion = ref(entradaNueva(hoyEnIso()));
  const envio = usarGuardado();

  async function guardar(): Promise<void> {
    envio.errores.value = erroresDeEntrada(edicion.value);
    if (Object.keys(envio.errores.value).length) return;
    const datos = datosDeEntrada(edicion.value);
    if (!(await envio.guardar(datos, (d) => apiCabezas.entrada(lote().id, d)))) return;
    usarAvisos().exito(`Entraron ${textoDeCabezas(datos.cabezas)}.`);
    await alGuardar();
  }

  const empezar = (): void => {
    edicion.value = entradaNueva(hoyEnIso());
    envio.errores.value = {};
  };

  return { edicion, errores: envio.errores, enviando: envio.enviando, empezar, guardar };
}

/** La ventana «Pasar cabezas»: a otro lote o a otra categoría (el destete, por ejemplo). */
export function usarPaso(lote: () => Lote, libro: () => LibroDeLote, alGuardar: () => Promise<void>) {
  const edicion = ref(pasoNuevo(hoyEnIso(), null, ''));
  const envio = usarGuardado();
  const quedan = computed(() => libro().saldos.find((s) => s.categoria === edicion.value.categoria)?.cabezas ?? 0);

  const empezar = (): void => {
    edicion.value = pasoNuevo(hoyEnIso(), categoriaUnica(libro().saldos), lote().id);
    envio.errores.value = {};
  };

  async function guardar(destino: string): Promise<void> {
    envio.errores.value = erroresDePaso(edicion.value, lote().id, quedan.value);
    if (Object.keys(envio.errores.value).length) return;
    const datos = datosDePaso(edicion.value);
    const nueva = datos.categoriaDestino ? ` como ${nombreDeCategoria(datos.categoriaDestino)}` : '';
    const mensaje = `Pasan ${textoDeCabezas(datos.cabezas)} (${nombreDeCategoria(datos.categoria)}) a ${destino}${nueva}.`;
    const confirmado = await usarAvisos().confirmar({ titulo: 'Pasar cabezas', mensaje, textoConfirmar: 'Pasar' });
    if (!confirmado || !(await envio.guardar(datos, (d) => apiCabezas.paso(lote().id, d)))) return;
    usarAvisos().exito('Cabezas pasadas.');
    await alGuardar();
  }

  return { edicion, errores: envio.errores, enviando: envio.enviando, empezar, guardar };
}

/** Anular una entrada, un paso o una muerte anotada por error, con su motivo. */
export function usarAnulacionDeMovimiento(alGuardar: () => Promise<void>) {
  return usarAnulacion<MovimientoDeLote>({
    anular: (movimiento, motivo) => apiCabezas.anular(movimiento.id, motivo),
    exito: () => 'Movimiento anulado.',
    despues: alGuardar,
  });
}
