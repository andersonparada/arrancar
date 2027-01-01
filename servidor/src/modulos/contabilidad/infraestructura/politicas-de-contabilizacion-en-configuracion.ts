import { eq, sql } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { datosFiscalesDeEmpresa } from '../../libro-de-compras/infraestructura/persistencia/datos-fiscales.tablas.js';
import type { PoliticasDeContabilizacion } from '../aplicacion/puertos/puertos-de-hechos.js';
import type { AjusteDeLoProducido, AjusteDeLoSalido, ComisionesConFactura } from '../dominio/hechos/plan-de-hecho.js';

/** Las decisiones de la empresa: su configuración por niveles y sus datos fiscales. */
export class PoliticasDeContabilizacionEnConfiguracion implements PoliticasDeContabilizacion {
  comprasPagadas({ cuentaId, empresaId }: Operador): Promise<boolean> {
    const clave = 'libro-de-compras.compras_pagadas.activas';
    return configuracion.lector.obtener<boolean>(clave, { cuentaId, empresaId });
  }

  /** Con «Compras ya pagadas» la factura solo mueve Proveedores: la comisión la contabiliza su movimiento del banco. */
  async comisionesConFactura(operador: Operador): Promise<ComisionesConFactura> {
    const { cuentaId, empresaId } = operador;
    if (await this.comprasPagadas(operador)) return 'por_bancos';
    const clave = 'contabilidad.bancos.comisiones_con_factura';
    return configuracion.lector.obtener<ComisionesConFactura>(clave, { cuentaId, empresaId });
  }

  ajusteDeLoSalido({ cuentaId, empresaId }: Operador): Promise<AjusteDeLoSalido> {
    return configuracion.lector.obtener<AjusteDeLoSalido>('contabilidad.inventarios.ajuste_de_lo_salido', {
      cuentaId,
      empresaId,
    });
  }

  ajusteDeLoProducido({ cuentaId, empresaId }: Operador): Promise<AjusteDeLoProducido> {
    return configuracion.lector.obtener<AjusteDeLoProducido>('contabilidad.inventarios.ajuste_de_lo_producido', {
      cuentaId,
      empresaId,
    });
  }

  /** La del último período fiscal guardado (la tabla es de Libro de compras: se lee aunque esté apagado). */
  async tipoDePersona({ empresaId }: Operador): Promise<'individual' | 'juridica' | null> {
    const [fila] = await transaccionEnCurso()
      .select({ tipo: datosFiscalesDeEmpresa.tipoDePersona })
      .from(datosFiscalesDeEmpresa)
      .where(eq(datosFiscalesDeEmpresa.empresaId, empresaId))
      .orderBy(sql`${datosFiscalesDeEmpresa.vigenteDesde} desc nulls last`)
      .limit(1);
    return fila ? (fila.tipo === 'juridica' ? 'juridica' : 'individual') : null;
  }
}
