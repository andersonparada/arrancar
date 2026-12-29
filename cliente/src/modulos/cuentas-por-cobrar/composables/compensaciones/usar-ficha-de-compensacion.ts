import { computed, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarSubidaDeDocumento } from '@/modulos/core/composables/usar-subida-de-documento';
import { apiCompensaciones, type CompensacionConDetalle } from '../../servicios/compensaciones.api';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import {
  anulacionNueva,
  erroresDeAnulacion,
  solicitudDeAnulacion,
  type EdicionDeAnulacion,
} from './fichas-de-compensacion';
import { usarPermisosDeCompensaciones } from './usar-permisos-de-compensaciones';

function usarAnular(id: () => string, alTerminar: () => Promise<unknown>) {
  return usarVentanaDeAccion<EdicionDeAnulacion, CompensacionConDetalle>({
    inicial: anulacionNueva,
    validar: erroresDeAnulacion,
    enviar: async (edicion) => {
      const anulada = await apiCompensaciones.anular(id(), solicitudDeAnulacion(edicion));
      anulada.avisos.forEach((aviso) => usarAvisos().info(aviso));
      return anulada;
    },
    exito: ({ numero }) => `Compensación ${numero} anulada.`,
    alTerminar,
  });
}

/** El papel firmado no se reemplaza: se confirma antes de subirlo. */
function usarAcuerdoFirmado(alTerminar: () => Promise<void>) {
  const subida = usarSubidaDeDocumento(apiCompensaciones.adjuntar.bind(apiCompensaciones), alTerminar, 'Guardado.');
  async function subir(id: string, archivo: File): Promise<void> {
    const mensaje = `¿Subir «${archivo.name}»? Revise que sea el papel firmado: después no se puede reemplazar.`;
    if (await usarAvisos().confirmar({ mensaje, textoConfirmar: 'Subir' })) await subida.subir(id, archivo);
  }
  return { enCurso: subida.enCurso, subir, direccion: (id: string) => apiCompensaciones.direccionDelArchivo(id) };
}

/** La ficha de una compensación: subir el acuerdo firmado, imprimirla y anularla. */
export function usarFichaDeCompensacion(id: () => string) {
  const sesion = usarSesion();
  const carga = usarCarga<CompensacionConDetalle | null>(
    () => apiCompensaciones.obtener(id()),
    null,
    'No se pudo traer la compensación.',
  );
  watch(id, carga.cargar);
  return {
    ...carga,
    permisos: usarPermisosDeCompensaciones(),
    anular: usarAnular(id, carga.cargar),
    archivo: usarAcuerdoFirmado(carga.cargar),
    puedeCompensar: computed(() => sesion.config('cuentas-por-cobrar.funciones.cartera', false)),
    imprimir: () => window.print(),
  };
}
