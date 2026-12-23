import { sql, type SQL } from 'drizzle-orm';
import type { FiltroDeMovimientos } from '../../../aplicacion/puertos/puertos-de-reportes-de-ventas.js';
import type { Rango } from '../../../dominio/reportes-de-cartera/rango.js';
import type { CierreLeido, MovimientoLeido } from '../../../dominio/reportes-de-ventas/filas-leidas.js';
import type { FotoDeCierre } from '../../../dominio/foto-de-cierre.js';
import { centavos, diaDeGuatemala, filasDe, nombreDeUsuario, numeroDe, siFiltra } from './comunes.sql.js';

type FilaDeCierre = Pick<CierreLeido, 'caja' | 'turno' | 'fecha' | 'responsable' | 'cerradoEn'> & {
  foto: FotoDeCierre;
} & Record<string, unknown>;

function cierreDe({ foto, ...fila }: FilaDeCierre, medios: ReadonlyMap<string, string>): CierreLeido {
  return {
    ...fila,
    fondoInicialCentavos: centavos(foto.fondoInicial),
    esperadoCentavos: centavos(foto.efectivoEsperado),
    contadoCentavos: centavos(foto.efectivoContado),
    diferenciaCentavos: centavos(foto.diferencia),
    diferenciaDeChequesCentavos: centavos(foto.diferenciaDeCheques),
    motivo: foto.motivoDeDiferencia,
    partidas: foto.partidas.map((p) => ({
      origen: p.origen,
      medio: medios.get(p.medioId) ?? p.clase,
      montoCentavos: centavos(p.monto),
    })),
  };
}

export async function cierres({ desde, hasta, cajaId }: Rango & { cajaId?: string | undefined }) {
  const filas = await filasDe<FilaDeCierre>(sql`
    select c.nombre as caja, ${numeroDe('t')} as turno, t.fecha_de_operacion::text as fecha,
           ${nombreDeUsuario('t.responsable_id')} as responsable, t.cerrado_en::text as "cerradoEn",
           t.foto_de_cierre as foto
      from cuentas_por_cobrar.turnos t join cuentas_por_cobrar.cajas c on c.id = t.caja_id
     where t.estado = 'cerrado' and t.fecha_de_operacion between ${desde}::date and ${hasta}::date
       ${siFiltra('t.caja_id', cajaId)}
     order by t.fecha_de_operacion, t.anio_de_numero, t.numero`);
  const nombres = await filasDe<{ id: string; nombre: string }>(
    sql`select id, nombre from cuentas_por_cobrar.medios_de_pago`,
  );
  const medios = new Map(nombres.map(({ id, nombre }) => [id, nombre]));
  return filas.map((fila) => cierreDe(fila, medios));
}

async function movimientosDonde(condicion: SQL): Promise<MovimientoLeido[]> {
  const filas = await filasDe<Record<string, unknown>>(sql`
    select ${diaDeGuatemala('m.creado_en')}::text as fecha, ${numeroDe('m')} as numero, c.nombre as caja, m.tipo,
           k.nombre as concepto, m.descripcion, p.nombre as medio, m.monto::text as monto, m.confirmacion, m.estado,
           ${nombreDeUsuario('m.creado_por')} as "registradoPor"
      from cuentas_por_cobrar.movimientos_de_caja m
      join cuentas_por_cobrar.cajas c on c.id = m.caja_id
      join cuentas_por_cobrar.medios_de_pago p on p.id = m.medio_id
      left join cuentas_por_cobrar.conceptos_de_caja k on k.id = m.concepto_id
     where ${condicion}
     order by m.creado_en`);
  return filas.map(({ monto, ...fila }) => ({
    ...(fila as unknown as MovimientoLeido),
    montoCentavos: centavos(monto),
  }));
}

export const movimientos = ({ desde, hasta, cajaId, tipo }: FiltroDeMovimientos) =>
  movimientosDonde(sql`${diaDeGuatemala('m.creado_en')} between ${desde}::date and ${hasta}::date
    ${siFiltra('m.caja_id', cajaId)} ${siFiltra('m.tipo', tipo)}`);

export const movimientosEnTransito = (cajaId?: string) =>
  movimientosDonde(sql`m.confirmacion = 'en_transito' and m.estado = 'vigente' ${siFiltra('m.caja_id', cajaId)}`);
