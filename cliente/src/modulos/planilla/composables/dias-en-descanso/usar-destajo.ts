import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import {
  apiRevisionDePlanilla,
  type ArregloDeDiasEnDescanso,
  type FechaConHorasSinProducir,
  type FechaConUnidadesSinSeparar,
} from '../../servicios/revision.api';
import {
  aRepartir,
  arregloDeHoras,
  arregloDeReparto,
  arregloSinTarde,
  avisoSinTarde,
  edicionDeHoras,
  edicionDeReparto,
  problemaDeLasHoras,
  problemaDeLaTarde,
  resumenDelReparto,
  sinTarde,
  textoSinTarde,
  type EdicionDeReparto,
} from './destajo';
import { avisoDelArreglo } from './dias-en-descanso';
import { arregloDelMonto, respuestasVacias, sePuedeResponder } from './monto-del-recargo';

interface Destino {
  planillaId: string;
  alTerminar: () => void;
}

/** Manda un arreglo y dice cómo quedó; si alguien quedó como estaba, quién y por qué. */
function usarEnvioDelArreglo({ planillaId, alTerminar }: Destino) {
  const avisos = usarAvisos();
  const enviando = ref(false);

  async function enviar(arreglo: ArregloDeDiasEnDescanso): Promise<void> {
    if (enviando.value) return;
    enviando.value = true;
    try {
      const { tipo, mensaje } = avisoDelArreglo(
        await apiRevisionDePlanilla.resolverDiasEnDescanso(planillaId, arreglo),
      );
      avisos[tipo](mensaje);
      alTerminar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo resolver.');
    } finally {
      enviando.value = false;
    }
  }

  return { enviando, enviar };
}

/** «No trabajó en la tarde»: se confirma si las horas con recargo dicen que algo se hizo. */
function usarSinTarde(
  enviar: (arreglo: ArregloDeDiasEnDescanso) => Promise<void>,
  datos: () => { fecha: FechaConUnidadesSinSeparar; edicion: EdicionDeReparto },
) {
  const avisos = usarAvisos();
  return async function (): Promise<void> {
    const { fecha, edicion } = datos();
    const mensaje = avisoSinTarde(fecha, edicion);
    const titulo = textoSinTarde(fecha);
    if (mensaje && !(await avisos.confirmar({ titulo, mensaje, textoConfirmar: 'Anotar' }))) return;
    await enviar(arregloSinTarde(fecha, edicion));
  };
}

/** El reparto de las unidades de un medio asueto de una fecha. */
export function usarReparto(destino: Destino, datos: () => { fecha: FechaConUnidadesSinSeparar; proponer: boolean }) {
  const avisos = usarAvisos();
  const edicion = ref(edicionDeReparto(datos().fecha, datos().proponer));
  const envio = usarEnvioDelArreglo(destino);
  const elegidas = computed(() => aRepartir(datos().fecha, edicion.value));
  const marcadas = computed(() => sinTarde(datos().fecha, edicion.value).length);
  const problemas = computed(() =>
    Object.fromEntries(
      elegidas.value.map((p) => [p.trabajadorId, problemaDeLaTarde(p, edicion.value.personas[p.trabajadorId]!)]),
    ),
  );
  const sePuede = computed(() => elegidas.value.length > 0 && Object.values(problemas.value).every((p) => !p));

  async function repartir(): Promise<void> {
    const mensaje = resumenDelReparto(datos().fecha, edicion.value);
    if (
      !sePuede.value ||
      !(await avisos.confirmar({ titulo: 'Repartir la tarde', mensaje, textoConfirmar: 'Anotar' }))
    ) {
      return;
    }
    await envio.enviar(arregloDeReparto({ ...datos(), edicion: edicion.value }));
  }

  const noTrabajo = usarSinTarde(envio.enviar, () => ({ fecha: datos().fecha, edicion: edicion.value }));

  return { edicion, enviando: envio.enviando, elegidas, marcadas, problemas, sePuede, repartir, noTrabajo };
}

/** «¿Este monto es el recargo de la tarde?», para las personas de una fecha. */
export function usarPreguntaDelMonto(destino: Destino, fecha: () => FechaConUnidadesSinSeparar) {
  const respuestas = ref(respuestasVacias(fecha()));
  const envio = usarEnvioDelArreglo(destino);
  const sePuede = computed(() => sePuedeResponder(fecha(), respuestas.value));
  const responder = () =>
    sePuede.value ? envio.enviar(arregloDelMonto(fecha(), respuestas.value)) : Promise.resolve();
  return { respuestas, enviando: envio.enviando, sePuede, responder };
}

/** Lo producido, u otra labor, de las horas con recargo de una fecha. */
export function usarHorasSinProducir(
  destino: Destino,
  { fecha, conceptoId }: { fecha: () => FechaConHorasSinProducir; conceptoId: string },
) {
  const edicion = ref(edicionDeHoras(fecha(), conceptoId));
  const envio = usarEnvioDelArreglo(destino);
  const problema = computed(() => problemaDeLasHoras(edicion.value));
  const guardar = () => (problema.value ? Promise.resolve() : envio.enviar(arregloDeHoras(fecha(), edicion.value)));
  return { edicion, enviando: envio.enviando, problema, guardar };
}
