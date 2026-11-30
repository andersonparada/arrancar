import { ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { guardarArchivo } from '@/modulos/core/utilidades/archivos';
import { apiPartidas, type Partida } from '../servicios/partidas.api';
import { nombreDePartida } from './estado-de-partida';
import { TRANSICIONES, type ClaveDeTransicion } from './transiciones-de-partida';

/** Qué ventana de motivo está abierta: anular o reversar. */
export type MotivoPedido = 'anular' | 'reversar' | null;

interface Contexto {
  partida: Ref<Partida | null>;
  recargar: () => Promise<void>;
  avisos: ReturnType<typeof usarAvisos>;
  enviar: (accion: () => Promise<unknown>) => Promise<boolean>;
}

/** Ejecuta la acción sobre la partida de la ficha, avisa y recarga; devuelve si salió bien. */
async function ejecutar(c: Contexto, accion: (id: string) => Promise<unknown>, exito: string): Promise<boolean> {
  const actual = c.partida.value;
  if (!actual || !(await c.enviar(() => accion(actual.id)))) return false;
  c.avisos.exito(exito);
  await c.recargar();
  return true;
}

async function pasarPor(c: Contexto, clave: ClaveDeTransicion): Promise<void> {
  const { titulo, mensaje, llamar, exito } = TRANSICIONES[clave];
  if (!c.partida.value) return;
  const nombre = nombreDePartida(c.partida.value);
  if (await c.avisos.confirmar({ titulo, mensaje: mensaje(nombre), textoConfirmar: titulo })) {
    await ejecutar(c, llamar, exito);
  }
}

async function eliminarBorrador(c: Contexto, alTerminar: () => Promise<unknown>): Promise<void> {
  const actual = c.partida.value;
  const mensaje = 'El borrador se borra por completo y no se puede recuperar.';
  if (
    !actual ||
    !(await c.avisos.confirmar({ titulo: 'Eliminar borrador', mensaje, textoConfirmar: 'Eliminar', peligroso: true }))
  )
    return;
  if (await c.enviar(() => apiPartidas.eliminar(actual.id))) {
    c.avisos.exito('El borrador se eliminó.');
    await alTerminar();
  }
}

async function abrirRespaldo(c: Contexto): Promise<void> {
  const actual = c.partida.value;
  if (actual) await c.enviar(async () => guardarArchivo(await apiPartidas.abrirRespaldo(actual.id)));
}

/** Todo lo que se le hace a una partida desde su ficha; cada acción avisa y recarga la ficha. */
export function usarAccionesDePartida(partida: Ref<Partida | null>, recargar: () => Promise<void>) {
  const router = useRouter();
  const { enviando, errores, enviar } = usarFormulario();
  const c: Contexto = { partida, recargar, avisos: usarAvisos(), enviar };
  const motivoPedido = ref<MotivoPedido>(null);

  async function confirmarMotivo(motivo: string, fecha: string | null): Promise<void> {
    const reversa = motivoPedido.value === 'reversar';
    const llamar = (id: string) =>
      reversa ? apiPartidas.reversar(id, { motivo, fecha }) : apiPartidas.anular(id, motivo);
    const exito = reversa ? 'Se creó la partida de reversa.' : 'La partida quedó anulada.';
    if (await ejecutar(c, llamar, exito)) motivoPedido.value = null;
  }

  return {
    enviando,
    errores,
    motivoPedido,
    confirmarMotivo,
    pasarPor: (clave: ClaveDeTransicion) => pasarPor(c, clave),
    eliminar: () => eliminarBorrador(c, () => router.push({ name: 'contabilidad.partidas' })),
    subirRespaldo: (archivo: File) =>
      ejecutar(c, (id) => apiPartidas.subirRespaldo(id, archivo), 'El respaldo quedó adjunto.'),
    abrirRespaldo: () => abrirRespaldo(c),
  };
}
