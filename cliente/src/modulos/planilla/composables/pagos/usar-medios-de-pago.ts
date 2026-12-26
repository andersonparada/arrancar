import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import {
  apiReferenciasDePlanilla,
  type ChequeraParaPagar,
  type CuentaParaPagar,
} from '../../servicios/referencias-de-planilla.api';
import { puedePagarConLoGuardado } from './dinero-guardado';
import { opcionesDeChequeras, opcionesDeCuentas } from './opciones-de-medios';

const SIN_CUENTAS: CuentaParaPagar[] = [];
const SIN_CHEQUERAS: ChequeraParaPagar[] = [];

type Carga = Pick<ReturnType<typeof usarCarga>, 'cargando' | 'fallo'>;

const estadoDeLaCarga = (cuentas: Carga, chequeras: Carga) => ({
  cargando: computed(() => cuentas.cargando.value || chequeras.cargando.value),
  fallo: computed(() => cuentas.fallo.value || chequeras.fallo.value),
});

/** Lo que depende de quién está pagando. */
const quienPaga = (sesion: ReturnType<typeof usarSesion>) => ({
  conDineroGuardado: puedePagarConLoGuardado(sesion),
  usuarioId: sesion.usuario?.id ?? null,
});

/**
 * Las cuentas y chequeras de Bancos para elegir de dónde sale el dinero. Sin Bancos activo no se piden; si quien paga no
 * puede verlas, quedan vacías y la pantalla le dice a quién pedirlas.
 */
export function usarMediosDePago() {
  const sesion = usarSesion();
  const bancosActivo = sesion.moduloActivo('bancos');
  const puedeVerCuentas = bancosActivo && sesion.puede('bancos.cuentas-bancarias.ver');
  const puedeVerChequeras = bancosActivo && sesion.puede('bancos.chequeras.ver');
  const cuentas = usarCarga(
    () => (puedeVerCuentas ? apiReferenciasDePlanilla.cuentasBancarias() : Promise.resolve(SIN_CUENTAS)),
    SIN_CUENTAS,
    'No se pudieron cargar las cuentas bancarias.',
  );
  const chequeras = usarCarga(
    () => (puedeVerChequeras ? apiReferenciasDePlanilla.chequeras() : Promise.resolve(SIN_CHEQUERAS)),
    SIN_CHEQUERAS,
    'No se pudieron cargar las chequeras.',
  );
  return {
    bancosActivo,
    ...quienPaga(sesion),
    puedeVerCuentas,
    puedeVerChequeras,
    ...estadoDeLaCarga(cuentas, chequeras),
    opcionesDeCuentas: computed(() => opcionesDeCuentas(cuentas.datos.value)),
    opcionesDeChequeras: computed(() => opcionesDeChequeras(chequeras.datos.value)),
  };
}
