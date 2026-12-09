import { computed, type UnwrapNestedRefs } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarAccionesConMotivo } from './usar-acciones-con-motivo';
import { usarArqueoDelTurno } from './usar-arqueo-del-turno';
import { usarAutorizacion } from './usar-autorizacion';
import { usarDepositoEnBancos } from './usar-deposito-en-bancos';
import { usarDatosDeLaCaja, type DatosDeLaCaja } from './usar-datos-de-la-caja';
import { usarRegistroDeMovimiento } from './usar-registro-de-movimiento';
import { usarTransito } from './usar-transito';

const P = 'cuentas-por-cobrar';

/** El dinero en tránsito: con Bancos activo, el depósito se confirma en la ventana de Bancos (VCJ-10). */
function usarTransitoDeLaCaja(datos: DatosDeLaCaja, depositoEnBancos: ReturnType<typeof usarDepositoEnBancos>) {
  const sesion = usarSesion();
  return usarTransito(datos, async (movimiento) => {
    if (!sesion.moduloActivo('bancos')) return false;
    await depositoEnBancos.abrir(movimiento);
    return true;
  });
}

/** Todo lo que arma la pantalla Caja: los datos del turno y cada acción con su ventana. Se usa dentro de `reactive`. */
export function usarCaja() {
  const sesion = usarSesion();
  const datos = usarDatosDeLaCaja();
  const autorizacion = usarAutorizacion();
  const depositoEnBancos = usarDepositoEnBancos(datos);
  return {
    datos,
    autorizacion,
    movimiento: usarRegistroDeMovimiento(datos, autorizacion),
    arqueo: usarArqueoDelTurno(datos),
    motivo: usarAccionesConMotivo(datos, autorizacion),
    depositoEnBancos,
    transito: usarTransitoDeLaCaja(datos, depositoEnBancos),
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
