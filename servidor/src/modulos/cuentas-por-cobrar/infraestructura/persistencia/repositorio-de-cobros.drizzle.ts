import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CobroDeUnMovimiento,
  NuevaAplicacionDeCobro,
  RepositorioDeCobros,
} from '../../aplicacion/puertos/puertos-de-cobros.js';
import type { Cobro, CobroDeApertura, CobroNuevo } from '../../dominio/cobros/cobro.js';
import type { RetencionPorAplicar } from '../../dominio/cobros/lineas-del-cobro.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { antecedentesDeRetenciones } from './antecedentes-de-retenciones.sql.js';
import { cobros } from './cobros.tablas.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

/** Las columnas del anticipo, en plano; sin anticipo, todas nulas. */
export function columnasDelAnticipo(anticipo: CobroNuevo['anticipo']) {
  if (anticipo === null) {
    return {
      naturalezaDeAnticipo: null,
      referenciaDeContrato: null,
      fechaPactadaDePrestacion: null,
      autorizacionFelDeAnticipo: null,
      serieDeAnticipo: null,
      numeroDeAnticipo: null,
    };
  }
  return {
    naturalezaDeAnticipo: anticipo.naturaleza,
    referenciaDeContrato: anticipo.referenciaDeContrato,
    fechaPactadaDePrestacion: anticipo.fechaPactadaDePrestacion,
    autorizacionFelDeAnticipo: anticipo.dte === null ? null : anticipo.dte.autorizacionFel,
    serieDeAnticipo: anticipo.dte === null ? null : anticipo.dte.serie,
    numeroDeAnticipo: anticipo.dte === null ? null : anticipo.dte.numero,
  };
}

/** Las columnas de la caja: solo un pago en caja las lleva. */
const columnasDeCaja = (caja: CobroNuevo['caja']) => {
  if (!caja) return {};
  return 'movimientoDeCajaId' in caja ? { ...caja, tipoDeMovimientoDeCaja: 'abono_de_cartera' } : caja;
};

const textoONulo = (centavos: number | null): string | null => (centavos === null ? null : deCentavos(centavos));

/** Las columnas del cobro: dinero como texto y las del anticipo y de la caja, en plano. */
export function columnasDelCobro(nuevo: CobroNuevo | CobroDeApertura) {
  const { montoCentavos, anticipo, saldoAnteriorCentavos, saldoNuevoCentavos, ...resto } = nuevo;
  const { caja, ...cobro }: typeof resto & Pick<CobroNuevo, 'caja'> = resto;
  return {
    ...cobro,
    ...columnasDelAnticipo(anticipo),
    ...columnasDeCaja(caja),
    monto: deCentavos(montoCentavos),
    saldoAnterior: textoONulo(saldoAnteriorCentavos),
    saldoNuevo: textoONulo(saldoNuevoCentavos),
  };
}

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeCobrosDrizzle implements RepositorioDeCobros {
  async agregar(cobro: CobroNuevo | CobroDeApertura): Promise<void> {
    const { empresaId } = contextoEnCurso();
    await transaccionEnCurso()
      .insert(cobros)
      // Todo cobro nace «sin reserva»; la mora, si está encendida, la fija al terminar el registro.
      .values({ ...columnasDelCobro(cobro), reservaDeIntereses: '0.00', empresaId });
  }

  async agregarAplicaciones(
    cobro: Pick<Cobro, 'id' | 'clienteId'>,
    lineas: readonly NuevaAplicacionDeCobro[],
  ): Promise<void> {
    if (lineas.length === 0) return;
    const { empresaId } = contextoEnCurso();
    await transaccionEnCurso()
      .insert(aplicacionesDeCobros)
      .values(
        lineas.map(({ cargoId, montoCentavos, fecha }) => ({
          empresaId,
          cobroId: cobro.id,
          clienteId: cobro.clienteId,
          cargoId,
          monto: deCentavos(montoCentavos),
          fecha,
        })),
      );
  }

  /** Este repositorio no entrega recibos: los que sí, usan `RepositorioDeCobrosConReserva`. */
  async fijarReserva(_cobroId: string): Promise<void> {}

  async agregarRetenciones(
    cobro: Pick<Cobro, 'id' | 'clienteId'>,
    retenciones: readonly RetencionPorAplicar[],
  ): Promise<void> {
    if (retenciones.length === 0) return;
    const { empresaId } = contextoEnCurso();
    await transaccionEnCurso()
      .insert(retencionesAplicadas)
      .values(
        retenciones.map(({ retencionId, cargoId, montoCentavos }) => ({
          empresaId,
          cobroId: cobro.id,
          clienteId: cobro.clienteId,
          cargoId,
          retencionRecibidaId: retencionId,
          monto: deCentavos(montoCentavos),
        })),
      );
  }

  async retencionesDelCargo(cargoId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ id: retencionesAplicadas.retencionRecibidaId })
      .from(retencionesAplicadas)
      .where(
        and(
          eq(retencionesAplicadas.cargoId, cargoId),
          sql`not exists (select 1 from cuentas_por_cobrar.retenciones_aplicadas n
              where n.retencion_recibida_id = ${retencionesAplicadas.retencionRecibidaId}
                and n.cargo_id <> ${retencionesAplicadas.cargoId} and n.creado_en > ${retencionesAplicadas.creadoEn})`,
        ),
      );
    return filas.map(({ id }) => id);
  }

  antecedentesDeRetenciones = antecedentesDeRetenciones;

  async notaLigada(movimientoId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: cobros.id })
      .from(cobros)
      .where(
        and(
          eq(cobros.movimientoId, movimientoId),
          eq(cobros.forma, 'nota_ligada'),
          inArray(cobros.estado, ['vigente', 'rechazado']),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async dteDeAnticipoUsado(autorizacionFel: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: cobros.id })
      .from(cobros)
      .where(
        and(eq(cobros.autorizacionFelDeAnticipo, autorizacionFel), inArray(cobros.estado, ['vigente', 'rechazado'])),
      )
      .limit(1);
    return filas.length > 0;
  }

  async reservarClave(clave: string): Promise<{ id: string; hashDelContenido: string } | null> {
    const tx = transaccionEnCurso();
    const llave = `cuentas-por-cobrar.cobro:${contextoEnCurso().empresaId}:${clave}`;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${llave}, 0))`);
    const [fila] = await tx
      .select({ id: cobros.id, hashDelContenido: cobros.hashDelContenido })
      .from(cobros)
      .where(eq(cobros.claveDeIdempotencia, clave));
    return fila ? { id: fila.id, hashDelContenido: fila.hashDelContenido! } : null;
  }

  async delMovimiento(movimientoId: string): Promise<CobroDeUnMovimiento[]> {
    return transaccionEnCurso()
      .select({ id: cobros.id, numeroImpreso: cobros.numeroImpreso, estado: cobros.estado })
      .from(cobros)
      .where(or(eq(cobros.movimientoId, movimientoId), eq(cobros.movimientoDeRechazoId, movimientoId)));
  }
}
