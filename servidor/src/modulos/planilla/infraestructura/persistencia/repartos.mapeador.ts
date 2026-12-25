import { randomUUID } from 'node:crypto';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { RepartoDelRecibo } from '../../dominio/reparto/repartir-el-recibo.js';
import type { CostoDeRecibo } from '../../dominio/reparto-de-costo.js';
import type { costosDeRecibo } from './costos-de-recibo.tablas.js';
import type { repartosDeLinea } from './repartos-de-linea.tablas.js';

interface ReciboDueno {
  id: string;
  localidadId: string;
  grupoDePagoId: string;
}

const delRecibo = ({ id, localidadId, grupoDePagoId }: ReciboDueno) => ({
  empresaId: deLaTransaccion.empresa() as unknown as string,
  reciboId: id,
  localidadId,
  grupoDePagoId,
});

/** La línea con su identificador (el que ya tenía, o uno nuevo), para que su reparto la apunte. */
export const conIdentificador = <T extends { id?: string }>(linea: T): T & { id: string } => ({
  ...linea,
  id: linea.id ?? randomUUID(),
});

/** Las filas del reparto de cada línea; las líneas van en el orden en que se repartieron. */
export function filasDeReparto({
  lineas,
  recibo,
  reparto,
}: {
  lineas: readonly { id: string }[];
  recibo: ReciboDueno;
  reparto: RepartoDelRecibo;
}): (typeof repartosDeLinea.$inferInsert)[] {
  return lineas.flatMap(({ id }, i) =>
    reparto.partesPorLinea[i]!.map(({ monto, ...destino }) => ({
      ...delRecibo(recibo),
      ...destino,
      lineaId: id,
      monto: deCentavos(monto),
    })),
  );
}

/** La fila del resumen del costo de un recibo. */
export const filaDeCosto = (
  { salarial, cargas, jornales, ...destino }: CostoDeRecibo,
  recibo: ReciboDueno,
): typeof costosDeRecibo.$inferInsert => ({
  ...delRecibo(recibo),
  ...destino,
  jornales: jornales === null ? null : jornales.toFixed(2),
  salarial: deCentavos(salarial),
  cargas: deCentavos(cargas),
});
