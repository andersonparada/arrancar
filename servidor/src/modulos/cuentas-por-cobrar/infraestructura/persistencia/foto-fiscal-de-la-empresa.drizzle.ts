import { and, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { datosFiscalesDeEmpresa } from '../../../libro-de-compras/infraestructura/persistencia/datos-fiscales.tablas.js';
import type { FotoFiscalDeLaEmpresa } from '../../aplicacion/puertos/puertos-de-ventas.js';

/**
 * Lo que la venta copia de la empresa al venderse (§3.6, §9.8): su NIT y nombre y el régimen del mes. La vigencia es la
 * última que empezó hasta ese mes (la base, con `vigente_desde` nulo, rige desde el inicio). Las tablas de Libro de
 * compras se leen aunque ese módulo esté apagado (`usaTablasDe`).
 */
export class FotoFiscalDeLaEmpresaDrizzle {
  async de(empresaId: string, fecha: string): Promise<FotoFiscalDeLaEmpresa> {
    const tx = transaccionEnCurso();
    const [empresa] = await tx
      .select({ nit: empresas.nit, nombre: empresas.nombre })
      .from(empresas)
      .where(eq(empresas.id, empresaId));
    const primerDiaDelMes = `${fecha.slice(0, 7)}-01`;
    const [regimen] = await tx
      .select({ regimenIva: datosFiscalesDeEmpresa.regimenIva, regimenIsr: datosFiscalesDeEmpresa.regimenIsr })
      .from(datosFiscalesDeEmpresa)
      .where(
        and(
          eq(datosFiscalesDeEmpresa.empresaId, empresaId),
          or(isNull(datosFiscalesDeEmpresa.vigenteDesde), lte(datosFiscalesDeEmpresa.vigenteDesde, primerDiaDelMes)),
        ),
      )
      .orderBy(sql`${datosFiscalesDeEmpresa.vigenteDesde} desc nulls last`)
      .limit(1);
    return { ...this.deLaEmpresa(empresa), ...(regimen ?? { regimenIva: null, regimenIsr: null }) };
  }

  private deLaEmpresa(empresa: { nit: string | null; nombre: string } | undefined) {
    return { nit: empresa?.nit ?? null, nombre: empresa?.nombre ?? '' };
  }
}
