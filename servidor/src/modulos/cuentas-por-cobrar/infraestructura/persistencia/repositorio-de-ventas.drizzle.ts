import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { and, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DatosDeAnulacion,
  RepositorioDeVentas,
  VentaConClave,
  VentaParaAnular,
  VentaParaGuardar,
} from '../../aplicacion/puertos/puertos-de-ventas.js';
import type { PagoPorAnular } from '../../dominio/anulacion-de-venta.js';
import type { EstadoDeDescarga } from '../../dominio/descarga-de-venta.js';
import { anularPagos, leerPagosPorAnular } from './pagos-por-anular.drizzle.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { lotesDeLineaDeVenta } from './lotes-de-linea-de-venta.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { regularizacionVentas } from './regularizaciones.tablas.js';
import { montoEnFacturaDelDia, facturaQueCubre } from './factura-que-cubre.consulta.js';
import { turnos } from './turnos.tablas.js';
import { ventas } from './ventas.tablas.js';

const COLUMNAS_PARA_ANULAR = {
  id: ventas.id,
  clase: ventas.clase,
  estado: ventas.estado,
  condicion: ventas.condicion,
  clienteId: ventas.clienteId,
  cargoId: ventas.cargoId,
  cajaId: ventas.cajaId,
  claseDeCaja: ventas.claseDeCaja,
  turnoId: ventas.turnoId,
  fecha: ventas.fecha,
  total: ventas.total,
  vendidaPor: ventas.vendidaPor,
  estadoFiscal: ventas.estadoFiscal,
  certificacionId: ventas.certificacionId,
  numeroImpreso: sql<string | null>`coalesce(${ventas.numeroImpreso}, ${ventas.fotoFiscal}->>'numeroDeFactura')`,
  documentoDeInventarioId: ventas.documentoDeInventarioId,
  esPedido: sql<boolean>`${ventas.entrega} = 'pendiente' or ${ventas.entregadaEn} is distinct from ${ventas.vendidaEn}`,
  fechaDeEntrega: ventas.fechaDeEntrega,
  regimenIva: ventas.regimenIva,
  regimenIsr: ventas.regimenIsr,
};

/** La rebaja se calcula para decidir quién la autoriza; la línea guarda el precio normal y quién. */
function sinLasRebajas<T extends { rebajaEnCentavos: number; rebajaSobreElTope: boolean }>({
  rebajaEnCentavos: _rebaja,
  rebajaSobreElTope: _sobre,
  ...linea
}: T) {
  return linea;
}

