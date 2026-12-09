import { watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiLotes, type Lote } from '../../servicios/lotes.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import {
  datosDeEdicionDeLote,
  datosDeLote,
  edicionDeLote,
  edicionDeLoteNuevo,
  type EdicionDeLote,
} from './edicion-de-lote';

const guardarLote = (edicion: EdicionDeLote) =>
  edicion.id ? apiLotes.actualizar(edicion.id, datosDeEdicionDeLote(edicion)) : apiLotes.crear(datosDeLote(edicion));

/** Registrar un lote o corregirlo en página completa; sin id es nuevo. */
export function usarFormularioDeLote(loteId: string | null) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const habilitadas = usarEspeciesHabilitadas();
  const catalogos = usarCatalogos(['ganaderia.lotes.crear', 'ganaderia.lotes.editar']);
  const { datos: edicion, cargando } = usarCarga(
    async () => (loteId ? edicionDeLote(await apiLotes.obtener(loteId)) : edicionDeLoteNuevo(habilitadas.value[0])),
    edicionDeLoteNuevo(habilitadas.value[0]),
    'No se pudo cargar el lote.',
  );

  // Con una sola finca no hay nada que elegir: queda puesta.
  watch(catalogos.fincas, (fincas) => {
    const unica = fincas.filter((finca) => finca.valor !== null);
    if (!loteId && unica.length === 1 && !edicion.value.localidadId) edicion.value.localidadId = unica[0]!.valor;
  });

  /** @returns El lote guardado, o `null` si el servidor no lo aceptó. */
  async function guardar(): Promise<Lote | null> {
    let guardado: Lote | null = null;
    const aceptado = await enviar(async () => {
      guardado = await guardarLote(edicion.value);
    });
    if (aceptado) avisos.exito(loteId ? 'Lote actualizado.' : 'Lote registrado.');
    return guardado;
  }

  return { edicion, cargando, enviando, errores, guardar, fincas: catalogos.fincas, habilitadas };
}
