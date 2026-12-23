import { sql, type AnyColumn, type SQL } from 'drizzle-orm';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { CorteDeLaPuente } from '../../aplicacion/puertos/puente-de-compras.js';
import { activos } from './activos.tablas.js';
import { costos } from './costos.tablas.js';
import { descartesDeLineas } from './descartes.tablas.js';
import { descartadaSql, diaDeGuatemala } from './sql-de-lineas.js';

/** Cuándo una línea está descartada y cuándo un costo de bien de control sigue fuera de la puente. */
export interface SalidasAlCorte {
  descartada: SQL;
  deControl: SQL;
}

/**
 * El día desde el que cuenta una salida o una vuelta. Si la apertura recogió la compra (efecto anterior al inicio
 * contable y documento registrado antes de armar), lo hecho antes de armar cuenta desde siempre: la apertura ya lo trae
 * y así cuadran los meses anteriores al armado.
 */
function diaQueCuenta({ fechaDeInicio, inicioContable }: CorteDeLaPuente, momento: AnyColumn): SQL {
  const armada = inicioContable?.aperturaArmadaEn;
  if (!armada) return diaDeGuatemala(momento);
  const antes = sql`${armada.toISOString()}::timestamptz`;
  return sql`(case when greatest(${documentos.fechaEmision}, ${fechaDeInicio}::date) < ${inicioContable.fecha}::date
                        and ${documentos.creadoEn} < ${antes} and ${momento} < ${antes}
                   then '-infinity'::date else ${diaDeGuatemala(momento)} end)`;
}

/**
 * La apertura toma cada línea como esté al armar (CT-ORI-d); la cuadratura, por fecha: hecha la salida al corte y sin
 * deshacer todavía (CT-ORI-g).
 */
export function salidasAlCorte(corte: CorteDeLaPuente): SalidasAlCorte {
  const esDeControl = sql`${activos.tipoDeRegistro} = 'bien_de_control'`;
  if (corte.proposito === 'apertura')
    return { descartada: descartadaSql, deControl: sql`${esDeControl} and ${costos.estado} = 'vigente'` };
  const al = sql`${corte.fecha}::date`;
  const dia = (momento: AnyColumn) => diaQueCuenta(corte, momento);
  return {
    descartada: sql<boolean>`exists (select 1 from ${descartesDeLineas}
      where ${descartesDeLineas.lineaDeDocumentoId} = ${lineasDeDocumento.id}
        and ${dia(descartesDeLineas.creadoEn)} <= ${al}
        and (${descartesDeLineas.vigente} or ${dia(descartesDeLineas.devueltoEn)} > ${al}))`,
    deControl: sql`${esDeControl} and ${dia(costos.creadoEn)} <= ${al}
      and (${costos.estado} = 'vigente' or ${dia(costos.anuladoEn)} > ${al})`,
  };
}
