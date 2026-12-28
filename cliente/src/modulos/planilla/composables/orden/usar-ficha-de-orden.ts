import { computed } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiEmbargos } from '../../servicios/embargos.api';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { usarConfiguracionDeDescuentos } from '../descuentos/configuracion-de-descuentos';
import { usarCierreConResoluciones } from '../descuentos/usar-descuentos';
import { usarPersonasDeDescuentos } from '../descuentos/usar-lista-de-descuentos';
import { usarPermisosDeDescuentos } from '../descuentos/usar-permisos-de-descuentos';
import { usarDecisionDeAutorizacion } from '../embargos/usar-decision-de-autorizacion';
import { usarCorreccionDeLaOrden } from '../embargos/usar-correccion-de-la-orden';
import { accionesDeLaFicha } from './acciones-de-la-ficha';
import { historiaDeLaOrden } from './historia-de-la-orden';
import { preguntaDeConfirmarAnulacion } from './preguntas-de-la-orden';
import { usarDatosDeLaOrden, type DatosDeLaFicha } from './usar-datos-de-la-orden';
import { usarInformes } from './usar-informes';
import { usarMotivo } from './usar-motivo';

const historiaDe = (datos: DatosDeLaFicha | null) =>
  datos
    ? historiaDeLaOrden({
        orden: datos.orden,
        resoluciones: datos.resumen?.resoluciones ?? [],
        autorizaciones: datos.autorizaciones,
        informes: datos.informes,
        pagos: datos.pagos ?? [],
      })
    : [];

/** Las ventanas que la ficha comparte con la lista de descuentos. */
function usarVentanasDeLaOrden(recargar: () => Promise<void>, conocidos: () => Descuento[]) {
  const personas = usarPersonasDeDescuentos(null, conocidos);
  const permisos = usarPermisosDeDescuentos();
  const bancosActivo = usarSesion().moduloActivo('bancos');
  const contexto = { trabajadorId: null, nombreDe: personas.nombreDe, recargar };
  return {
    personas,
    permisos,
    ...usarCierreConResoluciones(contexto, { ...permisos, bancosActivo }),
    correccion: usarCorreccionDeLaOrden(contexto),
    decision: usarDecisionDeAutorizacion(recargar),
    tratamientos: usarConfiguracionDeDescuentos().tratamientos,
  };
}

function usarConfirmacionDeAnulacion(motivo: ReturnType<typeof usarMotivo>, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  return (orden: Descuento) =>
    motivo.preguntar(
      preguntaDeConfirmarAnulacion(async (texto) => {
        try {
          await apiEmbargos.confirmarAnulacion(orden.id, texto);
          avisos.exito('Quedó solicitado: otra persona tiene que confirmarlo.');
          await recargar();
        } catch (error) {
          avisos.error(error instanceof Error ? error.message : 'No se pudo pedir la confirmación.');
        }
      }),
    );
}

/** La ficha de una orden de embargo: sus datos, lo que pasó con ella y lo que se puede hacer. */
export function usarFichaDeOrden(descuentoId: string) {
  const { datos, cargando, cargar, ve, orden } = usarDatosDeLaOrden(descuentoId);
  const ventanas = usarVentanasDeLaOrden(cargar, () => (orden.value ? [orden.value] : []));
  const motivo = usarMotivo();
  const acciones = computed(() => {
    const actual = datos.value;
    return actual ? accionesDeLaFicha(actual.orden, actual.autorizaciones, ventanas.permisos) : null;
  });
  return {
    ...{ datos, cargando, orden, acciones, motivo, ve },
    ...ventanas,
    informes: usarInformes(cargar),
    historia: computed(() => historiaDe(datos.value)),
    persona: computed(() => (orden.value ? ventanas.personas.nombreDe(orden.value.trabajadorId) : '')),
    confirmarAnulacion: usarConfirmacionDeAnulacion(motivo, cargar),
  };
}
