import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { FacturaQueSeVende, FormasDeFactura } from '../../aplicacion/puertos/puertos-de-formas-de-factura.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';

const LARGO_DEL_NOMBRE = 80;

/** El nombre dice «Factura», que a las formas del usuario les está prohibido: nunca chocan. */
const nombreDe = ({ tipoDte, localidadId }: FacturaQueSeVende, localidad: string) => {
  const sufijo = ` (${localidadId.slice(0, 4)})`;
  return `Factura ${tipoDte}: ${localidad}`.slice(0, LARGO_DEL_NOMBRE - sufijo.length) + sufijo;
};

export class FormasDeFacturaDrizzle implements FormasDeFactura {
  async de(factura: FacturaQueSeVende): Promise<{ id: string; nombre: string }> {
    const existente = await this.buscar(factura);
    if (existente) return existente;
    await this.crear(factura);
    return (await this.buscar(factura))!;
  }

  private async buscar({ tipoDte, localidadId }: FacturaQueSeVende) {
    const [forma] = await transaccionEnCurso()
      .select({ id: formasDeVenta.id, nombre: formasDeVenta.nombre })
      .from(formasDeVenta)
      .where(
        and(
          eq(formasDeVenta.modoFel, 'transcrito'),
          eq(formasDeVenta.tipoDte, tipoDte),
          eq(formasDeVenta.localidadId, localidadId),
        ),
      )
      .limit(1);
    return forma ?? null;
  }

  /** Si dos la crean a la vez, el nombre único hace esperar a la segunda, que no guarda nada y lee la de la primera. */
  private async crear(factura: FacturaQueSeVende): Promise<void> {
    const tx = transaccionEnCurso();
    const [localidad] = await tx
      .select({ nombre: localidades.nombre })
      .from(localidades)
      .where(eq(localidades.id, factura.localidadId));
    await tx
      .insert(formasDeVenta)
      .values({
        empresaId: factura.empresaId,
        nombre: nombreDe(factura, localidad!.nombre),
        modoFel: 'transcrito',
        tipoDte: factura.tipoDte,
        localidadId: factura.localidadId,
        plantilla: 'ticket_80',
        admiteCredito: true,
      })
      .onConflictDoNothing();
  }
}
