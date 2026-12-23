import { computed, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDeclaraciones } from '../../servicios/declaraciones.api';
import type {
  AvisoDeDeclaracion,
  Declaracion,
  ResultadoDePreparar,
  VistaPreviaDeDeclaracion,
} from '../../servicios/declaraciones.tipos';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { veSoloUnaParte } from './acciones-de-declaracion';
import { entradaDelMes, mesAnteriorA, mesDesdeLaEntrada } from './mes-de-declaracion';
import { usarPermisosDeDeclaraciones } from './usar-permisos-de-declaraciones';

const SIN_DECLARACIONES: Declaracion[] = [];
const SIN_AVISOS: AvisoDeDeclaracion[] = [];

interface DestinoDeLaPreparacion {
  vistaPrevia: Ref<VistaPreviaDeDeclaracion | null>;
  alPreparar: () => Promise<void>;
  irALaFicha: (declaracionId: string) => Promise<unknown>;
}

/** Con el mes cerrado se creó la declaración y se abre su ficha; con el mes en curso solo se muestra la vista previa. */
async function recibirLaPreparacion(resultado: ResultadoDePreparar, destino: DestinoDeLaPreparacion): Promise<void> {
  if ('vistaPrevia' in resultado) {
    destino.vistaPrevia.value = resultado;
    return;
  }
  destino.vistaPrevia.value = null;
  await destino.alPreparar();
  usarAvisos().exito('Declaración preparada. Revise las cifras y presente.');
  await destino.irALaFicha(resultado.id);
}

/** Elegir el mes y prepararlo; si ese mes ya tiene declaración, lleva a ella. */
function usarPreparacion(declaraciones: () => Declaracion[], alPreparar: () => Promise<void>) {
  const router = useRouter();
  const { enviando, errores, enviar } = usarFormulario();
  const mes = ref(entradaDelMes(mesAnteriorA(fechaDeHoy())));
  const vistaPrevia = ref<VistaPreviaDeDeclaracion | null>(null);
  const irALaFicha = (declaracionId: string) =>
    router.push({ name: 'planilla.declaraciones.ficha', params: { declaracionId } });

  async function preparar(): Promise<void> {
    const primerDia = mesDesdeLaEntrada(mes.value);
    errores.value = primerDia ? {} : { mes: 'Elija el mes que quiere declarar.' };
    if (!primerDia) return;
    const existente = declaraciones().find((d) => d.mes === primerDia && d.estado !== 'anulada');
    if (existente) return void (await irALaFicha(existente.id));
    const caja: { resultado: ResultadoDePreparar | null } = { resultado: null };
    const bien = await enviar(async () => {
      caja.resultado = await apiDeclaraciones.preparar(primerDia);
    });
    if (bien && caja.resultado) await recibirLaPreparacion(caja.resultado, { vistaPrevia, alPreparar, irALaFicha });
  }
  return { mes, vistaPrevia, enviando, errores, preparar };
}

/** La pantalla de la declaración del IGSS: lo pendiente, preparar un mes y las declaraciones ya hechas. */
export function usarDeclaraciones() {
  const lista = usarCarga(
    () => apiDeclaraciones.listar(),
    SIN_DECLARACIONES,
    'No se pudieron cargar las declaraciones.',
  );
  const avisos = usarCarga(() => apiDeclaraciones.avisos(), SIN_AVISOS, 'No se pudieron cargar los avisos.');
  const permisos = usarPermisosDeDeclaraciones(false);
  const recargar = async (): Promise<void> => {
    await Promise.all([lista.cargar(), avisos.cargar()]);
  };
  return {
    declaraciones: lista.datos,
    avisos: avisos.datos,
    cargando: computed(() => lista.cargando.value || avisos.cargando.value),
    puedePreparar: computed(
      () => permisos.preparar && permisos.verMontos && !veSoloUnaParte(avisos.datos.value, lista.datos.value),
    ),
    preparacion: usarPreparacion(() => lista.datos.value, recargar),
  };
}
