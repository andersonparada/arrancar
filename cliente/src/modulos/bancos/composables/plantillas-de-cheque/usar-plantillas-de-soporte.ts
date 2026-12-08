import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPlantillasDeCheque } from '../../servicios/plantillas-de-cheque.api';
import type { PlantillaDeSoporte } from '../../servicios/tipos-de-plantillas-de-soporte';
import { baseCerrada, datosDeBase, erroresDeBase, type EdicionDeBase } from './edicion-de-version';
import { ordenarBases } from './historia-de-plantillas';
import { usarCambioDeEstadoDePlantilla } from './usar-cambio-de-estado-de-plantilla';

type Envio = ReturnType<typeof usarFormulario>;

/** Revisa lo escrito y crea la base; devuelve su clave, o `null` si algo falta o el servidor la rechazó. */
async function crearBase(edicion: EdicionDeBase, { errores, enviar }: Envio): Promise<string | null> {
  const datos = datosDeBase(edicion);
  errores.value = erroresDeBase(edicion);
  if (!datos || Object.keys(errores.value).length > 0) return null;
  return (await enviar(() => apiPlantillasDeCheque.crear(datos))) ? datos.clave : null;
}

/** Crear una base nueva copiando otra: soporte ajusta sus medidas después, publicando una versión. */
function usarBaseNueva(alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const router = useRouter();
  const envio = usarFormulario();
  const edicion = ref<EdicionDeBase>(baseCerrada());

  async function guardar(): Promise<void> {
    const clave = await crearBase(edicion.value, envio);
    if (!clave) return;
    avisos.exito('Base creada. Abra su historia para ajustar las medidas.');
    edicion.value.abierta = false;
    await alTerminar();
    await router.push({ name: 'plataforma-plantillas-de-cheque.historia', params: { clave } });
  }

  const abrir = (): void => {
    edicion.value = { ...baseCerrada(), abierta: true };
    envio.errores.value = {};
  };
  const cerrar = (): void => {
    edicion.value.abierta = false;
  };

  return { edicion, enviando: envio.enviando, errores: envio.errores, abrir, guardar, cerrar };
}

/** Soporte → Plantillas de cheque: las bases de la instalación con su versión vigente y cuánto se usan. */
export function usarPlantillasDeSoporte() {
  const { datos, cargando, cargar } = usarCarga(
    () => apiPlantillasDeCheque.listar(),
    [] as PlantillaDeSoporte[],
    'No se pudieron cargar las plantillas de cheque.',
  );
  const bases = computed(() => ordenarBases(datos.value));
  const estado = usarCambioDeEstadoDePlantilla(cargar);
  const nueva = usarBaseNueva(cargar);
  return { bases, cargando, estado, nueva };
}
