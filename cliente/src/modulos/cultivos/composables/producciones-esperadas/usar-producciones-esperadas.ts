import { computed, ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarAjustesDeSuperficie } from '../superficie/usar-ajustes-de-superficie';
import type { Ciclo } from '../../servicios/ciclos.api';
import { apiProduccionesEsperadas, type ProduccionEsperada } from '../../servicios/producciones-esperadas.api';
import { apiProductosDeCultivo, type ProductoDeCultivo } from '../../servicios/productos-de-cultivo.api';
import { areaSembradaTotal, equivalenciaPorSuperficie } from './equivalencia-por-superficie';
import {
  coproductosDelCiclo,
  datosDeProducciones,
  faltaParaGuardar,
  filasDeProduccion,
  hayCambios,
  type FilaDeProduccion,
} from './edicion-de-produccion-esperada';

const SIN_PRODUCCIONES: ProduccionEsperada[] = [];
const SIN_PRODUCTOS: ProductoDeCultivo[] = [];

/** Lo guardado del ciclo, los productos de su cultivo y las filas que se editan a partir de ambos. */
function usarFilas(cicloId: string, ciclo: Ciclo) {
  const puedeVerCultivos = usarSesion().puede('cultivos.cultivos.ver');
  const guardadas = usarCarga(
    () => apiProduccionesEsperadas.listar(cicloId),
    SIN_PRODUCCIONES,
    'No se pudo cargar la producción esperada.',
  );
  const productos = usarCarga(
    () => (puedeVerCultivos ? apiProductosDeCultivo.listar(ciclo.cultivoId) : Promise.resolve(SIN_PRODUCTOS)),
    SIN_PRODUCTOS,
    'No se pudieron cargar los productos del cultivo.',
  );
  const filas = ref<FilaDeProduccion[]>([]);
  const coproductos = () => coproductosDelCiclo(productos.datos.value, ciclo.destinoId);
  const armar = () => (filas.value = filasDeProduccion(coproductos(), guardadas.datos.value));
  watch([guardadas.datos, productos.datos], armar, { immediate: true });
  return {
    filas,
    guardadas,
    armar,
    cargando: computed(() => guardadas.cargando.value || productos.cargando.value),
  };
}

/** Guardar la lista completa: revisa lo escrito, la manda, avisa y vuelve a pedir lo guardado. */
function usarGuardado(cicloId: string, listas: ReturnType<typeof usarFilas>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<void> {
    const falta = faltaParaGuardar(listas.filas.value);
    if (falta) {
      errores.value = { general: falta };
      return;
    }
    if (!(await enviar(() => apiProduccionesEsperadas.guardar(cicloId, datosDeProducciones(listas.filas.value)))))
      return;
    avisos.exito('Producción esperada guardada.');
    await listas.guardadas.cargar();
  }

  return { enviando, errores, guardar };
}

/**
 * La producción esperada por coproducto del ciclo: una fila por coproducto con su cantidad (en la unidad base de su
 * artículo), guardar la lista completa y el Excel. Sin permiso para ver los cultivos solo se ve lo ya guardado.
 */
export function usarProduccionesEsperadas(cicloId: string, ciclo: Ciclo) {
  const listas = usarFilas(cicloId, ciclo);
  const { ajustes } = usarAjustesDeSuperficie();
  const area = areaSembradaTotal(ciclo.parcelas.map(({ areaSembradaM2 }) => areaSembradaM2));
  return {
    filas: listas.filas,
    /** «≈ X por mz en N mz sembradas» de lo escrito en una fila (solo lectura); vacío si no hay cantidad o área. */
    equivalenciaDe: (fila: FilaDeProduccion) =>
      equivalenciaPorSuperficie({ cantidad: fila.cantidad, unidad: fila.unidad }, area, ajustes.value),
    cargando: listas.cargando,
    hayCambios: computed(() => hayCambios(listas.filas.value, listas.guardadas.datos.value)),
    deshacer: listas.armar,
    ...usarGuardado(cicloId, listas),
    intercambio: usarIntercambio(apiProduccionesEsperadas.intercambioDe(cicloId), listas.guardadas.cargar),
  };
}
