import { and, asc, between, count, eq, isNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AjustesSinFactura } from '../../aplicacion/puertos/puertos-de-ventas-sin-factura.js';
import type { LineaSinFactura } from '../../dominio/ventas-sin-factura.js';
import { ajustesSinFactura } from './ajustes-sin-factura.tablas.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { ventas } from './ventas.tablas.js';

export class AjustesSinFacturaDrizzle implements AjustesSinFactura {
  async certificaDesdeLaVenta(): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: formasDeVenta.id })
      .from(formasDeVenta)
      .where(eq(formasDeVenta.modoFel, 'certificador'))
      .limit(1);
    return filas.length > 0;
  }

  async lineasSinFactura({ inicio, fin }: { inicio: string; fin: string }): Promise<LineaSinFactura[]> {
    const filas = await transaccionEnCurso().execute<Record<string, unknown>>(
      sql`select * from cuentas_por_cobrar.lineas_sin_factura(${inicio}, ${fin})`,
    );
    return filas.rows.map(aLinea);
  }

  async sinConfirmar({ inicio, fin }: { inicio: string; fin: string }): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ cuantas: count() })
      .from(certificacionesFel)
      .where(
        and(
          eq(certificacionesFel.medio, 'certificador'),
          eq(certificacionesFel.verificacion, 'sin_verificar'),
          isNull(certificacionesFel.descartadaEn),
          between(certificacionesFel.fechaDeEmision, inicio, fin),
        ),
      );
    return fila!.cuantas;
  }

  async anulacionesEnTramite({ inicio, fin }: { inicio: string; fin: string }): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ cuantas: number }>(
      sql`select cuentas_por_cobrar.anulaciones_en_tramite(${inicio}, ${fin}) as cuantas`,
    );
    return Number(rows[0]!.cuantas);
  }

  async bloquearVentas({ inicio, fin }: { inicio: string; fin: string }): Promise<void> {
    await transaccionEnCurso()
      .select({ id: ventas.id })
      .from(ventas)
      .where(between(ventas.fechaDeEntrega, inicio, fin))
      .orderBy(asc(ventas.id))
      .for('update');
  }

  async marcarAjustada(empresaId: string, ventaId: string, fecha: string): Promise<void> {
    await transaccionEnCurso().insert(ajustesSinFactura).values({ empresaId, ventaId, fecha });
  }
}

function aLinea(fila: Record<string, unknown>): LineaSinFactura {
  return {
    ventaId: fila.venta_id as string,
    numero: fila.numero === null ? null : Number(fila.numero),
    fechaDeEntrega: fila.fecha_de_entrega as string,
    clienteId: fila.cliente_id as string | null,
    nombreDelCliente: fila.nombre_del_cliente as string,
    estadoFiscal: fila.estado_fiscal as string,
    totalCentavos: Number(fila.total_centavos),
    pagadoCentavos: Number(fila.pagado_centavos),
    conIva: fila.con_iva as boolean,
    cerradaEl: fila.cerrada_el as string | null,
    ajustada: fila.ajustada as boolean,
    esServicio: fila.es_servicio as boolean,
    claseFiscal: fila.clase_fiscal as string,
    conceptoDeIngresoId: fila.concepto_de_ingreso_id as string | null,
    lineaCentavos: Number(fila.linea_centavos),
  };
}
