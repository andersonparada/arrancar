import { computed, type UnwrapNestedRefs } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarAccionesConMotivo } from './usar-acciones-con-motivo';
import { usarArqueoDelTurno } from './usar-arqueo-del-turno';
import { usarAutorizacion } from './usar-autorizacion';
import { usarDatosDeLaCaja } from './usar-datos-de-la-caja';
import { usarRegistroDeMovimiento } from './usar-registro-de-movimiento';
import { usarTransito } from './usar-transito';

const P = 'cuentas-por-cobrar';

/** Todo lo que arma la pantalla Caja: los datos del turno y cada acción con su ventana. Se usa dentro de `reactive`. */
export function usarCaja() {
  const sesion = usarSesion();
  const datos = usarDatosDeLaCaja();
  const autorizacion = usarAutorizacion();
  return {
    datos,
    autorizacion,
    movimiento: usarRegistroDeMovimiento(datos, autorizacion),
    arqueo: usarArqueoDelTurno(datos),
    motivo: usarAccionesConMotivo(datos, autorizacion),
    transito: usarTransito(datos),
    permisos: computed(() => ({
      verMovimientos: sesion.puede(`${P}.movimientos.ver`),
      verArqueos: sesion.puede(`${P}.arqueos.ver`),
      anularMovimientos: sesion.puede(`${P}.movimientos.anular`),
      anularArqueos: sesion.puede(`${P}.arqueos.anular`),
      confirmar: sesion.puede(`${P}.movimientos.confirmar`),
      reabrir: sesion.puede(`${P}.turnos.reabrir`),
    })),
  };
}

/** La caja ya envuelta en `reactive`: sus referencias se leen sin `.value`, como en la plantilla. */
export type CajaDelTurno = UnwrapNestedRefs<ReturnType<typeof usarCaja>>;
