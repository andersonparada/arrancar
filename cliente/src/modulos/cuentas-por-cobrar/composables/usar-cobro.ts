import { computed, ref, type Ref } from 'vue';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { CODIGO_DE_LA_PREGUNTA } from '@/modulos/core/utilidades/ventas-anotadas';
import type { AccionAAutorizar, AutorizacionConcedida } from '../servicios/autorizaciones.api';
import type { Venta } from '../servicios/ventas.api';
import type { CredencialesDeVencido } from './autorizacion-de-vencido';
import { CobroEnCurso, type Credenciales, type DatosDelCobro, type EntornoDeCobro } from './cobro-en-curso';
import type { VentaYaGuardada } from './intento-de-venta';
import { autorizacionQuePide, autorizacionQueYaNoSirve, esMotivoDeControlPedido } from './reglas-del-mostrador';

export type { Credenciales, DatosDelCobro, EntornoDeCobro } from './cobro-en-curso';

type Enviar = ReturnType<typeof usarFormulario>['enviar'];

/** Lo que comparten los pasos del cobro: el cobro en curso, el entorno y lo que la pantalla muestra. */
interface Contexto {
  cobro: CobroEnCurso;
  entorno: EntornoDeCobro;
  venta: Ref<Venta | null>;
  cobrando: Ref<boolean>;
  motivoPedido: Ref<boolean>;
  autorizacionPedida: Ref<AccionAAutorizar | null>;
  sinConfirmar: Ref<boolean>;
  yaGuardada: Ref<VentaYaGuardada | null>;
  avisar: (mensaje: string) => void;
}

/** Descarta la autorización que ya no sirve y vuelve a abrir la ventana, sin perder lo escrito. */
function volverAPedir(contexto: Contexto, accion: AccionAAutorizar, error: unknown): void {
  contexto.cobro.descartarAutorizacion(accion);
  contexto.autorizacionPedida.value = accion;
  contexto.avisar(error instanceof Error ? error.message : 'Pida la autorización de nuevo.');
}

/**
 * La venta que ya estaba guardada, y la que en el primer corte no se sabe si quedó («No cobre de nuevo»), se dicen en su
 * propio aviso, que no se cierra solo; si «Comprobar» falla, sí se muestra el error.
 */
const loDiceElAvisoDeLaPantalla = ({ cobro, sinConfirmar }: Contexto, codigo?: string): boolean =>
  // La venta ya anotada sin factura se pregunta en su ventana.
  codigo === CODIGO_DE_LA_PREGUNTA || !!cobro.intento.yaGuardada || (cobro.intento.enDuda && !sinConfirmar.value);

/** Lo que el servidor respondió: pide una autorización, pide el motivo, o es un error para mostrar tal cual. */
function reaccionar(contexto: Contexto, error: unknown): void {
  const codigo = error instanceof ErrorApi ? error.codigo : undefined;
  const detalles = error instanceof ErrorApi ? error.detalles : undefined;
  const vencida = autorizacionQueYaNoSirve(codigo, detalles);
  if (vencida) return volverAPedir(contexto, vencida, error);
  const accion = autorizacionQuePide(codigo, contexto.entorno.esDirecta(), detalles);
  if (accion) return void (contexto.autorizacionPedida.value = accion);
  if (esMotivoDeControlPedido(codigo)) contexto.motivoPedido.value = true;
  if (loDiceElAvisoDeLaPantalla(contexto, codigo)) return;
  contexto.avisar(error instanceof Error ? error.message : 'No se pudo registrar la venta.');
}

/** La pantalla copia lo que el cobro sabe de la venta sin confirmar. */
function reflejar({ cobro, sinConfirmar, yaGuardada }: Contexto): void {
  sinConfirmar.value = cobro.intento.enDuda;
  yaGuardada.value = cobro.intento.yaGuardada;
}

async function enviarVenta(contexto: Contexto, envio: () => Promise<Venta> | null): Promise<void> {
  contexto.cobrando.value = true;
  try {
    const venta = await envio();
    if (!venta) return;
    contexto.venta.value = venta;
    contexto.cobro.olvidar();
    contexto.motivoPedido.value = false;
  } catch (error) {
    reaccionar(contexto, error);
  } finally {
    reflejar(contexto);
    contexto.cobrando.value = false;
  }
}

