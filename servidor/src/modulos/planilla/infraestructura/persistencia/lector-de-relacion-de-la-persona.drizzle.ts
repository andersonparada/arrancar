import type { RelacionEnCadena } from '../../dominio/calculo/finiquito/tipos.js';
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
      relacionId: relacion.id,
      antiguedadDesde: relacion.antiguedadDesde,
      fechaDeFin: relacion.fechaDeFin,
      actividad: filas[filas.length - 1]?.actividad ?? 'no_agricola',
      ...salarioDe(ultima),
      condiciones: relacion.condiciones,
      condicionesDeLaCadena: condicionesDeLaCadena([relacion], todas).get(relacion.id) ?? [],
      cadena: cadenaConLoPagado(relacion, todas, datos),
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

const porInicio = (a: RelacionDeLaCadena, b: RelacionDeLaCadena): number =>
  a.fechaDeInicio.localeCompare(b.fechaDeInicio);

/** Las que empezaron cuando el período ya había cerrado: lo que paguen de él es de una relación anterior. */
const posterioresAlPeriodo = (relaciones: RelacionDeLaCadena[], hasta: string): RelacionDeLaCadena[] =>
  relaciones.filter(({ fechaDeInicio }) => fechaDeInicio > hasta).sort(porInicio);

/**
 * La relación con que se mide lo que corresponde (`RelacionBuscada`): la del recibo si toca el período; si no, la vigente
 * en la fecha del pago o la más reciente de las que lo tocan. Si ninguna lo toca, la del recibo o la posterior más
 * reciente, solo para ver lo ya pagado.
 */
function laQueCubre(relaciones: RelacionDeLaCadena[], buscada: RelacionBuscada): RelacionDeLaCadena | undefined {
  const { desde, hasta, fechaDelPago, relacionId } = buscada;
  const delPeriodo = relaciones.filter((relacion) => vigenteEn(relacion, desde, hasta)).sort(porInicio);
  const delRecibo = ({ id }: RelacionDeLaCadena): boolean => id === relacionId;
  return (
    delPeriodo.find(delRecibo) ??
    delPeriodo.findLast((relacion) => vigenteEn(relacion, fechaDelPago, fechaDelPago)) ??
    delPeriodo.at(-1) ??
    relaciones.find(delRecibo) ??
    posterioresAlPeriodo(relaciones, hasta).at(-1)
  );
}

/**
 * La cadena de antigüedad de la relación elegida más la del recibo. Lo que pagó una posterior al período llega marcado
 * desde la base para la relación a la que cuenta; solo cuando ninguna relación toca el período se suman aquí las
 * posteriores, para ver lo ya pagado.
 */
function cadenaConLoPagado(
  elegida: RelacionDeLaCadena,
  todas: RelacionDeLaCadena[],
  { desde, hasta, relacionId }: RelacionBuscada,
): RelacionEnCadena[] {
  const cadena = relacionesEnCadena([elegida], todas).get(elegida.id) ?? [];
  const yaEstan = new Set(cadena.map((otra) => otra.relacionId));
  const sinNinguna = !todas.some((relacion) => vigenteEn(relacion, desde, hasta));
  const posteriores = new Set(sinNinguna ? posterioresAlPeriodo(todas, hasta).map(({ id }) => id) : []);
  const aparte = todas
    .filter(({ id }) => !yaEstan.has(id) && (id === relacionId || posteriores.has(id)))
    .map((otra) => ({ relacionId: otra.id, desde: otra.fechaDeInicio, hasta: otra.fechaDeFin }));
  return [...cadena, ...aparte];
}
