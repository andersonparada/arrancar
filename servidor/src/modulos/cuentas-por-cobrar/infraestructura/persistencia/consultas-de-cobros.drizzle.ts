import { and, asc, count, desc, eq, getTableColumns, gte, inArray, lt, lte, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { clientes } from '../../../terceros/infraestructura/persistencia/clientes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  AplicacionLeida,
  ConsultasDeCobros,
  FilaDeCobro,
  FiltroDeCobros,
  OrigenDeVentaDelCobro,
  PaginacionDeCobros,
  RetencionLeida,
} from '../../aplicacion/puertos/puertos-de-cobros.js';
import { documentos as documentosDeLibroDeVentas } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import type { AjusteDeSaldo } from '../../dominio/ajuste-de-saldo.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { devoluciones, devolucionesDeSaldo } from './devoluciones.tablas.js';
import { ajusteDeFila } from './repositorio-de-ajustes.drizzle.js';
import { cobroDeFila } from './cobro.mapeador.js';
import { aLineaLeida, columnasLeidas } from './lineas-de-cobro-leidas.js';
import { cobros } from './cobros.tablas.js';
import { depositosDeEfectivo } from './depositos-de-efectivo.tablas.js';
import { depositosDeEfectivoRecibos } from './depositos-de-efectivo-recibos.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { origenDeVentaDeLosCobros } from './origen-de-venta-de-cobros.drizzle.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';

const documentosDelLibro = alias(documentosDeLibroDeVentas, 'documento_del_libro');

const columnasDelDocumento = {
  serie: documentosDeCartera.serie,
  numero: documentosDeCartera.numero,
  tipo: documentosDeCartera.tipo,
  autorizacionFel: documentosDelLibro.autorizacionFel,
};

const aplicado = sql<string>`coalesce((select sum(a.monto) from ${aplicacionesDeCobros} a where a.cobro_id = ${cobros.id} and a.vigente), 0)::text`;
const retenido = sql<string>`coalesce((select sum(r.monto) from ${retencionesAplicadas} r where r.cobro_id = ${cobros.id} and r.vigente), 0)::text`;

const devuelto = sql<string>`coalesce((select sum(v.monto) from ${devolucionesDeSaldo} v where v.cobro_id = ${cobros.id} and v.vigente), 0)::text`;

/** Lo que se devolvió en efectivo, fuera de Bancos, de un recibo directo hasta esa fecha: ya no está por depositar. */
const devueltoSinBancos = (hasta: string) => sql`coalesce((
  select sum(v.monto) from ${devolucionesDeSaldo} v
  join ${devoluciones} d on d.id = v.devolucion_id
  where v.cobro_id = ${cobros.id} and v.vigente and d.movimiento_id is null and d.fecha <= ${hasta}
), 0)`;

/**
 * A esa fecha el recibo todavía no estaba en el banco: ningún depósito suyo era de esa fecha o antes sin estar ya anulado
 * (la liga histórica sobrevive a la anulación: entre el depósito y su anulación el efectivo sí estaba depositado).
 */
const sinDepositarAl = (hasta: string) => sql`not exists (
  select 1 from ${depositosDeEfectivoRecibos} r
  join ${depositosDeEfectivo} d on d.id = r.deposito_id
  where r.cobro_id = ${cobros.id} and d.fecha <= ${hasta}
    and (d.estado = 'vigente' or d.fecha_de_anulacion > ${hasta})
)`;

/** Las condiciones de la lista; lo que no viene en el filtro no limita. */
function condicionesDe(filtro: FiltroDeCobros): (SQL | undefined)[] {
  return [
    filtro.clienteId ? eq(cobros.clienteId, filtro.clienteId) : undefined,
    filtro.forma ? eq(cobros.forma, filtro.forma) : undefined,
    filtro.medio ? eq(cobros.medio, filtro.medio) : undefined,
    filtro.estado ? eq(cobros.estado, filtro.estado) : undefined,
    filtro.desde ? gte(cobros.fecha, filtro.desde) : undefined,
    filtro.hasta ? lte(cobros.fecha, filtro.hasta) : undefined,
  ];
}

type FilaLeida = typeof cobros.$inferSelect & {
  clienteNombre: string;
  registradoPor: string | null;
  aplicadoTexto: string;
  retenidoTexto: string;
  devueltoTexto: string;
};

function aFila(leida: FilaLeida): FilaDeCobro {
  const { clienteNombre, registradoPor, aplicadoTexto, retenidoTexto, devueltoTexto, ...fila } = leida;
  const cobro = cobroDeFila(fila);
  const aplicadoCentavos = aCentavos(aplicadoTexto);
  const devueltoCentavos = aCentavos(devueltoTexto);
  const aFavor = cobro.estado === 'vigente' ? cobro.montoCentavos - aplicadoCentavos - devueltoCentavos : 0;
  return {
    cobro,
    clienteNombre,
    registradoPor,
    aplicadoCentavos,
    retenidoCentavos: aCentavos(retenidoTexto),
    devueltoCentavos,
    saldoAFavorCentavos: aFavor,
  };
}

