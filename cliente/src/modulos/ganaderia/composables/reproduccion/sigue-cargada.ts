import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiReproduccion } from '../../servicios/reproduccion.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { claveNueva } from '../pesos/captura-de-manga';
import { diasEntreFechas, type FilaDePendiente } from './filas-de-pendientes';

/** El diagnóstico «sigue cargada» de hoy, con los días contados desde su último servicio. */
async function anotar(hembraId: string, hoy: string, servicio: string): Promise<void> {
  await apiReproduccion.registrarDiagnostico({
    hembraId,
    fecha: hoy,
    metodo: 'otro',
    resultado: 'prenada',
    diasDeGestacion: diasEntreFechas(servicio, hoy),
    servicioId: null,
    jornadaId: null,
    claveDeCaptura: claveNueva(),
  });
}

/** «No repitió celo»: dice lo que se va a anotar y, si se confirma, deja a la cerda preñada. */
export async function confirmarQueSigueCargada(fila: FilaDePendiente, alCambiar: () => Promise<void>): Promise<void> {
  const avisos = usarAvisos();
  try {
    const { servicios } = await apiReproduccion.deLaHembra(fila.animalId);
    const ultimo = servicios
      .map((s) => s.fecha)
      .sort()
      .at(-1);
    if (!ultimo) return avisos.error(`${fila.rotulo} no tiene un servicio anotado.`);
    const hoy = hoyEnIso();
    const dias = diasEntreFechas(ultimo, hoy);
    const confirmado = await avisos.confirmar({
      titulo: `${fila.rotulo}: sigue cargada`,
      mensaje: `No repitió celo. Se anota hoy como preñada, con ${dias} días de gestación.`,
      textoConfirmar: 'Anotar preñada',
    });
    if (!confirmado) return;
    await anotar(fila.animalId, hoy, ultimo);
    avisos.exito(`${fila.rotulo} quedó como preñada.`);
    await alCambiar();
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo anotar el diagnóstico.');
  }
}
