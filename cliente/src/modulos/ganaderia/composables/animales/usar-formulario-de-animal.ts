import { conRasgo } from '../especies';
import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAnimales, type AltaDeAnimal, type FichaDeAnimal } from '../../servicios/animales.api';
import { errorDePotrero } from '../potreros/potrero-obligatorio';
import { usarPotreroObligatorio } from '../potreros/usar-potrero-obligatorio';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import {
  datosDeAlta,
  datosDeAnimal,
  edicionDe,
  edicionDeAlta,
  edicionParaOtro,
  type EdicionDeAnimal,
} from './edicion-de-animal';
import type { CatalogosParaAnimal } from './tipos-del-formulario';

type Envio = ReturnType<typeof usarFormulario>['enviar'];

/** Las listas para elegir del formulario; solo se piden si el usuario puede crear o corregir animales. */
function usarListasDelFormulario() {
  const listas = usarCatalogos(['ganaderia.animales.crear', 'ganaderia.animales.editar']);
  return computed<CatalogosParaAnimal>(() => ({
    fincas: listas.fincas.value,
    terceros: listas.terceros.value,
    fierros: listas.fierros.value,
    potreros: listas.potreros.value,
    razas: listas.razas.value,
  }));
}

/** Dice lo que el servidor avisó al dar de alta (un DIIO que ya existió, un potrero que no es de pastoreo). */
function avisarDelAlta(alta: AltaDeAnimal): void {
  const avisos = usarAvisos();
  avisos.exito('Animal registrado.');
  for (const aviso of alta.avisos) avisos.info(aviso.mensaje);
}

/** Da de alta lo escrito; con `seguirConOtro` deja el formulario listo para el siguiente animal de la tanda. */
async function darDeAlta(edicion: Ref<EdicionDeAnimal>, enviar: Envio, seguirConOtro: boolean): Promise<string | null> {
  let alta: AltaDeAnimal | null = null;
  const bien = await enviar(async () => {
    alta = await apiAnimales.crear(datosDeAlta(edicion.value));
  });
  if (!bien || !alta) return null;
  avisarDelAlta(alta);
  if (seguirConOtro) edicion.value = edicionParaOtro(edicion.value);
  return (alta as AltaDeAnimal).animal.id;
}

/** Trae el animal que se va a corregir y deja sus datos en el formulario; sin `animalId` no hay nada que traer. */
function usarAnimalACorregir(animalId: string | null, edicion: Ref<EdicionDeAnimal>) {
  const { datos: ficha, cargando } = usarCarga<FichaDeAnimal | null>(
    async () => {
      const cargada = animalId ? await apiAnimales.obtener(animalId) : null;
      if (cargada) edicion.value = edicionDe(cargada);
      return cargada;
    },
    null,
    'No se pudo cargar el animal.',
  );
  return { ficha, cargando };
}

/** Revisa el potrero antes de enviar un alta: marca el campo y avisa (el botón queda lejos del campo en el celular). */
function usarRevisionDePotrero(edicion: Ref<EdicionDeAnimal>, errores: Ref<Record<string, string>>) {
  const obligatorio = usarPotreroObligatorio();
  return (): boolean => {
    const falta = errorDePotrero(obligatorio.value, edicion.value.parcelaId);
    if (!falta) return true;
    errores.value = { parcelaId: falta };
    usarAvisos().error(falta);
    return false;
  };
}

/** Alta y corrección de un animal en página completa; sin `animalId` es un animal nuevo. */
export function usarFormularioDeAnimal(animalId: string | null) {
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAnimal>(edicionDeAlta(conRasgo(usarEspeciesHabilitadas().value, 'porAnimal')[0]));
  const { ficha, cargando } = usarAnimalACorregir(animalId, edicion);
  const hayPotrero = usarRevisionDePotrero(edicion, errores);

  /** Guarda lo escrito y devuelve el id del animal, o `null` si el servidor lo rechazó (los errores quedan en los campos). */
  async function guardar(seguirConOtro = false): Promise<string | null> {
    if (!animalId) return hayPotrero() ? darDeAlta(edicion, enviar, seguirConOtro) : null;
    const bien = await enviar(() => apiAnimales.actualizar(animalId, datosDeAnimal(edicion.value)));
    if (bien) usarAvisos().exito('Animal actualizado.');
    return bien ? animalId : null;
  }

  return {
    edicion,
    ficha,
    cargando,
    enviando,
    errores,
    guardar,
    catalogos: usarListasDelFormulario(),
    esNuevo: !animalId,
  };
}
