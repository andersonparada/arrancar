import { and, desc, eq, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { nombreCompleto } from '../../../core/identidad/infraestructura/persistencia/consultas-usuarios.drizzle.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltroDeMovimientos, MovimientoDeCajaDto } from '../../aplicacion/dto/movimiento.dto.js';
import type { ConsultasDeMovimientos } from '../../aplicacion/puertos/puertos-de-movimientos.js';
import { conceptosDeCaja, mediosDePago } from './catalogos-de-caja.tablas.js';
import { movimientosDeCaja as m } from './movimientos-de-caja.tablas.js';

const LIMITE_DE_MOVIMIENTOS = 500;

const columnas = {
  id: m.id,
  turnoId: m.turnoId,
  cajaId: m.cajaId,
  numero: m.numero,
  anioDeNumero: m.anioDeNumero,
  tipo: m.tipo,
  confirmacion: m.confirmacion,
  confirmadoPor: m.confirmadoPor,
  confirmadoEn: m.confirmadoEn,
  medioId: m.medioId,
  medio: mediosDePago.nombre,
  monto: m.monto,
  conceptoId: m.conceptoId,
  concepto: conceptosDeCaja.nombre,
  descripcion: m.descripcion,
  referencia: m.referencia,
  fotoArchivoId: m.fotoArchivoId,
  documentoDeInventarioId: m.documentoDeInventarioId,
  movimientoDeBancoId: m.movimientoDeBancoId,
  movimientoRelacionadoId: m.movimientoRelacionadoId,
  estado: m.estado,
  creadoPor: m.creadoPor,
  creadoPorNombre: nombreCompleto,
  creadoEn: m.creadoEn,
};

type Fila = Awaited<ReturnType<ConsultasDeMovimientosDrizzle['filas']>>[number];

const aDto = ({ confirmadoEn, creadoEn, ...resto }: Fila): MovimientoDeCajaDto => ({
  ...resto,
  confirmadoEn: confirmadoEn?.toISOString() ?? null,
  creadoEn: creadoEn.toISOString(),
});

/** La seguridad por alcance de las cajas limita los movimientos que se ven. El dinero viaja como texto. */
export class ConsultasDeMovimientosDrizzle implements ConsultasDeMovimientos {
  async listar(filtro: FiltroDeMovimientos): Promise<MovimientoDeCajaDto[]> {
    const condiciones: SQL[] = [];
    if (filtro.turnoId) condiciones.push(eq(m.turnoId, filtro.turnoId));
    if (filtro.cajaId) condiciones.push(eq(m.cajaId, filtro.cajaId));
    if (filtro.tipo) condiciones.push(eq(m.tipo, filtro.tipo));
    if (filtro.confirmacion) condiciones.push(eq(m.confirmacion, filtro.confirmacion));
    return (await this.filas(and(...condiciones), LIMITE_DE_MOVIMIENTOS)).map(aDto);
  }

  async obtener(movimientoId: string): Promise<MovimientoDeCajaDto> {
    const [fila] = await this.filas(eq(m.id, movimientoId), 1);
    if (!fila) throw new RecursoNoEncontrado('El movimiento');
    return aDto(fila);
  }

  filas(condicion: SQL | undefined, limite: number) {
    return transaccionEnCurso()
      .select(columnas)
      .from(m)
      .innerJoin(mediosDePago, eq(mediosDePago.id, m.medioId))
      .leftJoin(conceptosDeCaja, eq(conceptosDeCaja.id, m.conceptoId))
      .leftJoin(usuarios, eq(usuarios.id, m.creadoPor))
      .where(condicion)
      .orderBy(desc(m.creadoEn))
      .limit(limite);
  }
}
