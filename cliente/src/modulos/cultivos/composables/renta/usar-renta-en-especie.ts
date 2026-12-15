import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAsignaciones, type Asignacion } from '../../servicios/asignaciones.api';
import { apiArticulosParaProductos, type ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import { apiContratosParaRenta, type ContratoParaRenta } from '../../servicios/contratos-en-especie.api';
import { resumenDeContrato } from './detalles-de-renta';
import { esEnEspecie, mesesPendientes } from './meses-de-renta';
import { hoyLocal } from './opciones-de-renta';
import { usarDevengoDeRenta } from './usar-devengo-de-renta';

const SIN_CONTRATOS: ContratoParaRenta[] = [];
const SIN_ASIGNACIONES: Asignacion[] = [];
const SIN_ARTICULOS: ArticuloParaProducto[] = [];

/** Lo que trae la pantalla al abrirse: los contratos, lo ya devengado y los artículos para elegir. */
function usarCargasDeRenta() {
  const contratos = usarCarga(
    () => apiContratosParaRenta.recibidos(),
    SIN_CONTRATOS,
    'No se pudieron cargar los contratos.',
  );
  const asignaciones = usarCarga(
    () => apiAsignaciones.listar(),
    SIN_ASIGNACIONES,
    'No se pudieron cargar las rentas ya devengadas.',
  );
  const articulos = usarCarga(
    () => apiArticulosParaProductos.listar(),
    SIN_ARTICULOS,
    'No se pudieron cargar los artículos.',
  );
  return { contratos, asignaciones, articulos };
}

/** La pantalla Renta en especie: los contratos que se pagan en especie, sus meses pendientes y la ventana de devengar. */
export function usarRentaEnEspecie() {
  const { contratos, asignaciones, articulos } = usarCargasDeRenta();
  const rentas = computed(() => asignaciones.datos.value.filter((a) => a.origen === 'renta_en_especie'));
  const devengo = usarDevengoDeRenta({
    rentas,
    articulos: articulos.datos,
    recargar: asignaciones.cargar,
  });

  const tarjetas = computed(() =>
    contratos.datos.value
      .filter(esEnEspecie)
      .sort((a, b) => a.anioDeNumero - b.anioDeNumero || a.numero - b.numero)
      .map((contrato) => ({
        contrato,
        detalles: resumenDeContrato(contrato, rentas.value),
        pendientes: mesesPendientes(contrato, rentas.value, hoyLocal()),
      }))
      .filter(({ contrato, pendientes }) => contrato.estado === 'vigente' || pendientes.length > 0),
  );
  const cargando = computed(() => contratos.cargando.value || asignaciones.cargando.value);
  const fallo = computed(() => contratos.fallo.value || asignaciones.fallo.value);
  const recargar = async () => void (await Promise.all([contratos.cargar(), asignaciones.cargar()]));
  return { tarjetas, cargando, fallo, devengo, recargar };
}
