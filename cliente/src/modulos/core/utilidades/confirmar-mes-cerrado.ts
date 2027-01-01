import { usarAvisos } from '@/modulos/core/almacenes/avisos';

/**
 * `true` si se puede registrar: el mes de la fecha sigue abierto o, ya cerrado en Contabilidad, se pidió registrar de
 * todos modos. El texto lo manda el servidor, que conoce el régimen y el primer mes abierto.
 */
export const confirmarElMesCerrado = async (aviso: string | null | undefined): Promise<boolean> =>
  !aviso ||
  usarAvisos().confirmar({
    titulo: 'El mes ya está cerrado',
    mensaje: aviso,
    textoConfirmar: 'Registrar de todos modos',
    textoCancelar: 'Revisar la fecha',
  });
