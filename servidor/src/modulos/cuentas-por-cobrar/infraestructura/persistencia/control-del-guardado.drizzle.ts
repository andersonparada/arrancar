import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AjusteLeido,
  ConsultasDelControlDelGuardado,
  ConteoLeido,
  SalidaLeida,
} from '../../aplicacion/puertos/puertos-del-control-del-guardado.js';
import { anotadoDespuesDeUnAjuste } from './anotado-despues-de-un-ajuste.consulta.js';
import { nombreDe } from './directos-del-rango.consulta.js';

type Rango = { desde: string; hasta: string };

const filasDe = async (consulta: SQL) => (await transaccionEnCurso().execute<Record<string, unknown>>(consulta)).rows;

const enElRango = (columna: SQL, { desde, hasta }: Rango) => sql`${columna} between ${desde}::date and ${hasta}::date`;

async function salidas(rango: Rango): Promise<SalidaLeida[]> {
  const filas = await filasDe(sql`
    select s.fecha::text as fecha, concat_ws('-', nullif(s.anio_de_numero, 0), s.numero) as numero, s.destino,
      s.efectivo::text as monto, s.entregado_a as "entregadoA", c.nombre as concepto,
      s.tipo_de_comprobante as "tipoDeComprobante", s.numero_de_comprobante as "numeroDeComprobante",
      s.banco, s.cuenta, s.boleta, s.motivo, ${nombreDe(sql`s.creado_por`)} as "registradaPor",
      s.fecha_de_anulacion::text as "fechaDeAnulacion", s.motivo_de_anulacion as "motivoDeAnulacion"
    from cuentas_por_cobrar.salidas_de_valores s
    left join cuentas_por_cobrar.conceptos_de_caja c on c.id = s.concepto_id
    where ${enElRango(sql`s.fecha`, rango)} or ${enElRango(sql`s.fecha_de_anulacion`, rango)}
    order by s.fecha, s.anio_de_numero, s.numero`);
  return filas.map(({ monto, ...fila }) => ({
    ...(fila as unknown as SalidaLeida),
    montoCentavos: aCentavos(String(monto)),
  }));
}

async function conteos(rango: Rango): Promise<ConteoLeido[]> {
  const filas = await filasDe(sql`
    select x.fecha::text as fecha, to_char(x.contado_en at time zone 'America/Guatemala', 'HH24:MI') as hora,
      ${nombreDe(sql`x.creado_por`)} as "registradoPor", x.contado_por as "contadoPor",
      x.efectivo_contado::text as contado, x.efectivo_esperado::text as esperado
    from cuentas_por_cobrar.conteos_de_valores x
    where ${enElRango(sql`x.fecha`, rango)} order by x.contado_en`);
  return filas.map(({ contado, esperado, ...fila }) => ({
    ...(fila as unknown as ConteoLeido),
    contadoCentavos: aCentavos(String(contado)),
    esperadoCentavos: aCentavos(String(esperado)),
  }));
}

async function ajustes(rango: Rango): Promise<AjusteLeido[]> {
  const filas = await filasDe(sql`
    select a.fecha::text as fecha, a.tipo, a.monto::text as monto, a.motivo,
      ${nombreDe(sql`a.creado_por`)} as "registradoPor", a.creado_por = x.creado_por as "hechoPorUnaSolaPersona",
      a.fecha_de_anulacion::text as "fechaDeAnulacion", ${nombreDe(sql`a.anulado_por`)} as "anuladoPor",
      a.motivo_de_anulacion as "motivoDeAnulacion"
    from cuentas_por_cobrar.ajustes_de_conteo a
    join cuentas_por_cobrar.conteos_de_valores x on x.id = a.conteo_id
    where ${enElRango(sql`a.fecha`, rango)} or ${enElRango(sql`a.fecha_de_anulacion`, rango)}
    order by x.contado_en, a.tipo`);
  return filas.map(({ monto, ...fila }) => ({
    ...(fila as unknown as AjusteLeido),
    montoCentavos: aCentavos(String(monto)),
  }));
}

export class ControlDelGuardadoDrizzle implements ConsultasDelControlDelGuardado {
  readonly salidas = salidas;
  readonly conteos = conteos;
  readonly ajustes = ajustes;
  readonly anotadoDespuesDeUnAjuste = anotadoDespuesDeUnAjuste;
}
