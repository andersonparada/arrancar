import { asc, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineaParaElEvento } from '../../dominio/eventos-de-planilla.js';
import { delDescuentoDe, referenciasDeEmbargo, type DelDescuento } from './descuento-de-la-linea.drizzle.js';
import { diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { recibos } from './recibos.tablas.js';
import { repartosDeLinea } from './repartos-de-linea.tablas.js';
import { tarjetasDelDia } from './tarjetas-del-dia.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const COLUMNAS = {
  trabajadorId: recibos.trabajadorId,
  terceroId: trabajadores.terceroId,
  relacionId: recibos.relacionId,
  cotizaIgss: recibos.cotizaIgss,
  conceptoId: lineasDeRecibo.conceptoId,
  tipo: lineasDeRecibo.tipo,
  naturaleza: lineasDeRecibo.naturaleza,
  monto: repartosDeLinea.monto,
  destino: repartosDeLinea.destino,
  localidadId: repartosDeLinea.localidadDeDestinoId,
  moduloDeRubro: repartosDeLinea.moduloDeRubro,
  tarjetaId: repartosDeLinea.tarjetaId,
  fechaDeLaTarjeta: diasDeCuadrilla.fecha,
  moduloDeLaTarjeta: tarjetasDelDia.moduloDeRubro,
  lineaId: lineasDeRecibo.id,
};

/** Cada línea con su descuento: el suyo o, si la puso una condonación o un reintegro (novedad), el que la originó. */
async function descuentosDeLasLineas(planillaId: string): Promise<Map<string, DelDescuento>> {
  const { rows } = await transaccionEnCurso().execute<{
    linea_id: string;
    descuento_id: string;
    clase: string;
    beneficiario_tercero_id: string | null;
  }>(sql`select * from planilla.descuentos_de_las_lineas(${planillaId}::uuid)`);
  return new Map(
    rows.map((fila) => [
      fila.linea_id,
      { descuentoId: fila.descuento_id, clase: fila.clase, beneficiario: fila.beneficiario_tercero_id },
    ]),
  );
}

/** Sin siembra, la tarjeta es de trabajo común del campo. La que el operador no ve no llega. */
const tarjetaDeLaParte = (de: { tarjetaId: string | null; fecha: string | null; modulo: string | null }) =>
  de.tarjetaId === null || de.fecha === null ? null : { id: de.tarjetaId, fecha: de.fecha, comun: de.modulo === null };

/** Las líneas de los recibos partidas como su reparto, para armar el evento de la planilla. */
export async function lineasParaElEventoDe(planillaId: string): Promise<LineaParaElEvento[]> {
  const filas = await transaccionEnCurso()
    .select(COLUMNAS)
    .from(lineasDeRecibo)
    .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
    .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
    .innerJoin(repartosDeLinea, eq(repartosDeLinea.lineaId, lineasDeRecibo.id))
    .leftJoin(tarjetasDelDia, eq(tarjetasDelDia.id, repartosDeLinea.tarjetaId))
    .leftJoin(diasDeCuadrilla, eq(diasDeCuadrilla.id, tarjetasDelDia.diaId))
    .where(eq(recibos.planillaId, planillaId))
    .orderBy(asc(recibos.numero), asc(lineasDeRecibo.id), asc(repartosDeLinea.tarjetaId));
  const descuentos = await descuentosDeLasLineas(planillaId);
  const referencias = await referenciasDeEmbargo([...descuentos.values()].map(({ descuentoId }) => descuentoId));
  return filas.map(({ lineaId, tarjetaId, fechaDeLaTarjeta, moduloDeLaTarjeta, ...fila }) => ({
    ...fila,
    deLaPersona: tarjetaId === null,
    tarjeta: tarjetaDeLaParte({ tarjetaId, fecha: fechaDeLaTarjeta, modulo: moduloDeLaTarjeta }),
    monto: aCentavos(fila.monto),
    ...delDescuentoDe(descuentos.get(lineaId), referencias),
  }));
}
