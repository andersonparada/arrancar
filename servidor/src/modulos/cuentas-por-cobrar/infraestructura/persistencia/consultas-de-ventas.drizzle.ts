import { asc, eq } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { nombreCompleto } from '../../../core/identidad/infraestructura/persistencia/consultas-usuarios.drizzle.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { FacturaDeVentaDto, LineaDeVentaDto, PagoDeVentaDto, VentaDto } from '../../aplicacion/dto/venta.dto.js';
import type { ConsultasDeVentas, ListaDeVentas } from '../../aplicacion/puertos/puertos-de-ventas.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';
import { lineasDeVenta } from './lineas-de-venta.tablas.js';
import { documentosDeReemplazo } from './documentos-de-reemplazo.drizzle.js';
import { devueltoDe, listarVentas } from './lista-de-ventas.consulta.js';
import { leerPagosDeLaVenta } from './pagos-de-la-venta.drizzle.js';
import { simbolosDeLoPesado } from './unidades-de-las-lineas.consulta.js';
import { ventas } from './ventas.tablas.js';
import { admiteSuFactura } from '../../dominio/liga-de-factura.js';
import { facturaLigadaDe } from './factura-ligada.consulta.js';
import { documentos } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';

type Fila = typeof ventas.$inferSelect;

/** Dónde, cuándo y a quién se vendió. */
const identidad = (venta: Fila, vendidaPorNombre: string) => ({
  id: venta.id,
  cajaId: venta.cajaId,
  turnoId: venta.turnoId,
  formaId: venta.formaId,
  clase: venta.clase,
  numero: venta.numero,
  anioDeNumero: venta.anioDeNumero,
  numeroImpreso: venta.numeroImpreso,
  vendidaEn: venta.vendidaEn.toISOString(),
  fecha: venta.fecha,
  entrega: venta.entrega,
  clienteId: venta.clienteId,
  nombreDelCliente: venta.nombreDelCliente,
  vendidaPor: venta.vendidaPor,
  vendidaPorNombre,
  inscritaAlVender: venta.inscritaAlVender,
});

/** Cuánto, con qué condición y en qué estado quedó. */
const resultado = (venta: Fila) => ({
  condicion: venta.condicion,
  subtotal: venta.subtotal,
  descuento: venta.descuento,
  total: venta.total,
  motivoDeControl: venta.motivoDeControl,
  motivoDeControlTexto: venta.motivoDeControlTexto,
  estado: venta.estado,
  fechaDeAnulacion: venta.fechaDeAnulacion,
  motivoDeAnulacion: venta.motivoDeAnulacion,
  destinoDeLaMercaderia: venta.destinoDeLaMercaderia,
  causaDelDestino: venta.causaDelDestino,
});

/** Lo que la pantalla ve de la cabecera de una venta; nunca el costo ni los datos de control internos. */
const cabecera = (
  venta: Fila,
  vendedor: string,
): Omit<VentaDto, 'lineas' | 'pagos' | 'documentosDeInventario' | 'factura'> => ({
  ...identidad(venta, vendedor),
  ...resultado(venta),
});

async function facturaDeLaVenta(certificacionId: string): Promise<FacturaDeVentaDto | null> {
  const [fila] = await transaccionEnCurso()
    .select({
      tipoDte: certificacionesFel.tipoDte,
      serie: certificacionesFel.serie,
      numero: certificacionesFel.numero,
      autorizacion: certificacionesFel.autorizacion,
      fechaDeEmision: certificacionesFel.fechaDeEmision,
      verificacion: certificacionesFel.verificacion,
      estadoSat: certificacionesFel.estadoSat,
      partidaEn: documentos.partidaEn,
    })
    .from(certificacionesFel)
    .leftJoin(documentos, eq(documentos.id, certificacionesFel.documentoDeLibroId))
    .where(eq(certificacionesFel.id, certificacionId));
  return fila ?? null;
}

