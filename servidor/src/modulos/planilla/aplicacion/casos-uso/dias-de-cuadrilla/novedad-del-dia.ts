import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { NovedadDelPlan } from '../../../dominio/dias-de-cuadrilla/novedades-de-la-persona.js';
import { DIA_ENTERO } from '../../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { Novedad, type UbicacionDeNovedad } from '../../../dominio/novedad.js';

export const nuevoId = () => Identificador.nuevo().valor;

/** Diezmilésimas de día como texto de la base. */
export const enDias = (parte: number) => (parte / DIA_ENTERO).toFixed(4);
/** Los días de una novedad: dos decimales, y hasta cuatro cuando la parte no cabe en dos (nunca se redondea). */
const diasExactos = (parte: number) => enDias(parte).replace(/0{1,2}$/, '');
export const enCentesimas = (valor: number | null) => (valor === null ? null : deCentavos(valor));

/** De quién es, dónde cae (la condición de la persona), de qué fecha y con qué documento nace una novedad del día. */
export interface OrigenEnElDia {
  asistencia: { id: string; trabajadorId: string };
  documento: string;
  fecha: string;
  empresaId: string;
  ubicacion: UbicacionDeNovedad;
}

export function novedadDelDia(
  novedad: NovedadDelPlan,
  { asistencia, documento, fecha, empresaId, ubicacion }: OrigenEnElDia,
): Novedad {
  const { localidadId, grupoDePagoId } = ubicacion;
  const { clase, conceptoId, precio, cantidad, parteDelDia, parteGarantizada } = novedad;
  return Novedad.delDiaDeCuadrilla(Identificador.desde(empresaId), {
    trabajadorId: asistencia.trabajadorId,
    localidadId,
    grupoDePagoId,
    fecha,
    clase,
    conceptoId,
    precio,
    cantidad: clase === 'dias' ? diasExactos(cantidad) : deCentavos(cantidad),
    parteDelDia: parteDelDia === null ? null : enDias(parteDelDia),
    parteGarantizada: parteGarantizada === null ? null : enDias(parteGarantizada),
    asistenciaDelDiaId: asistencia.id,
    documentoDeOrigenId: documento,
  });
}
