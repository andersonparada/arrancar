import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type { RespuestaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';
import { usarClaveDeEnvio } from '../novedades/clave-de-envio';
import { personaAEnviar } from '../trabajadores/edicion-de-alta-rapida';
import { nombreDe, type PersonaDelDiaEnEdicion } from './edicion-del-dia';
import { contenidoDelDia, erroresDeLasNuevasDelDia, queImpideGuardar, quienesViajan } from './envio-del-dia';
import { sumaDeLaTarjeta, tituloDeTarjeta } from './textos-del-dia';
import type { EstadoDelDia } from './usar-borrador-del-dia';

export interface ResultadoDelDiaGuardado {
  fecha: string;
  sumas: string[];
  avisos: RespuestaDelDia['avisos'];
}

interface Borrador {
  apagar: () => Promise<void>;
  encender: () => void;
}

/** Antes de dar de alta: si alguien nuevo se parece a alguien registrado, se pregunta (no lo impide). */
async function sigueConDuplicados(personas: PersonaDelDiaEnEdicion[]): Promise<boolean> {
  const nuevas = personas.filter((p) => p.nueva);
  if (!nuevas.length) return true;
  const posibles = await apiDiasDeCuadrilla
    .posiblesDuplicados(nuevas.map((p) => personaAEnviar(p.nueva!)))
    .then((r) => r.posibles)
    .catch(() => []);
  const parecidas = nuevas.filter((_, i) => posibles[i]).map(nombreDe);
  if (!parecidas.length) return true;
  return usarAvisos().confirmar({
    titulo: '¿Es una persona nueva?',
    mensaje: `Ya hay alguien registrado que se parece a ${parecidas.join(', ')}. Si es la misma persona, cancele y búsquela en «Agregar a alguien».`,
    textoConfirmar: 'Es otra persona, guardar',
  });
}

function sumasDe({ dia, formas }: EstadoDelDia): string[] {
  return dia.value.tarjetas
    .filter((t) => t.renglones.length)
    .map((t) => {
      const forma = formas.value.get(t.formaDeLaborId)!;
      return `${tituloDeTarjeta(forma)}: ${sumaDeLaTarjeta(t, forma)}`;
    });
}

async function mandar(estado: EstadoDelDia, claves: ReturnType<typeof usarClaveDeEnvio>) {
  const { cuadrilla, localidadId, fecha } = estado.pantalla.value!;
  const consulta = { cuadrillaId: cuadrilla.id, localidadId, fecha };
  const dia = { ...consulta, ...contenidoDelDia({ dia: estado.dia.value, formas: estado.formas.value }) };
  const respuesta = await apiDiasDeCuadrilla.guardar({ ...dia, claveDeIdempotencia: claves.para(dia) });
  claves.olvidar();
  return { fecha, sumas: sumasDe(estado), avisos: respuesta.avisos };
}

/** Guardado sencillo: una sola petición con su clave, para que repetirla no duplique el día. */
export function usarEnvioDelDia(estado: EstadoDelDia, borrador: Borrador) {
  const { enviando, errores, enviar } = usarFormulario();
  const claves = usarClaveDeEnvio();
  const resultado = ref<ResultadoDelDiaGuardado | null>(null);
  const enviadas = ref<PersonaDelDiaEnEdicion[]>([]);
  const impide = computed(() => queImpideGuardar({ dia: estado.dia.value, formas: estado.formas.value }));
  watch(estado.pantalla, () => ([resultado.value, errores.value] = [null, {}]));

  async function guardar(): Promise<void> {
    if (impide.value || !(await sigueConDuplicados(estado.dia.value.personas))) return;
    enviadas.value = quienesViajan(estado.dia.value);
    await borrador.apagar();
    const bien = await enviar(async () => (resultado.value = await mandar(estado, claves)));
    if (!bien) borrador.encender();
  }

  return {
    enviando,
    impide,
    resultado,
    guardar,
    erroresDeAltas: computed(() => erroresDeLasNuevasDelDia(errores.value, enviadas.value)),
    errores,
  };
}
