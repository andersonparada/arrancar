import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiAnimales } from '../../servicios/animales.api';
import { apiCamadas, type CamadaRegistrada } from '../../servicios/camadas.api';
import { apiLotes, type Lote, type LoteEnLista } from '../../servicios/lotes.api';
import { apiReproduccion } from '../../servicios/reproduccion.api';
import { usarUnidadDePeso } from '../animales/usar-unidad-de-peso';
import { proponerCategoriaDeLaMadre } from './categoria-de-la-madre';
import { camadaCerrada, camadaNueva, datosDeCamada, type EdicionDeCamada } from './edicion-de-camada';
import type { HembraElegida } from './edicion-de-servicio';
import { loteUnico, lotesParaLaCamada } from './lotes-de-camada';
import { usarVentanaDeEvento } from './usar-ventana-de-evento';

/** La finca y el dueño de la cerda, sus servicios y los lotes que pueden recibir a los lechones. */
async function traerContexto(edicion: Ref<EdicionDeCamada>): Promise<void> {
  const madreId = edicion.value.madre!.id;
  const [ficha, historia, abiertos] = await Promise.all([
    apiAnimales.obtener(madreId),
    apiReproduccion.deLaHembra(madreId),
    apiLotes.listar({ estado: 'abierto' }),
  ]);
  if (edicion.value.madre?.id !== madreId) return;
  const vigente = ficha.propiedades.find((periodo) => periodo.hasta === null);
  const cerda = {
    localidadId: ficha.localidadId,
    fincaNombre: ficha.localidadNombre,
    propiedad: ficha.propiedad,
    propietarioId: vigente?.propietarioId ?? null,
    propietario: vigente?.propietario ?? ficha.propietario,
    porcentajePropio: ficha.porcentajePropio,
  };
  const lotes = lotesParaLaCamada(cerda, abiertos);
  Object.assign(edicion.value, { cerda, lotes, loteId: edicion.value.loteId ?? loteUnico(lotes), historia });
}

async function alRegistrarLaCamada({ parto, avisos, categoriaPropuestaDeLaMadre }: CamadaRegistrada): Promise<void> {
  const { exito, error } = usarAvisos();
  const vivos = parto.criasVivas === 1 ? '1 lechón vivo' : `${parto.criasVivas} lechones vivos`;
  exito(`Parto anotado: ${vivos}.`);
  avisos.forEach((aviso) => error(aviso.mensaje));
  if (categoriaPropuestaDeLaMadre) {
    await proponerCategoriaDeLaMadre(parto.madreId, parto.fecha, categoriaPropuestaDeLaMadre);
  }
}

/** El lote recién creado queda elegido sin perder lo escrito. */
function ponerLoteNuevo(edicion: Ref<EdicionDeCamada>, lote: Lote): void {
  const nuevo: LoteEnLista = { ...lote, avance: null };
  edicion.value.lotes = [...edicion.value.lotes, nuevo];
  edicion.value.loteId = lote.id;
}

/** La ventana del parto de una cerda: nacidos vivos y el lote; lo demás, en «Más». */
export function usarVentanaDeCamada(alCambiar: () => Promise<void> | void) {
  const unidad = usarUnidadDePeso();
  const ventana = usarVentanaDeEvento({
    cerrada: camadaCerrada,
    preparar: (edicion, clave) => datosDeCamada(edicion, { clave, unidad: unidad.unidad.value }),
    enviar: (datos) => apiCamadas.registrarParto(datos),
    alGuardar: async (respuesta) => {
      await alRegistrarLaCamada(respuesta);
      await alCambiar();
    },
  });

  async function abrir(madre: HembraElegida): Promise<void> {
    ventana.abrir(camadaNueva(madre));
    try {
      await traerContexto(ventana.edicion);
    } catch (fallo) {
      usarAvisos().error(fallo instanceof Error ? fallo.message : 'No se pudieron traer los datos de la cerda.');
    }
  }

  const elegirLoteNuevo = (lote: Lote) => ponerLoteNuevo(ventana.edicion, lote);
  return { ...ventana, abrir, elegirLoteNuevo, unidad: unidad.unidad };
}
