import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { TRATAMIENTOS_POR_OMISION, type TratamientosDeCondonacion } from './condonacion-de-descuento';

/** Lo que la empresa configuró sobre sus descuentos; son valores públicos de la sesión. */
export function usarConfiguracionDeDescuentos() {
  const sesion = usarSesion();
  const tratamientos: TratamientosDeCondonacion = {
    general: sesion.config('planilla.anticipos.tratamiento_de_condonacion', TRATAMIENTOS_POR_OMISION.general),
    danos: sesion.config('planilla.anticipos.tratamiento_de_condonacion_de_danos', TRATAMIENTOS_POR_OMISION.danos),
  };
  return {
    tratamientos,
    valesDelPeriodo: sesion.config('planilla.anticipos.vales_del_periodo', false),
    exigeConstanciaDelAumento:
      sesion.config<string>('planilla.descuentos.aumento_de_deuda', 'avisar') === 'exigir_constancia',
    reintegroPorBancos: sesion.config<string>('planilla.descuentos.forma_de_reintegro', 'en_planilla') === 'por_bancos',
  };
}
