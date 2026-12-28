import { watch, type Ref } from 'vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { UnidadDePeso } from '../animales/conversion-de-peso';
import { apiLotes, type Lote } from '../../servicios/lotes.api';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import {
  datosDeEdicionDeLote,
  datosDeLote,
  edicionDeLote,
  edicionDeLoteNuevo,
  problemasDeManejo,
  type EdicionDeLote,
} from './edicion-de-lote';

const guardarLote = (edicion: EdicionDeLote, unidad: UnidadDePeso) =>
  edicion.id
    ? apiLotes.actualizar(edicion.id, datosDeEdicionDeLote(edicion, unidad))
    : apiLotes.crear(datosDeLote(edicion, unidad));

/** Con una sola finca no hay nada que elegir: queda puesta en el lote nuevo. */
function ponerLaFincaUnica(fincas: Ref<OpcionDeRegistro[]>, edicion: Ref<EdicionDeLote>, esNuevo: boolean): void {
  watch(fincas, (opciones) => {
    const unica = opciones.filter((finca) => finca.valor !== null);
    if (esNuevo && unica.length === 1 && !edicion.value.localidadId) edicion.value.localidadId = unica[0]!.valor;
  });
}

/** Guarda y avisa; `guardar` devuelve el lote, o `null` si el servidor no lo aceptó. */
function usarGuardadoDeLote(edicion: Ref<EdicionDeLote>, unidad: Ref<UnidadDePeso>, loteId: string | null) {
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<Lote | null> {
    const problemas = problemasDeManejo(edicion.value);
    if (Object.keys(problemas).length > 0) {
      errores.value = problemas;
      return null;
    }
    let guardado: Lote | null = null;
    const aceptado = await enviar(async () => {
      guardado = await guardarLote(edicion.value, unidad.value);
    });
    if (aceptado) usarAvisos().exito(loteId ? 'Lote actualizado.' : 'Lote registrado.');
    return guardado;
  }

  return { enviando, errores, guardar };
}

/** Registrar un lote o corregirlo; sin id es nuevo, y `inicial` es lo que ya viene puesto. */
export function usarFormularioDeLote(loteId: string | null, inicial: Partial<EdicionDeLote> = {}) {
  const { unidad } = usarUnidadDePeso();
  const habilitadas = usarEspeciesHabilitadas();
  const catalogos = usarCatalogos(['ganaderia.lotes.crear', 'ganaderia.lotes.editar']);
  const nuevo = () => ({ ...edicionDeLoteNuevo(habilitadas.value[0]), ...inicial });
  const { datos: edicion, cargando } = usarCarga(
    async () => (loteId ? edicionDeLote(await apiLotes.obtener(loteId), unidad.value) : nuevo()),
    nuevo(),
    'No se pudo cargar el lote.',
  );

  ponerLaFincaUnica(catalogos.fincas, edicion, loteId === null);
  const envio = usarGuardadoDeLote(edicion, unidad, loteId);

  return {
    edicion,
    cargando,
    ...envio,
    unidad,
    fincas: catalogos.fincas,
    terceros: catalogos.terceros,
    instalaciones: catalogos.instalaciones,
    habilitadas,
  };
}
