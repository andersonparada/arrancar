import { sql } from 'drizzle-orm';
import { documentos } from './documentos.tablas.js';
import { recibosDeFactura } from './recibos-de-factura.tablas.js';

/** Un recibo vigente al que no se le ha anotado su factura. */
export const recibosSinFacturaSql = sql`(${documentos.tipo} = 'recibo' and ${documentos.estado} = 'vigente' and not exists
  (select 1 from ${recibosDeFactura}
   where ${recibosDeFactura.reciboId} = ${documentos.id} and ${recibosDeFactura.vigente}))`;
