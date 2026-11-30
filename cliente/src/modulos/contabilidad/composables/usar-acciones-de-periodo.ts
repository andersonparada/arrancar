import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPeriodos, type ClaveDePeriodo } from '../servicios/periodos.api';
import { nombreDelPeriodo, resultadoDeRegeneracion, textoDeReapertura, textoDeRegeneracion } from './logica-de-cierre';

interface ContextoDeReapertura {
  periodo: Ref<ClaveDePeriodo | null>;
  motivo: Ref<string>;
  errores: Ref<Record<string, string>>;
  enviar: (accion: () => Promise<unknown>) => Promise<boolean>;
}

/** Reabre el período de la ventana con su motivo; devuelve si quedó reabierto. */
async function reabrirConMotivo(c: ContextoDeReapertura): Promise<boolean> {
  const actual = c.periodo.value;
  if (!actual) return false;
  if (!c.motivo.value.trim()) {
    c.errores.value = { motivo: 'Escriba el motivo: queda registrado en la auditoría.' };
    return false;
  }
  if (!(await c.enviar(() => apiPeriodos.reabrir(actual, c.motivo.value.trim())))) return false;
  c.periodo.value = null;
  usarAvisos().exito(`${nombreDelPeriodo(actual)} quedó reabierto.`);
  return true;
}

/** Reabrir el último mes cerrado, con su motivo (queda en la auditoría). */
export function usarReaperturaDeMes(alReabrir: () => Promise<void>) {
  const { enviando, errores, enviar } = usarFormulario();
  const periodo = ref<ClaveDePeriodo | null>(null);
  const motivo = ref('');

  const pedir = (clave: ClaveDePeriodo): void => {
    errores.value = {};
    motivo.value = '';
    periodo.value = clave;
  };
  const guardar = async (): Promise<void> => {
    if (await reabrirConMotivo({ periodo, motivo, errores, enviar })) await alReabrir();
  };

  return {
    periodo,
    motivo,
    enviando,
    errores,
    pedir,
    guardar,
    titulo: computed(() => (periodo.value ? `Reabrir ${nombreDelPeriodo(periodo.value)}` : '')),
    resumen: computed(() => (periodo.value ? textoDeReapertura(periodo.value) : '')),
    cerrar: () => (periodo.value = null),
  };
}

/** Regenerar un mes abierto: confirma con lo que va a pasar y avisa con lo que pasó. */
export function usarRegeneracionDeMes(alRegenerar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, enviar } = usarFormulario();

  async function regenerar(clave: ClaveDePeriodo): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: `Regenerar ${nombreDelPeriodo(clave)}`,
      mensaje: textoDeRegeneracion(clave),
      textoConfirmar: 'Regenerar',
      peligroso: true,
    });
    if (!confirmado) return;
    const salida: { texto?: string } = {};
    const salio = await enviar(async () => {
      salida.texto = resultadoDeRegeneracion(await apiPeriodos.regenerar(clave));
    });
    if (!salio) return;
    avisos.exito(salida.texto ?? 'El mes quedó regenerado.');
    await alRegenerar();
  }

  return { regenerando: enviando, regenerar };
}
