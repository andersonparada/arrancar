import { computed, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiBajas, type Baja } from '../../servicios/bajas.api';
import { apiVentas, type Venta } from '../../servicios/ventas.api';
import { usarDocumentosDeRespaldo } from './usar-documentos-de-respaldo';
import { usarLigaDeVenta } from './usar-liga-de-venta';

const SIN_VENTAS: Venta[] = [];
const SIN_BAJAS: Baja[] = [];

/** Las ventas vigentes sin documento que quien mira puede ver; sin el permiso, la lista queda vacía. */
function usarVentasSinDocumento() {
  const sesion = usarSesion();
  return usarCarga(
    () =>
      sesion.puede('ganaderia.ventas.ver')
        ? apiVentas.listar({ estado: 'vigente', sinDocumento: true })
        : Promise.resolve(SIN_VENTAS),
    SIN_VENTAS,
    'No se pudieron cargar las ventas sin documento.',
  );
}

/** Las bajas vigentes sin el papel que las respalda que quien mira puede ver; sin el permiso, la lista queda vacía. */
function usarBajasSinSoporte() {
  const sesion = usarSesion();
  return usarCarga(
    () =>
      sesion.puede('ganaderia.bajas.ver')
        ? apiBajas.listar({ estado: 'vigente', sinSoporte: true })
        : Promise.resolve(SIN_BAJAS),
    SIN_BAJAS,
    'No se pudieron cargar las bajas sin soporte.',
  );
}

/**
 * Lo que las ventas y las bajas dejan pendiente: ventas sin documento (la ley lo exige al entregar el ganado; en rojo
 * pasado el plazo) y bajas sin el papel que las respalda. Cada fila se resuelve en el mismo lugar: ligar el documento o
 * agregar el papel. Las listas las arma el servidor; aquí solo se piden y se muestran.
 */
export function usarPendientesDeSalidas() {
  const ventas = usarVentasSinDocumento();
  const bajas = usarBajasSinSoporte();
  const bajaElegida = ref('');
  const papel = usarDocumentosDeRespaldo('baja', () => bajaElegida.value, bajas.cargar);

  /** Abre la ventana del papel para la baja de la fila. */
  function agregarPapel(baja: Baja): void {
    bajaElegida.value = baja.id;
    papel.abrir();
  }

  return {
    ventasSinDocumento: ventas.datos,
    bajasSinSoporte: bajas.datos,
    cargando: computed(() => ventas.cargando.value || bajas.cargando.value),
    liga: usarLigaDeVenta(ventas.cargar),
    papel,
    agregarPapel,
  };
}