/** Lista y ficha de los cobros, con lo aplicado, lo retenido y lo que queda a favor calculados al leer (RLS por empresa). */
export class ConsultasDeCobrosDrizzle implements ConsultasDeCobros {
  async listar(filtro: FiltroDeCobros, { pagina, limite }: PaginacionDeCobros) {
    const donde = and(...condicionesDe(filtro));
    const [filas, [total]] = await Promise.all([
      this.seleccionar(donde)
        .orderBy(desc(cobros.fecha), desc(cobros.creadoEn))
        .limit(limite)
        .offset((pagina - 1) * limite),
      transaccionEnCurso().select({ total: count() }).from(cobros).where(donde),
    ]);
    return { filas: filas.map(aFila), total: total?.total ?? 0 };
  }

  async buscar(id: string): Promise<FilaDeCobro | null> {
    const [fila] = await this.seleccionar(eq(cobros.id, id));
    return fila ? aFila(fila) : null;
  }

  async nombreDelCliente(clienteId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: terceros.nombreMostrar })
      .from(clientes)
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(eq(clientes.id, clienteId));
    return fila?.nombre ?? null;
  }

  async aplicacionesDe(cobroId: string): Promise<AplicacionLeida[]> {
    const filas = await transaccionEnCurso()
      .select({
        ...columnasLeidas(aplicacionesDeCobros),
        ...columnasDelDocumento,
      })
      .from(aplicacionesDeCobros)
      .innerJoin(documentosDeCartera, eq(documentosDeCartera.id, aplicacionesDeCobros.cargoId))
      .leftJoin(documentosDelLibro, eq(documentosDelLibro.id, documentosDeCartera.documentoId))
      .where(eq(aplicacionesDeCobros.cobroId, cobroId))
      .orderBy(asc(aplicacionesDeCobros.creadoEn), asc(aplicacionesDeCobros.id));
    return filas.map(aLineaLeida);
  }

  async retencionesDe(cobroId: string): Promise<RetencionLeida[]> {
    const filas = await transaccionEnCurso()
      .select({
        ...columnasLeidas(retencionesAplicadas),
        retencionRecibidaId: retencionesAplicadas.retencionRecibidaId,
        ...columnasDelDocumento,
      })
      .from(retencionesAplicadas)
      .innerJoin(documentosDeCartera, eq(documentosDeCartera.id, retencionesAplicadas.cargoId))
      .leftJoin(documentosDelLibro, eq(documentosDelLibro.id, documentosDeCartera.documentoId))
      .where(eq(retencionesAplicadas.cobroId, cobroId))
      .orderBy(asc(retencionesAplicadas.creadoEn), asc(retencionesAplicadas.id));
    return filas.map((fila) => ({ ...aLineaLeida(fila), retencionRecibidaId: fila.retencionRecibidaId }));
  }

  async ajustesDe(cobroId: string): Promise<AjusteDeSaldo[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(ajustesDeSaldo)
      .where(eq(ajustesDeSaldo.cobroId, cobroId))
      .orderBy(asc(ajustesDeSaldo.creadoEn), asc(ajustesDeSaldo.id));
    return filas.map(ajusteDeFila);
  }

  async directosDelRango({ desde, hasta }: { desde: string; hasta: string }): Promise<FilaDeCobro[]> {
    const donde = and(
      eq(cobros.forma, 'directo'),
      eq(cobros.estado, 'vigente'),
      gte(cobros.fecha, desde),
      lte(cobros.fecha, hasta),
    );
    const filas = await this.seleccionar(donde).orderBy(asc(cobros.fecha), asc(cobros.numero));
    return filas.map(aFila);
  }

  async valoresPorDepositarAl(hasta: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: sql<string>`coalesce(sum(${cobros.monto} - ${devueltoSinBancos(hasta)}), 0)::text` })
      .from(cobros)
      .where(
        and(
          eq(cobros.forma, 'directo'),
          eq(cobros.estado, 'vigente'),
          inArray(cobros.medio, ['efectivo', 'cheque']),
          lte(cobros.fecha, hasta),
          sinDepositarAl(hasta),
        ),
      );
    return aCentavos(fila?.total ?? '0');
  }

  origenDeVentaDe(cobroIds: readonly string[]): Promise<Map<string, OrigenDeVentaDelCobro>> {
    return origenDeVentaDeLosCobros(cobroIds);
  }

  async anticiposDeServicioVencidos(hoy: string): Promise<FilaDeCobro[]> {
    const donde = and(
      eq(cobros.estado, 'vigente'),
      eq(cobros.naturalezaDeAnticipo, 'servicio'),
      lt(cobros.fechaPactadaDePrestacion, hoy),
    );
    const filas = await this.seleccionar(donde).orderBy(asc(cobros.fechaPactadaDePrestacion), asc(cobros.numero));
    return filas.map(aFila).filter(({ saldoAFavorCentavos }) => saldoAFavorCentavos > 0);
  }

  private seleccionar(donde: SQL | undefined) {
    return transaccionEnCurso()
      .select({
        ...getTableColumns(cobros),
        clienteNombre: terceros.nombreMostrar,
        registradoPor: sql<
          string | null
        >`(select nullif(trim(u.nombres || ' ' || u.apellidos), '') from ${usuarios} u where u.id = ${cobros.creadoPor})`,
        aplicadoTexto: aplicado,
        retenidoTexto: retenido,
        devueltoTexto: devuelto,
      })
      .from(cobros)
      .innerJoin(clientes, eq(clientes.id, cobros.clienteId))
      .innerJoin(terceros, eq(terceros.id, clientes.terceroId))
      .where(donde);
  }
}
