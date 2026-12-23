import { ref, watch } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarSubidaDeDocumento } from '@/modulos/core/composables/usar-subida-de-documento';
import { apiCastigos } from '../../servicios/castigos.api';
import type { Castigo, Recuperacion } from '../../servicios/tipos-de-castigos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import {
  erroresDeLaRecuperacion,
  recuperacionNueva,
  solicitudDeRecuperacion,
  type EdicionDeRecuperacion,
} from './edicion-de-castigo';
import { usarPermisosDeCastigos } from './usar-permisos-de-castigos';

type ConMotivo = { motivo: string };

const sinMotivo = ({ motivo }: ConMotivo): Record<string, string> =>
  motivo.trim() ? {} : { motivo: 'Escriba el motivo: queda registrado en la auditoría.' };

function usarRecuperar(castigo: () => Castigo, alTerminar: () => Promise<unknown>) {
  return usarVentanaDeAccion<EdicionDeRecuperacion, Castigo>({
    // La ventana se arma antes de que llegue el castigo; al abrirla se propone de nuevo.
    inicial: () => (castigo() ? recuperacionNueva(castigo()) : { monto: '', motivo: '', fecha: '' }),
    validar: (edicion) => erroresDeLaRecuperacion(edicion, castigo()),
    enviar: (edicion) => apiCastigos.recuperar(castigo().id, solicitudDeRecuperacion(edicion)),
    exito: 'Recuperación anotada: la deuda vuelve a estar por cobrar.',
    alTerminar,
  });
}

function usarAnularCastigo(castigo: () => Castigo, alTerminar: () => Promise<unknown>) {
  return usarVentanaDeAccion<ConMotivo, Castigo>({
    inicial: () => ({ motivo: '' }),
    validar: sinMotivo,
    enviar: ({ motivo }) => apiCastigos.anular(castigo().id, motivo.trim()),
    exito: 'Castigo anulado.',
    alTerminar,
  });
}

function usarAnularRecuperacion(alTerminar: () => Promise<unknown>) {
  const elegida = ref<Recuperacion | null>(null);
  const ventana = usarVentanaDeAccion<ConMotivo, Castigo>({
    inicial: () => ({ motivo: '' }),
    validar: sinMotivo,
    enviar: ({ motivo }) => apiCastigos.anularRecuperacion(elegida.value!.id, motivo.trim()),
    exito: 'Recuperación anulada.',
    alTerminar,
  });
  const pedir = (recuperacion: Recuperacion): void => {
    elegida.value = recuperacion;
    ventana.abrir();
  };
  return { ...ventana, elegida, pedir };
}

/** La ficha de un castigo: recuperar, anular y subir el archivo del respaldo. */
export function usarFichaDeCastigo(id: () => string) {
  const carga = usarCarga<Castigo | null>(() => apiCastigos.obtener(id()), null, 'No se pudo traer el castigo.');
  watch(id, carga.cargar);
  const actual = (): Castigo => carga.datos.value!;
  return {
    ...carga,
    permisos: usarPermisosDeCastigos(),
    recuperar: usarRecuperar(actual, carga.cargar),
    anular: usarAnularCastigo(actual, carga.cargar),
    anularRecuperacion: usarAnularRecuperacion(carga.cargar),
    archivo: usarSubidaDeDocumento(apiCastigos.adjuntar.bind(apiCastigos), carga.cargar, 'Archivo guardado.'),
    direccionDelArchivo: (castigoId: string) => apiCastigos.direccionDelArchivo(castigoId),
  };
}

export type FichaDeCastigo = ReturnType<typeof usarFichaDeCastigo>;
