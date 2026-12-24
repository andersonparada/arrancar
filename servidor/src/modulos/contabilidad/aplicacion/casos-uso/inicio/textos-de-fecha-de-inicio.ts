import type { CasoDeInicio } from '../../../dominio/inicio.js';
import { fechaCorta } from '../impresion/formato-de-impresion.js';

/** La fecha nueva de la empresa y la de la contabilidad que no le puede seguir. */
export interface CambioQueNoConcuerda {
  nueva: string;
  inicioContable: string;
  caso: CasoDeInicio;
  conPartidas: boolean;
}

const encabezado = (nueva: string) => `No se puede cambiar la fecha de inicio al ${fechaCorta(nueva)}: `;

const NO_ANULE = 'No anule nada en los demás módulos: hable primero con su contador.';

function desdeLaCarga({ nueva, inicioContable }: CambioQueNoConcuerda): string {
  const fecha = fechaCorta(inicioContable);
  return (
    `${encabezado(nueva)}la contabilidad empieza el ${fecha} y ya tiene partidas contabilizadas. ` +
    `${NO_ANULE} Deje la fecha en el ${fecha}.`
  );
}

function posteriorConPartidas({ nueva, inicioContable }: CambioQueNoConcuerda): string {
  const fecha = fechaCorta(inicioContable);
  return (
    `${encabezado(nueva)}la contabilidad empieza el ${fecha} y ya tiene partidas contabilizadas. ` +
    `${NO_ANULE} Puede elegir una fecha anterior al ${fecha}.`
  );
}

function posteriorSinPartidas({ nueva, inicioContable }: CambioQueNoConcuerda): string {
  const fecha = fechaCorta(inicioContable);
  return (
    `${encabezado(nueva)}la contabilidad empieza el ${fecha} y debe ser después de la fecha de la empresa. ` +
    `Elija una fecha anterior al ${fecha}. O pida a su contador que en «Inicio de la contabilidad» elija ` +
    '«Desde el inicio de la empresa en Arrancar»; después cambie esta fecha y, por último, ponga la misma en ' +
    '«Inicio de la contabilidad». Entre un paso y otro no vuelva a procesar los hechos: no use «Volver a procesar» ni «Regenerar», ni revise ' +
    'un mes en «Cierre de mes».'
  );
}

/** Por qué Contabilidad no admite la fecha nueva de la empresa y cómo salir. */
export function textoDeFechaRechazada(cambio: CambioQueNoConcuerda): string {
  if (cambio.caso === 'desde_la_carga') return desdeLaCarga(cambio);
  return cambio.conPartidas ? posteriorConPartidas(cambio) : posteriorSinPartidas(cambio);
}
