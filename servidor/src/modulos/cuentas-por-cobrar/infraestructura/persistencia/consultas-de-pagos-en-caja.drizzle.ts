import { tieneIdentificacion } from '../../dominio/identificacion-del-saldo.js';
import { and, asc, desc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ClienteParaCobrarEnCajaDto, TurnoParaCobrarDto } from '../../aplicacion/dto/pago-en-caja.dto.js';
import type {
  ConsultasDePagosEnCaja,
  PagoConClave,
  ReciboDeUnPago,
} from '../../aplicacion/puertos/puertos-de-pagos-en-caja.js';
import type { MedioDeCajaParaCobrar } from '../../dominio/cobros/medios-de-caja.js';
import { cajas } from './cajas.tablas.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { cobros } from './cobros.tablas.js';
import { movimientosDeCaja } from './movimientos-de-caja.tablas.js';
import { turnos } from './turnos.tablas.js';

/** Hasta cuántos recibos de un turno se listan. */
const LIMITE_DE_RECIBOS = 200;

const columnasDeMedio = {
  id: mediosDePago.id,
  nombre: mediosDePago.nombre,
  claveDeSistema: mediosDePago.claveDeSistema,
  esEfectivo: mediosDePago.esEfectivo,
  pideReferencia: mediosDePago.pideReferencia,
  activo: mediosDePago.activo,
};

/** El texto buscado, sin que `%` o `_` funcionen como comodines. */
const patron = (texto: string): string => `%${texto.replace(/[\\%_]/g, '\\$&')}%`;

/** Solo el final del NIT: basta para reconocer al cliente sin mostrarlo entero. */
const identificadorParcial = (nit: string | null): string | null =>
  nit && nit !== 'CF' ? `···${nit.slice(-4)}` : null;

export class ConsultasDePagosEnCajaDrizzle implements ConsultasDePagosEnCaja {
  async medio(medioId: string): Promise<MedioDeCajaParaCobrar | null> {
    const [fila] = await transaccionEnCurso()
      .select(columnasDeMedio)
      .from(mediosDePago)
      .where(eq(mediosDePago.id, medioId));
    return fila ?? null;
  }

  medios(): Promise<MedioDeCajaParaCobrar[]> {
    return transaccionEnCurso().select(columnasDeMedio).from(mediosDePago).orderBy(asc(mediosDePago.nombre));
  }

  turnosAbiertos(): Promise<TurnoParaCobrarDto[]> {
    return transaccionEnCurso()
      .select({ turnoId: turnos.id, cajaId: cajas.id, caja: cajas.nombre, numero: turnos.numero })
      .from(turnos)
      .innerJoin(cajas, eq(cajas.id, turnos.cajaId))
      .where(eq(turnos.estado, 'abierto'))
      .orderBy(asc(cajas.nombre));
  }

  async buscarClientes(texto: string, limite: number): Promise<ClienteParaCobrarEnCajaDto[]> {
    const nombre = sql`core.nombre_normalizado(${terceros.nombreMostrar}) like core.nombre_normalizado(${patron(texto)})`;
    const filas = await transaccionEnCurso()
      .select({ id: clientes.id, nombre: terceros.nombreMostrar, nit: terceros.nit, dpi: terceros.dpi })
      .from(clientes)
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(and(eq(clientes.activo, true), or(nombre, sql`${terceros.nit} ilike ${patron(texto)}`)))
      .orderBy(asc(terceros.nombreMostrar))
      .limit(limite);
    return filas.map(({ nit, dpi, ...fila }) => ({
      ...fila,
      identificador: identificadorParcial(nit),
      // Solo cuando falta: se avisa antes de dejar un saldo a su nombre.
      ...(!tieneIdentificacion({ nit, dpi }) && { sinIdentificacion: true }),
    }));
  }

  async delPagoConClave(claveDeIdempotencia: string): Promise<PagoConClave | null> {
    const [movimiento] = await transaccionEnCurso()
      .select({
        id: movimientosDeCaja.id,
        hashDelContenido: movimientosDeCaja.hashDelContenido,
        registradoPor: movimientosDeCaja.creadoPor,
      })
      .from(movimientosDeCaja)
      .where(eq(movimientosDeCaja.claveDeIdempotencia, claveDeIdempotencia));
    if (!movimiento) return null;
    const { id, ...datos } = movimiento;
    const [primero] = await this.recibos(eq(movimientosDeCaja.id, id));
    return primero ? { ...datos, recibos: await this.delPagoDelCobro(primero.cobroId) } : null;
  }

  async delPagoDelCobro(cobroId: string): Promise<ReciboDeUnPago[]> {
    const [cobro] = await this.recibos(eq(cobros.id, cobroId));
    if (!cobro) return [];
    if (cobro.grupoDePagoId === null) return [cobro];
    return this.recibos(eq(cobros.grupoDePagoId, cobro.grupoDePagoId));
  }

  async delTurno(turnoId: string): Promise<ReciboDeUnPago[]> {
    return this.recibos(inArray(movimientosDeCaja.turnoId, [turnoId]), 'recientes');
  }

  /** Solo los cobros con un movimiento de caja que el operador ve; en un pago, el recibo de cobro va primero. */
  private async recibos(donde: SQL, orden: 'por-clase' | 'recientes' = 'por-clase') {
    const filas = await transaccionEnCurso()
      .select({
        cobroId: cobros.id,
        clienteId: cobros.clienteId,
        monto: cobros.monto,
        grupoDePagoId: cobros.grupoDePagoId,
      })
      .from(cobros)
      .innerJoin(movimientosDeCaja, eq(movimientosDeCaja.id, cobros.movimientoDeCajaId))
      .where(donde)
      .orderBy(
        ...(orden === 'recientes' ? [desc(cobros.creadoEn), asc(cobros.claseDeRecibo)] : [asc(cobros.claseDeRecibo)]),
      )
      .limit(LIMITE_DE_RECIBOS);
    return filas.map(({ monto, ...fila }) => ({ ...fila, montoCentavos: aCentavos(monto) }));
  }
}