async function devolucionesDeLaFicha(ventaId: string): Promise<{ devuelto: string; neto: string }> {
  const [fila] = await transaccionEnCurso()
    .select({ devuelto: devueltoDe, total: ventas.total })
    .from(ventas)
    .where(eq(ventas.id, ventaId));
  const { devuelto, total } = fila!;
  return { devuelto, neto: deCentavos(aCentavos(total) - aCentavos(devuelto)) };
}

function suFacturaDe(venta: typeof ventas.$inferSelect, ficha: { conFactura: boolean; devuelto: string }) {
  return admiteSuFactura({ ...venta, ...ficha }) ? { entregadaEl: venta.fechaDeEntrega ?? venta.fecha } : null;
}

/** Un renglón como se muestra; `unidad`, solo si se vendió por peso o volumen. */
const lineaDto = (fila: typeof lineasDeVenta.$inferSelect, unidad: string | undefined): LineaDeVentaDto => ({
  id: fila.id,
  orden: fila.orden,
  lineaDeComboId: fila.lineaDeComboId,
  productoId: fila.productoId,
  descripcion: fila.descripcion,
  tipo: fila.tipo,
  descarga: fila.descarga,
  cantidad: fila.cantidad,
  ...(unidad && { unidad }),
  precioUnitario: fila.precioUnitario,
  precioDeReferencia: fila.precioPactado ? null : fila.precioDeReferencia,
  precioPactado: fila.precioPactado,
  porMonto: fila.importePorMonto !== null,
  descuento: fila.descuento,
  total: fila.total,
  claseFiscal: fila.claseFiscal,
  estadoDeDescarga: fila.estadoDeDescarga,
});

/** La seguridad por alcance de la caja limita lo que se ve; en la caja directa, cada quien ve sus ventas. */
export class ConsultasDeVentasDrizzle implements ConsultasDeVentas, ListaDeVentas {
  listar = listarVentas;

  async obtener(ventaId: string): Promise<VentaDto> {
    const [venta] = await transaccionEnCurso().select().from(ventas).where(eq(ventas.id, ventaId));
    if (!venta) throw new RecursoNoEncontrado('La venta');
    const vendedor = await this.nombreDeQuienVendio(venta.vendidaPor);
    const devoluciones = await devolucionesDeLaFicha(ventaId);
    const facturaLigada = venta.clase === 'control' ? await facturaLigadaDe(ventaId) : null;
    return {
      ...cabecera(venta, vendedor),
      ...devoluciones,
      factura: venta.certificacionId ? await facturaDeLaVenta(venta.certificacionId) : null,
      facturaLigada,
      suFactura: suFacturaDe(venta, { conFactura: !!facturaLigada, devuelto: devoluciones.devuelto }),
      ...(venta.estadoFiscal === 'por_certificar' && venta.estado === 'vigente'
        ? { pendienteDeCertificar: true as const }
        : {}),
      documentosDeInventario: await documentosDeReemplazo(ventaId),
      lineas: await this.lineas(ventaId),
      pagos: await this.pagos(ventaId),
    };
  }

  /** El nombre de la persona que vendió: ni el id interno ni su nombre de usuario se muestran. */
  private async nombreDeQuienVendio(usuarioId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: nombreCompleto })
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId));
    return fila?.nombre ?? '';
  }

  private async lineas(ventaId: string): Promise<LineaDeVentaDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(lineasDeVenta)
      .where(eq(lineasDeVenta.ventaId, ventaId))
      .orderBy(asc(lineasDeVenta.orden));
    const simbolos = await simbolosDeLoPesado(filas.map((fila) => fila.productoId));
    return filas.map((fila) => lineaDto(fila, simbolos.get(fila.productoId)));
  }

  private async pagos(ventaId: string): Promise<PagoDeVentaDto[]> {
    return leerPagosDeLaVenta(ventaId);
  }
}
