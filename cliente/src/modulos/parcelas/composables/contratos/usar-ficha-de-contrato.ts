import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiContratos, type FichaDeContrato } from '../../servicios/contratos.api';
import { usarDocumentoDeContrato } from './usar-documento-de-contrato';
import { usarCierreDeContrato } from './usar-cierre-de-contrato';

/** La ficha del contrato: sus datos con avisos y notas, y lo que se hace con él (editar, terminar, anular, eliminar). */
export function usarFichaDeContrato(contratoId: string) {
  const router = useRouter();
  const sesion = usarSesion();
  const ficha = usarCarga(
    () => apiContratos.obtener(contratoId),
    null as FichaDeContrato | null,
    'No se pudo cargar el contrato.',
  );

  return {
    registro: ficha.datos,
    cargando: ficha.cargando,
    puedeVerParcelas: sesion.puede('parcelas.parcelas.ver'),
    conInventarios: sesion.moduloActivo('inventarios'),
    puedeVerRentas: sesion.puede('parcelas.rentas.ver'),
    documento: usarDocumentoDeContrato(contratoId, ficha.cargar),
    editar: () => router.push({ name: 'parcelas.contratos.editar', params: { contratoId } }),
    ...usarCierreDeContrato(ficha.datos, ficha.cargar),
  };
}
