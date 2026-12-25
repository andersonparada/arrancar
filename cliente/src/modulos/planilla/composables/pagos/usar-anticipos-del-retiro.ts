import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import type { AnticipoDelRetiro, AvisoDePago, ConstanciaDeEntrega, Retiro } from '../../servicios/pagos.tipos';
import { apiRetiros } from '../../servicios/retiros.api';
import { apiTrabajadores, type Trabajador } from '../../servicios/trabajadores.api';
import { mostrarAdvertencias } from '../descuentos/avisos-de-descuentos';
import { usarDeshacerEntrega } from './usar-deshacer-entrega';
import { anticiposPorAsignar, mensajeDeEntrega, type QuienMiraElRetiro } from './anticipos-del-retiro';

const SIN_ANTICIPOS: AnticipoDelRetiro[] = [];
const SIN_CANDIDATOS = { porPagar: [] as Descuento[], personas: [] as Trabajador[] };

function usarQuienMira(): QuienMiraElRetiro {
  const sesion = usarSesion();
  return {
    usuarioId: sesion.usuario?.id ?? null,
    asignar: sesion.puede('planilla.anticipos.pagar') && sesion.puede('planilla.montos.ver'),
    entregar: sesion.puede('planilla.pagos.pagar') && sesion.puede('planilla.montos.ver'),
    anular: sesion.puede('planilla.pagos.anular'),
  };
}

/** Los anticipos del retiro y, para quien puede asignar, los que esperan el pago. */
function usarDatos(retiroId: string, puedeAsignar: boolean) {
  const lista = usarCarga(
    () => apiRetiros.anticipos(retiroId),
    SIN_ANTICIPOS,
    'No se pudieron cargar los anticipos del retiro.',
  );
  const candidatos = usarCarga(
    async () => {
      if (!puedeAsignar) return SIN_CANDIDATOS;
      const [porPagar, personas] = await Promise.all([
        apiDescuentos.listar({ clase: 'anticipo', estado: 'por_pagar' }),
        apiTrabajadores.listar(),
      ]);
      return { porPagar, personas };
    },
    SIN_CANDIDATOS,
    'No se pudieron cargar los anticipos por pagar.',
  );
  const opciones = computed(() => {
    const nombres = new Map(candidatos.datos.value.personas.map((persona) => [persona.id, persona.nombre]));
    return anticiposPorAsignar(candidatos.datos.value.porPagar, lista.datos.value, (id) => nombres.get(id) ?? '');
  });
  const recargar = async (): Promise<void> => void (await Promise.all([lista.cargar(), candidatos.cargar()]));
  return { anticipos: lista.datos, opciones, recargar };
}

/** Enviar una acción sobre el retiro, avisar y refrescar. */
function usarAcciones(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();

  return {
    enviando,
    async hacer(llamada: () => Promise<{ advertencias: AvisoDePago[] } | void>, exito: string): Promise<boolean> {
      let advertencias: AvisoDePago[] | undefined;
      const accion = async () => (advertencias = (await llamada())?.advertencias);
      if (!(await enviar(accion))) return false;
      avisos.exito(exito);
      mostrarAdvertencias(avisos, advertencias);
      await recargar();
      return true;
    },
  };
}

/** Marcar que la persona recibió el efectivo, confirmando antes a quién y cuánto. */
function usarEntrega(retiroId: string, hacer: ReturnType<typeof usarAcciones>['hacer']) {
  const avisos = usarAvisos();
  return async (anticipo: AnticipoDelRetiro, constancia: ConstanciaDeEntrega): Promise<boolean> => {
    const mensaje = mensajeDeEntrega(anticipo);
    if (!(await avisos.confirmar({ titulo: 'Confirmar la entrega', mensaje, textoConfirmar: 'Entregar' })))
      return false;
    return hacer(
      () => apiRetiros.entregarAnticipo(retiroId, anticipo.descuentoId, constancia),
      'Anticipo entregado: ya se descuenta en planilla.',
    );
  };
}

/** Los anticipos que se entregan con el efectivo de un retiro: asignar, quitar y entregar. */
export function usarAnticiposDelRetiro(retiroId: string, alCambiar: () => Promise<void>) {
  const avisos = usarAvisos();
  const quien = usarQuienMira();
  const datos = usarDatos(retiroId, quien.asignar);
  const elegido = ref<string | null>(null);
  const recargar = async (): Promise<void> => void (await Promise.all([datos.recargar(), alCambiar()]));
  const { enviando, hacer } = usarAcciones(recargar);
  const deshacer = usarDeshacerEntrega({
    enviar: (descuentoId, motivo) => apiRetiros.deshacerEntregaDeAnticipo(retiroId, descuentoId, motivo),
    alTerminar: recargar,
  });

  async function asignar(): Promise<void> {
    const id = elegido.value;
    if (!id) return avisos.error('Elija el anticipo que va a asignar.');
    if (await hacer(() => apiRetiros.asignarAnticipo(retiroId, id), 'Anticipo asignado al retiro.'))
      elegido.value = null;
  }
  const quitar = async ({ descuentoId, trabajador }: AnticipoDelRetiro): Promise<void> => {
    const mensaje = `El anticipo de ${trabajador} vuelve a quedar por pagar y su monto se libera del retiro.`;
    if (!(await avisos.confirmar({ titulo: 'Quitar del retiro', mensaje, textoConfirmar: 'Quitar' }))) return;
    await hacer(() => apiRetiros.quitarAnticipo(retiroId, descuentoId), 'Anticipo quitado del retiro.');
  };
  const entregar = usarEntrega(retiroId, hacer);
  return { ...datos, quien, elegido, enviando, asignar, quitar, entregar, deshacer };
}

export type PantallaDeAnticiposDelRetiro = ReturnType<typeof usarAnticiposDelRetiro>;
export type RetiroDeLosAnticipos = Pick<Retiro, 'estado' | 'custodioUsuarioId' | 'custodio'>;
