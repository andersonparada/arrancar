import { computed, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCiclos, type Ciclo, type DatosDeCiclo } from '../../servicios/ciclos.api';
import { opcionesDeCultivos } from '../plantaciones/edicion-de-plantacion';
import {
  opcionesDeCiclosPrincipales,
  opcionesDeDestinos,
  opcionesDeLocalidades,
  opcionesDePlantaciones,
  opcionesDeVariedades,
} from '../siembra/opciones-de-siembra';
import { usarReferenciasDeCiclo } from '../siembra/usar-referencias-de-siembra';
import { usarAjustesDeSuperficie } from '../superficie/usar-ajustes-de-superficie';
import { modoDelDestino } from './campo-de-destino';
import { usarCodigoDeCiclo } from './usar-codigo-de-ciclo';
import {
  cambioDeCiclo,
  claseParaElCultivo,
  datosDeCiclo,
  edicionDeCiclo,
  edicionNuevaDeCiclo,
  nombreSugerido,
  type EdicionDeCiclo,
} from './edicion-de-ciclo';

const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor ? valor : null);

/** Cuando cambia la localidad o el cultivo, lo que dependía de ellos ya no vale: se quita para que se vuelva a elegir. */
function limpiarLoDependiente(edicion: Ref<EdicionDeCiclo>): void {
  watch(
    () => [edicion.value.cultivoId, edicion.value.localidadId],
    ([cultivo, localidad], [cultivoAntes, localidadAntes]) => {
      if (cultivoAntes && cultivo !== cultivoAntes) {
        [edicion.value.variedadId, edicion.value.plantacionId] = [null, null];
      }
      if (!localidadAntes || localidad === localidadAntes) return;
      edicion.value.parcelas.forEach((renglon) => (renglon.parcelaId = null));
      [edicion.value.plantacionId, edicion.value.asociadoACicloId] = [null, null];
    },
  );
}

/** Mientras el nombre esté vacío o sea el que se propuso, lo propuesto sigue al cultivo y al año de la siembra. */
function proponerElNombre(edicion: Ref<EdicionDeCiclo>, cultivoNombre: () => string | null): void {
  let propuesto = '';
  watch(
    () => nombreSugerido(cultivoNombre(), edicion.value.fechaDeSiembraPlaneada),
    (nuevo) => {
      if (edicion.value.id || (edicion.value.nombre && edicion.value.nombre !== propuesto)) return;
      edicion.value.nombre = propuesto = nuevo;
    },
  );
}

/** Guarda lo escrito: crea o actualiza según haya o no id, avisa y reparte los errores del servidor por campo. */
function usarGuardadoDeCiclo(
  cicloId: string | null,
  edicion: Ref<EdicionDeCiclo>,
  crear: (datos: DatosDeCiclo) => Promise<Ciclo>,
) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  /** @returns El ciclo guardado, o `null` si el servidor no lo aceptó. */
  async function guardar(): Promise<Ciclo | null> {
    let guardado: Ciclo | null = null;
    const aceptado = await enviar(async () => {
      guardado = cicloId
        ? await apiCiclos.actualizar(cicloId, cambioDeCiclo(edicion.value))
        : await crear(datosDeCiclo(edicion.value));
    });
    if (aceptado) avisos.exito(cicloId ? 'Ciclo actualizado.' : 'Ciclo registrado.');
    return guardado;
  }

  return { enviando, errores, guardar };
}

/** El «Destino» y las clases según el cultivo, y la «Campaña» según haya una plantación en producción. */
function usarLoCondicionado(edicion: Ref<EdicionDeCiclo>, referencias: ReturnType<typeof usarReferenciasDeCiclo>) {
  const modoDestino = computed(() => {
    const cultivo = referencias.cultivos.value.find(({ id }) => id === edicion.value.cultivoId);
    return modoDelDestino(cultivo, referencias.catalogos.value.cultivosConDestino);
  });
  const conCampana = computed(() => referencias.plantaciones.value.some(({ estado }) => estado === 'en_produccion'));
  watch(conCampana, (hay) => {
    if (!hay && !edicion.value.id && edicion.value.clase === 'campana') edicion.value.clase = null;
  });
  const clasesAdmitidas = computed(
    () => referencias.cultivos.value.find(({ id }) => id === edicion.value.cultivoId)?.clasesDeCiclo ?? null,
  );
  watch(clasesAdmitidas, (admitidas) => {
    if (!edicion.value.id) edicion.value.clase = claseParaElCultivo(edicion.value.clase, admitidas);
  });
  return { modoDestino, conCampana, clasesAdmitidas };
}

/** Los nombres de los campos fijos al editar. */
const nombresDe = (
  { localidadId }: EdicionDeCiclo,
  localidades: { id: string; nombre: string }[],
  cultivo: string | null,
) => ({ localidad: localidades.find(({ id }) => id === localidadId)?.nombre ?? '', cultivo: cultivo ?? '' });

/** Lo que se ofrece en los selectores y los nombres que se ven cuando el registro ya existe (campos fijos). */
function usarOpciones(edicion: Ref<EdicionDeCiclo>) {
  const eleccion = computed(() => ({ localidadId: edicion.value.localidadId, cultivoId: edicion.value.cultivoId }));
  const referencias = usarReferenciasDeCiclo(eleccion);
  limpiarLoDependiente(edicion);
  const cultivoNombre = () =>
    referencias.cultivos.value.find(({ id }) => id === edicion.value.cultivoId)?.nombre ?? null;
  proponerElNombre(edicion, cultivoNombre);

  const opciones = computed(() => ({
    localidades: opcionesDeLocalidades(referencias.localidades.value),
    cultivos: opcionesDeCultivos(referencias.cultivos.value.filter(({ activo }) => activo)),
    variedades: opcionesDeVariedades(referencias.variedades.value, edicion.value.variedadId),
    destinos: opcionesDeDestinos(referencias.destinos.value, edicion.value.destinoId),
    plantaciones: opcionesDePlantaciones(referencias.plantaciones.value),
    principales: opcionesDeCiclosPrincipales(referencias.ciclos.value, edicion.value.id),
  }));
  const nombres = computed(() => nombresDe(edicion.value, referencias.localidades.value, cultivoNombre()));
  return {
    opciones,
    nombres,
    cultivoNombre,
    parcelas: referencias.parcelas,
    ...usarLoCondicionado(edicion, referencias),
  };
}

/** Registrar un ciclo o editarlo en página completa; sin id es nuevo y puede venir con la localidad de la dirección. */
export function usarFormularioDeCiclo(cicloId: string | null) {
  const { query } = useRoute();
  const { ajustes } = usarAjustesDeSuperficie();
  const inicial = edicionNuevaDeCiclo(ajustes.value, { localidadId: texto(query.localidad) });
  const { datos: edicion, cargando } = usarCarga<EdicionDeCiclo>(
    async () => (cicloId ? edicionDeCiclo(await apiCiclos.obtener(cicloId), ajustes.value) : inicial),
    inicial,
    'No se pudo cargar el ciclo.',
  );
  const opciones = usarOpciones(edicion);
  const { crear } = usarCodigoDeCiclo(edicion, { esNuevo: !cicloId, cultivoNombre: opciones.cultivoNombre });
  return { edicion, cargando, ajustes, ...usarGuardadoDeCiclo(cicloId, edicion, crear), ...opciones };
}
