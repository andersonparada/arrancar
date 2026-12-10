import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { apiOrdenos, type Ordeno, type OrdenoConAvisos, type TurnoDeOrdeno } from '../../servicios/leche.api';
import { claveNueva } from '../pesos/captura-de-manga';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import {
  datosDeOrdeno,
  erroresDeOrdeno,
  ordenoNuevo,
  ordenoParaCorregir,
  queFaltaParaGuardar,
  repartoDeLeche,
  type EdicionDeOrdeno,
} from './edicion-de-ordeno';
import { especiePorOmisionDeOrdeno, especiesDeOrdeno, NOMBRES_DE_TURNO } from './textos-de-leche';
import { usarUnidadDeLeche } from './usar-unidad-de-leche';

/** Después de la mañana, la tarde (y al revés): lo que el operador va a registrar a continuación. */
const SIGUIENTE_TURNO: Record<TurnoDeOrdeno, TurnoDeOrdeno> = { manana: 'tarde', tarde: 'manana', unico: 'unico' };

/** El ordeño que se escribe: nuevo o en corrección, con la clave que hace seguro el reintento con mala señal. */
function usarEdicionDeOrdeno() {
  const { enviando, errores, enviar } = usarFormulario();
  const habilitadas = usarEspeciesHabilitadas();
  const { unidad } = usarUnidadDeLeche();
  const nuevoVacio = () => ordenoNuevo(undefined, undefined, especiePorOmisionDeOrdeno(habilitadas.value));
  const edicion = ref<EdicionDeOrdeno>(nuevoVacio());
  /** La misma clave para todos los intentos de guardar lo mismo: si la señal se cae, no se duplica. */
  const clave = ref(claveNueva());

  /** Vacía el formulario; tras registrar uno, propone el turno que sigue en la misma fecha y especie. */
  function empezarOtro(anterior: EdicionDeOrdeno | null): void {
    edicion.value = anterior
      ? ordenoNuevo(anterior.fecha, SIGUIENTE_TURNO[anterior.turno], anterior.especie)
      : nuevoVacio();
    errores.value = {};
    clave.value = claveNueva();
  }

  const especies = computed(() =>
    especiesDeOrdeno(habilitadas.value, edicion.value.id ? edicion.value.especie : undefined),
  );
  const falta = computed(() => queFaltaParaGuardar(edicion.value, unidad.value));
  const reparto = computed(() => repartoDeLeche(edicion.value));

  return { enviando, errores, enviar, edicion, clave, empezarOtro, especies, falta, reparto, unidad };
}

/** Eliminar un ordeño anotado por error, después de decir cuál es. */
function confirmarEliminacion(ordeno: Ordeno): Promise<boolean> {
  const { mostrar } = usarUnidadDeLeche();
  return usarAvisos().confirmar({
    titulo: 'Eliminar ordeño',
    mensaje:
      `¿Eliminar el ordeño de ${NOMBRES_DE_TURNO[ordeno.turno].toLowerCase()} del ${formatearFecha(ordeno.fecha)} ` +
      `(${mostrar(ordeno.litrosTotales)} y ${ordeno.entregas.length} entrega(s))? ` +
      'Es para uno anotado por error: la leche y sus entregas desaparecen del balance.',
    textoConfirmar: 'Eliminar',
    peligroso: true,
  });
}

type Edicion = ReturnType<typeof usarEdicionDeOrdeno>;

/** Guardar el ordeño: registrarlo o, si es una corrección, cambiarlo. Guarda los avisos que el servidor devuelva. */
function usarGuardadoDeOrdeno(e: Edicion, localidadId: Ref<string | null>, recargar: () => Promise<void>) {
  /** Los avisos del último ordeño guardado: no lo bloquearon, pero el operador debe leerlos. */
  const avisosDelServidor = ref<string[]>([]);

  async function guardar(): Promise<void> {
    const datos = datosDeOrdeno(e.edicion.value, e.unidad.value);
    if (!datos || !localidadId.value) {
      e.errores.value = erroresDeOrdeno(e.edicion.value, e.unidad.value);
      return;
    }
    const { id } = e.edicion.value;
    const nuevo = { ...datos, localidadId: localidadId.value, claveDeCaptura: e.clave.value };
    const guardado = ref<OrdenoConAvisos | null>(null);
    const pedir = async () => {
      guardado.value = await (id ? apiOrdenos.corregir(id, datos) : apiOrdenos.registrar(nuevo));
    };
    if (!(await e.enviar(pedir))) return;
    avisosDelServidor.value = guardado.value?.avisos ?? [];
    usarAvisos().exito(
      id ? 'Ordeño corregido.' : `Ordeño registrado: ${usarUnidadDeLeche().mostrar(datos.litrosTotales)}.`,
    );
    e.empezarOtro(id ? null : e.edicion.value);
    await recargar();
  }

  return { avisosDelServidor, guardar };
}

/** Pasar un ordeño de la lista al formulario para corregirlo, o eliminarlo. */
function usarCorreccionDeOrdeno(e: Edicion, recargar: () => Promise<void>, alCorregir: () => void) {
  function corregir(ordeno: Ordeno): void {
    e.edicion.value = ordenoParaCorregir(ordeno, e.unidad.value);
    e.errores.value = {};
    alCorregir();
  }

  async function eliminar(ordeno: Ordeno): Promise<void> {
    if (!(await confirmarEliminacion(ordeno)) || !(await e.enviar(() => apiOrdenos.eliminar(ordeno.id)))) return;
    usarAvisos().exito('Ordeño eliminado.');
    if (e.edicion.value.id === ordeno.id) e.empezarOtro(null);
    await recargar();
  }

  return { corregir, eliminar };
}

/** Registrar o corregir el ordeño de la finca elegida, y eliminar uno anotado por error. */
export function usarFormularioDeOrdeno(localidadId: Ref<string | null>, recargar: () => Promise<void>) {
  const e = usarEdicionDeOrdeno();
  const guardado = usarGuardadoDeOrdeno(e, localidadId, recargar);
  const correccion = usarCorreccionDeOrdeno(e, recargar, () => (guardado.avisosDelServidor.value = []));
  const { edicion, errores, enviando, especies, falta, reparto } = e;

  return {
    ...{ edicion, errores, enviando, especies, falta, reparto },
    ...guardado,
    ...correccion,
    cancelarCorreccion: () => e.empezarOtro(null),
  };
}
