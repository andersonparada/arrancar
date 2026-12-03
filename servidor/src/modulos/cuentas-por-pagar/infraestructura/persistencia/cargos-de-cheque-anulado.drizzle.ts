import { sql } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CargoDeChequeAnulado,
  CargosDeChequeAnulado,
} from '../../aplicacion/puertos/puertos-de-cheques-anulados.js';
import { documentos } from './documentos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS). */
export class CargosDeChequeAnuladoDrizzle implements CargosDeChequeAnulado {
  async agregar(cargo: CargoDeChequeAnulado): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(documentos)
      .values({
        empresaId: contextoEnCurso().empresaId,
        origen: 'cheque_de_apertura_anulado',
        documentoId: null,
        tipo: cargo.tipo,
        proveedorId: cargo.proveedorId,
        numero: cargo.numero,
        fechaEmision: cargo.fecha,
        vencimiento: cargo.fecha,
        total: deCentavos(cargo.totalCentavos),
        // Solo quetzales hasta MM-C2: el equivalente es el mismo monto.
        totalEnQuetzales: deCentavos(cargo.totalCentavos),
        retencionesEnQuetzales: '0',
        estado: 'registrado',
        registradoEn: sql`now()`,
        registradoPor: cargo.registradoPor,
      })
      .returning({ id: documentos.id });
    return fila!.id;
  }
}
