import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiRetenciones, type PagoDeRetencion } from '../../servicios/retenciones.api';
import { usarInformes } from '../orden/usar-informes';
import { usarLiberacion } from './usar-liberacion';
import { usarRetenidoDeMas } from '../embargos/usar-retenido-de-mas';
import { usarLoDeMas } from './usar-lo-de-mas';
import { avisoDeUrgentes } from './textos-de-retenciones';
import { vacioDeRetenciones } from '../../ayuda';
import { usarPagoDeRetencion } from './usar-pago-de-retencion';
import { usarRetenciones } from './usar-retenciones';

/** Junta lo que la pantalla de lo retenido necesita y la pone al día después de cada acción. */
export function usarPantallaDeRetenciones() {
  const sesion = usarSesion();
  const lista = usarRetenciones();
  const pagos = usarCarga<PagoDeRetencion[]>(() => apiRetenciones.pagos(), [], 'No se pudieron cargar los pagos.');
  const alTerminar = async (): Promise<void> => void (await Promise.all([lista.cargar(), pagos.cargar()]));
  return {
    ...lista,
    urgentes: computed(() =>
      lista.filtro.value === 'falta_informar' ? null : avisoDeUrgentes(lista.datos.value?.faltaInformar ?? []),
    ),
    vacio: vacioDeRetenciones(sesion.puede('planilla.embargos.ver')),
    pagos: pagos.datos,
    pago: usarPagoDeRetencion(alTerminar),
    liberacion: usarLiberacion(alTerminar),
    ...usarLoDeMas(lista.datos),
    retenidoDeMas: usarRetenidoDeMas({ alCambiar: alTerminar }),
    informes: usarInformes(alTerminar),
    conFicha: computed(() => sesion.puede('planilla.descuentos.ver') && sesion.puede('planilla.embargos.ver')),
    conCaja: !sesion.moduloActivo('bancos') && sesion.moduloActivo('contabilidad'),
  };
}