const cobrar = (contexto: Contexto, datos: DatosDelCobro) =>
  enviarVenta(contexto, () => contexto.cobro.registrar(datos));

function crearContexto(entorno: EntornoDeCobro, avisar: (mensaje: string) => void): Contexto {
  const cobro = new CobroEnCurso(entorno);
  return {
    cobro,
    sinConfirmar: ref(cobro.intento.enDuda),
    yaGuardada: ref(null),
    entorno,
    venta: ref(null),
    cobrando: ref(false),
    motivoPedido: ref(false),
    autorizacionPedida: ref(null),
    avisar,
  };
}

/** Pide la aprobación de quien autoriza y, si la da, repite el mismo cobro con ella. */
async function conAutorizacion(
  contexto: Contexto,
  enviar: Enviar,
  pedir: () => Promise<AutorizacionConcedida | null>,
): Promise<void> {
  const ultimo = contexto.cobro.ultimoCobro;
  if (!ultimo) return;
  const sinError = await enviar(async () => {
    if (await pedir()) contexto.autorizacionPedida.value = null;
  });
  if (sinError && !contexto.autorizacionPedida.value) await cobrar(contexto, ultimo);
}

/** Las dos maneras de autorizar: con un monto o, para un lote vencido, con lo que sale y para qué. */
function autorizacionesDe(contexto: Contexto, enviar: Enviar) {
  return {
    autorizar: (credenciales: Credenciales) =>
      conAutorizacion(contexto, enviar, async () => {
        const accion = contexto.autorizacionPedida.value;
        if (!accion || accion === 'vender_lote_vencido') return null;
        const respuesta = await contexto.cobro.pedirAutorizacion(accion, credenciales);
        if (respuesta?.autoaprobada) usarAvisos().info('Quedó autorizada por usted: se anota como autoaprobada.');
        return respuesta;
      }),
    autorizarLoteVencido: (credenciales: CredencialesDeVencido) =>
      conAutorizacion(contexto, enviar, () => contexto.cobro.autorizarLoteVencido(credenciales)),
  };
}

/** Lo que se hace con una venta sin confirmar: comprobarla, soltarla o registrar otra aparte. */
function confirmacionDe(contexto: Contexto) {
  const soltar = () => {
    contexto.cobro.intento.soltar();
    reflejar(contexto);
  };
  return {
    sinConfirmar: contexto.sinConfirmar,
    yaGuardada: contexto.yaGuardada,
    ventaPendiente: () => contexto.cobro.intento.pendiente,
    impedimento: () => contexto.cobro.impedimento(),
    comprobar: () => enviarVenta(contexto, () => contexto.cobro.comprobar()),
    soltar,
    registrarOtra: async () => {
      const ultimo = contexto.cobro.ultimoCobro;
      soltar();
      if (ultimo) await cobrar(contexto, ultimo);
    },
  };
}

/** Deja el cobro para la siguiente venta. */
function terminar(contexto: Contexto): void {
  contexto.venta.value = null;
  contexto.motivoPedido.value = false;
  contexto.cobro.olvidar();
  reflejar(contexto);
}

/**
 * Cobrar la venta del carrito. Si el servidor pide algo, el mostrador lo pide a la persona: el motivo de control, o la
 * autorización de un encargado (descuento sobre el tope, cobro directo sobre el tope); con ella repite el mismo cobro.
 */
export function usarCobro(entorno: EntornoDeCobro) {
  const formulario = usarFormulario();
  const contexto = crearContexto(entorno, usarAvisos().error);
  const { venta, cobrando, motivoPedido, autorizacionPedida } = contexto;

  return {
    venta,
    cobrando,
    motivoPedido,
    autorizacionPedida,
    montoAutorizado: computed(() => centavosATexto(contexto.cobro.montoDe(autorizacionPedida.value))),
    autorizando: formulario.enviando,
    erroresDeAutorizacion: formulario.errores,
    cobrar: (datos: DatosDelCobro) => cobrar(contexto, datos),
    ...confirmacionDe(contexto),
    ...autorizacionesDe(contexto, formulario.enviar),
    salidaConVencidos: computed(() =>
      autorizacionPedida.value === 'vender_lote_vencido' ? contexto.cobro.salidaConVencidos() : null,
    ),
    cancelarAutorizacion: () => (autorizacionPedida.value = null),
    terminar: () => terminar(contexto),
  };
}