/** Las tablas tienen seguridad por empresa y por alcance de la caja (RLS): ninguna consulta necesita filtrar. */
export class RepositorioDeVentasDrizzle implements RepositorioDeVentas {
  async buscarPorClave(clave: {
    cajaId: string;
    vendidaPor: string;
    claveDeIdempotencia: string;
  }): Promise<VentaConClave | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: ventas.id, hashDelContenido: ventas.hashDelContenido })
      .from(ventas)
      .where(
        and(
          eq(ventas.cajaId, clave.cajaId),
          eq(ventas.vendidaPor, clave.vendidaPor),
          eq(ventas.claveDeIdempotencia, clave.claveDeIdempotencia),
        ),
      );
    return fila ?? null;
  }

  /** Con `on conflict do nothing` sobre la clave: el reintento a la vez espera a quien la guarda y no guarda nada. */
  async agregar(venta: VentaParaGuardar): Promise<boolean> {
    const { lineas, lotes, pagos, ...cabecera } = venta;
    const guardada = await transaccionEnCurso()
      .insert(ventas)
      .values(cabecera)
      .onConflictDoNothing({
        target: [ventas.empresaId, ventas.cajaId, ventas.vendidaPor, ventas.claveDeIdempotencia],
      })
      .returning({ id: ventas.id });
    if (guardada.length === 0) return false;
    await this.agregarLineas(venta);
    await this.agregarPagos(venta);
    await this.agregarLotes(venta, lotes);
    return true;
  }

  private async agregarLineas({ id: ventaId, empresaId, cajaId, lineas }: VentaParaGuardar): Promise<void> {
    await transaccionEnCurso()
      .insert(lineasDeVenta)
      .values(
        lineas.map(({ ordenDelCombo: _combo, descuentoSobreElTope: _tope, ...calculada }) => ({
          ...sinLasRebajas(calculada),
          ventaId,
          empresaId,
          cajaId,
        })),
      );
  }

  private async agregarLotes({ empresaId, cajaId }: VentaParaGuardar, lotes: VentaParaGuardar['lotes']) {
    if (lotes.length === 0) return;
    await transaccionEnCurso()
      .insert(lotesDeLineaDeVenta)
      .values(lotes.map((lote) => ({ ...lote, empresaId, cajaId })));
  }

  private async agregarPagos({ id: ventaId, empresaId, cajaId, turnoId, claseDeCaja, pagos }: VentaParaGuardar) {
    // Al crédito y en un pedido sin anticipo no hay pagos.
    if (pagos.length === 0) return;
    await transaccionEnCurso()
      .insert(pagosDeVenta)
      .values(pagos.map((pago) => ({ ...pago, ventaId, empresaId, cajaId, turnoId, claseDeCaja })));
  }

  async bloquearParaAnular(ventaId: string): Promise<VentaParaAnular | null> {
    const tx = transaccionEnCurso();
    const [fila] = await tx.select(COLUMNAS_PARA_ANULAR).from(ventas).where(eq(ventas.id, ventaId)).for('update');
    if (!fila) return null;
    const { turnoId, ...resto } = fila;
    const estadoDelTurno = turnoId ? await this.estadoDelTurno(turnoId) : null;
    return { ...resto, estadoDelTurno, ...(await this.descargasDe(ventaId, resto.documentoDeInventarioId)) };
  }

  /** Una salida posterior es la que no comparte el documento de la venta: la de la entrega o la de la bandeja. */
  private async descargasDe(
    ventaId: string,
    documentoDeLaVenta: string | null,
  ): Promise<Pick<VentaParaAnular, 'descargas' | 'salidasPosteriores' | 'hechasAlMomento'>> {
    const filas = await transaccionEnCurso()
      .select({
        lineaId: lineasDeVenta.id,
        estado: lineasDeVenta.estadoDeDescarga,
        documentoId: lineasDeVenta.documentoDeInventarioId,
        descarga: lineasDeVenta.descarga,
      })
      .from(lineasDeVenta)
      .where(eq(lineasDeVenta.ventaId, ventaId));
    return {
      descargas: {
        hechas: filas.filter((fila) => fila.estado === 'hecha').length,
        pendientes: filas.filter((fila) => fila.estado === 'pendiente').length,
      },
      hechasAlMomento: filas.flatMap((f) => (f.estado === 'hecha' && f.descarga === 'receta' ? [f.lineaId] : [])),
      salidasPosteriores: filas.flatMap(({ lineaId, documentoId }) =>
        documentoId && documentoId !== documentoDeLaVenta ? [{ lineaId, documentoId }] : [],
      ),
    };
  }

  async cerrarDescargas(ventaId: string): Promise<void> {
    const cambiar = async (de: EstadoDeDescarga, a: EstadoDeDescarga) => {
      await transaccionEnCurso()
        .update(lineasDeVenta)
        .set({ estadoDeDescarga: a })
        .where(and(eq(lineasDeVenta.ventaId, ventaId), eq(lineasDeVenta.estadoDeDescarga, de)));
    };
    await cambiar('hecha', 'revertida');
    await cambiar('pendiente', 'no_aplica');
  }

  private async estadoDelTurno(turnoId: string): Promise<'abierto' | 'cerrado' | null> {
    const [turno] = await transaccionEnCurso()
      .select({ estado: turnos.estado })
      .from(turnos)
      .where(eq(turnos.id, turnoId));
    return turno?.estado ?? null;
  }

  async anular(ventaId: string, datos: DatosDeAnulacion): Promise<void> {
    const tx = transaccionEnCurso();
    await tx
      .update(ventas)
      .set({
        estado: 'anulada',
        anuladoEn: sql`now()`,
        anuladoPor: datos.anuladoPor,
        motivoDeAnulacion: datos.motivo,
        fechaDeAnulacion: datos.fechaDeAnulacion,
        autorizacionDeAnulacionId: datos.autorizacionId,
        destinoDeLaMercaderia: datos.destinoDeLaMercaderia,
        causaDelDestino: datos.causaDelDestino,
      })
      .where(eq(ventas.id, ventaId));
    await anularPagos(ventaId, datos.devolucionDirecta);
  }

  pagosPorAnular(ventaId: string): Promise<PagoPorAnular[]> {
    return leerPagosPorAnular(ventaId);
  }

  async estaRechazadaPorLaSat(ventaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: ventas.id })
      .from(ventas)
      .innerJoin(certificacionesFel, eq(certificacionesFel.id, ventas.certificacionId))
      .where(and(eq(ventas.id, ventaId), eq(certificacionesFel.estadoSat, 'rechazado')));
    return fila !== undefined;
  }

  async estaRegularizada(ventaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: regularizacionVentas.id })
      .from(regularizacionVentas)
      .where(and(eq(regularizacionVentas.ventaId, ventaId), eq(regularizacionVentas.vigente, true)))
      .limit(1);
    return fila !== undefined;
  }

  montoEnFacturaDelDia(ventaId: string): Promise<number | null> {
    return montoEnFacturaDelDia(ventaId);
  }

  facturaQueLaCubre(ventaId: string): Promise<string | null> {
    return facturaQueCubre(ventaId);
  }
}
