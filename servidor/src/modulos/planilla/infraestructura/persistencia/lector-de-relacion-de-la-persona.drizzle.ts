import type { CondicionDeSalario } from '../../aplicacion/puertos/puertos-de-finiquito.js';
import type {
  LectorDeRelacionDeLaPersona,
  RelacionBuscada,
  RelacionParaLoDebido,
} from '../../aplicacion/puertos/puertos-de-pagos-de-prestacion.js';
import { relacionesDeLasPersonas, type RelacionDeLaCadena } from './cadena-de-relaciones.drizzle.js';
import { condicionesDeLaCadena, relacionesEnCadena } from './condiciones-de-la-cadena.drizzle.js';
import { condicionesDeLasRelaciones } from './condiciones-de-relaciones.drizzle.js';

/**
 * La relación de la persona que cubre un período, con sus condiciones y las de la cadena de antigüedad. El historial de
 * la persona sale sin limitar por localidad ni grupo, como el del finiquito (`planilla.cadena_para_finiquito`).
 */
export class LectorDeRelacionDeLaPersonaDrizzle implements LectorDeRelacionDeLaPersona {
  async queCubre(datos: RelacionBuscada): Promise<RelacionParaLoDebido | null> {
    const todas = await relacionesDeLasPersonas([datos.trabajadorId]);
    const relacion = laQueCubre(todas, datos);
    if (relacion === undefined) return null;
    const ultima = relacion.condiciones[relacion.condiciones.length - 1];
    const filas = (await condicionesDeLasRelaciones([relacion.id])).get(relacion.id) ?? [];
    return {
      antiguedadDesde: relacion.antiguedadDesde,
      fechaDeFin: relacion.fechaDeFin,
      actividad: filas[filas.length - 1]?.actividad ?? 'no_agricola',
      ...salarioDe(ultima),
      condiciones: relacion.condiciones,
      condicionesDeLaCadena: condicionesDeLaCadena([relacion], todas).get(relacion.id) ?? [],
      cadena: relacionesEnCadena([relacion], todas).get(relacion.id) ?? [],
    };
  }
}

/** Lo que paga la última condición; sin condiciones, nada fijo. */
const salarioDe = (condicion: CondicionDeSalario | undefined) => ({
  tipoDePago: condicion?.tipoDePago ?? 'jornal',
  unidadDelSalario: condicion?.unidadDelSalario ?? null,
  salarioBase: condicion?.salarioBase ?? null,
});

const vigenteEn = ({ fechaDeInicio, fechaDeFin }: RelacionDeLaCadena, desde: string, hasta: string): boolean =>
  fechaDeInicio <= hasta && (fechaDeFin ?? '9999-12-31') >= desde;

/** De las relaciones de la persona que tocan el período, la que corresponde a ese pago (`RelacionBuscada`). */
function laQueCubre(relaciones: RelacionDeLaCadena[], buscada: RelacionBuscada): RelacionDeLaCadena | undefined {
  const { desde, hasta, fechaDelPago, relacionId } = buscada;
  const delPeriodo = relaciones
    .filter((relacion) => vigenteEn(relacion, desde, hasta))
    .sort((a, b) => a.fechaDeInicio.localeCompare(b.fechaDeInicio));
  if (relacionId !== undefined) return delPeriodo.find(({ id }) => id === relacionId);
  return delPeriodo.findLast((relacion) => vigenteEn(relacion, fechaDelPago, fechaDelPago)) ?? delPeriodo.at(-1);
}
