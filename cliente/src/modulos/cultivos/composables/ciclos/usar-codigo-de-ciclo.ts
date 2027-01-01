import { watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { avisoDeCodigoCambiado, codigoLibre, guardarConCodigoLibre } from '@/modulos/core/utilidades/codigo-propuesto';
import { apiCiclos, type Ciclo, type DatosDeCiclo } from '../../servicios/ciclos.api';
import { baseDelCodigoDeCiclo } from './codigo-de-ciclo';
import type { EdicionDeCiclo } from './edicion-de-ciclo';

/** Los códigos de los ciclos que el operador ve; al editar no hacen falta, porque el código no se cambia. */
const codigosEnUso = (esNuevo: boolean) =>
  usarCarga(
    async () => (esNuevo ? (await apiCiclos.listar()).map(({ codigo }) => codigo) : []),
    [] as string[],
    'No se pudieron revisar los códigos en uso.',
  ).datos;

/** Deja la propuesta en el campo mientras esté vacío o tenga la anterior; lo escrito por la persona no se toca. */
function seguirLaPropuesta(
  edicion: Ref<EdicionDeCiclo>,
  proponer: () => string,
  recordar: (propuesto: string) => void,
): void {
  let anterior = '';
  watch(
    () => proponer(),
    (nuevo) => {
      if (edicion.value.id || (edicion.value.codigo && edicion.value.codigo !== anterior)) return;
      edicion.value.codigo = anterior = nuevo;
      recordar(nuevo);
    },
  );
}

/**
 * Propone el código de un ciclo nuevo mientras el campo esté vacío o tenga lo propuesto, y lo crea sin que quede
 * repetido: si alguien tomó el propuesto antes de guardar, se usa el siguiente y se avisa.
 */
export function usarCodigoDeCiclo(
  edicion: Ref<EdicionDeCiclo>,
  { esNuevo, cultivoNombre }: { esNuevo: boolean; cultivoNombre: () => string | null },
) {
  const usados = codigosEnUso(esNuevo);
  let propuesto = '';
  const proponer = (rechazados: readonly string[] = []) =>
    codigoLibre(baseDelCodigoDeCiclo(cultivoNombre(), edicion.value.fechaDeSiembraPlaneada), [
      ...usados.value,
      ...rechazados,
    ]);
  seguirLaPropuesta(edicion, proponer, (nuevo) => (propuesto = nuevo));

  async function crear(datos: DatosDeCiclo): Promise<Ciclo> {
    const pedido = { escrito: datos.codigo, propuesto, proponer };
    const creado = await guardarConCodigoLibre(pedido, (codigo) => apiCiclos.crear({ ...datos, codigo }));
    const aviso = avisoDeCodigoCambiado(datos.codigo, creado.codigo);
    if (aviso) usarAvisos().info(aviso);
    return creado;
  }

  return { crear };
}
