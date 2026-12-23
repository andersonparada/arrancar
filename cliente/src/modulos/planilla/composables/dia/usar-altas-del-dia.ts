import { ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { alDejarDeEscribir } from '@/modulos/core/composables/al-dejar-de-escribir';
import { apiDiasDeCuadrilla } from '../../servicios/dias-de-cuadrilla.api';
import type * as tipos from '../../servicios/dias-de-cuadrilla.tipos';
import type { PersonaFueraDeLaFecha } from '../../servicios/jornadas.api';
import { usarGeografiaDeLaLista } from '../trabajadores/usar-geografia-de-la-lista';
import { agregarNueva, agregarPersona, type DiaEnEdicion, type Vecindad } from './edicion-del-dia';

interface Contexto {
  consulta: Ref<tipos.ConsultaDelDia | null>;
  dia: Ref<DiaEnEdicion>;
  vecindad: () => Vecindad;
}

/** Buscar por nombre o código a quien no salió en la propuesta. */
function usarBusqueda({ consulta }: Contexto, puedeDarDeAlta: boolean) {
  const buscar = ref('');
  const halladas = ref<tipos.PersonaDeLaPantalla[] | null>(null);
  const fuera = ref<PersonaFueraDeLaFecha[]>([]);
  alDejarDeEscribir(buscar, async () => {
    const texto = buscar.value.trim();
    const actual = consulta.value;
    const vale = texto.length >= 2 && actual;
    halladas.value = vale ? await apiDiasDeCuadrilla.personas(actual, texto).catch(() => []) : null;
    fuera.value =
      vale && puedeDarDeAlta ? await apiDiasDeCuadrilla.personasFuera(actual.fecha, texto).catch(() => []) : [];
  });
  const limpiar = () => {
    buscar.value = '';
    halladas.value = null;
    fuera.value = [];
  };
  return { buscar, halladas, fuera, limpiar };
}

function usarDatosParaAltas({ consulta }: Contexto, puede: boolean) {
  const datos = ref<tipos.DatosParaAltasDelDia | null>(null);
  async function recargar(): Promise<void> {
    const actual = consulta.value;
    datos.value = puede && actual ? await apiDiasDeCuadrilla.datosParaAltas(actual).catch(() => null) : null;
  }
  watch(() => JSON.stringify(consulta.value), recargar, { immediate: true });
  return { datos, recargar };
}

/** Agregar a alguien: quien ya existe, o darlo de alta al guardar si se tiene el permiso. */
export function usarAltasDelDia(contexto: Contexto) {
  const puedeDarDeAlta = usarSesion().puede('planilla.trabajadores.crear');
  const busqueda = usarBusqueda(contexto, puedeDarDeAlta);
  const { dia } = contexto;

  return {
    ...busqueda,
    ...usarDatosParaAltas(contexto, puedeDarDeAlta),
    puedeDarDeAlta,
    geografia: usarGeografiaDeLaLista(() => dia.value.personas.flatMap((p) => (p.nueva ? [p.nueva] : []))),
    agregar(persona: tipos.PersonaDeLaPantalla): void {
      agregarPersona(dia.value, persona);
      busqueda.limpiar();
    },
    darDeAlta(): void {
      const horasDeJornada = dia.value.personas[0]?.horasDeJornada ?? 8;
      agregarNueva(dia.value, {
        nombres: busqueda.buscar.value.trim(),
        vecindad: contexto.vecindad(),
        horasDeJornada,
      });
      busqueda.limpiar();
    },
  };
}
