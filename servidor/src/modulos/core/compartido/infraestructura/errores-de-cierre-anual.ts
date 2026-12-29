import { ReglaDeNegocioInfringida } from '../dominio/errores.js';

/** Lo que dicen los disparadores del cierre anual de Contabilidad; la aplicación lo rechaza antes. */
const MENSAJES_DEL_CIERRE_ANUAL: Readonly<Record<string, string>> = {
  mes_de_un_anio_cerrado: 'Ese año ya está cerrado: reábralo antes de tocar sus meses.',
  ejercicio_con_constancia: 'El cierre del año quedó a medias y no se guardó nada: vuelva a intentarlo.',
};

/** La base de datos rechazó algo que rompería un año cerrado. */
export class CierreAnualProtegido extends ReglaDeNegocioInfringida {
  readonly codigo = 'cierre_anual_protegido';
}

/** El error de la restricción que se violó; `null` si no es del cierre anual. */
export function cierreAnualProtegido(restriccion = ''): CierreAnualProtegido | null {
  const mensaje = MENSAJES_DEL_CIERRE_ANUAL[restriccion];
  return mensaje ? new CierreAnualProtegido(mensaje) : null;
}
