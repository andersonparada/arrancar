import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeCorrecciones } from '../../aplicacion/puertos/entorno-de-ajustes.js';
import type { SalidaCorregible } from '../../dominio/correccion-de-salida.js';
import type { EntradaParaSobrante, OrigenDeEntrada } from '../../dominio/costeo/ultima-entrada.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import type { DestinoDeSalida } from '../../dominio/documento.js';

type FilaDeSalida = {
  movimiento_id: string;
  documento_id: string;
  clase: string;
  articulo_id: string;
  lote_id: string | null;
  bodega_id: string;
  fecha: string;
  vigente: boolean;
  cantidad: string;
  costo_total: string;
  ya_corregido: string;
  destino: DestinoDeSalida | null;
  concepto_de_gasto_id: string | null;
  localidad_id: string | null;
  departamento_id: string | null;
  activo_fijo_id: string | null;
  causa: string | null;
  con_soporte: boolean | null;
};

type FilaDeEntrada = {
  fecha: string;
  secuencia: string;
  cantidad: string;
  costo_total: string;
  repartos: string;
  clase: string;
  causa: string | null;
  tiene_origen: boolean;
};

const sinSigno = (texto: string): string => texto.replace(/^-/, '');

function aSalida(fila: FilaDeSalida): SalidaCorregible {
  return {
    movimientoId: fila.movimiento_id,
    documentoId: fila.documento_id,
    claseDelDocumento: fila.clase,
    articuloId: fila.articulo_id,
    loteId: fila.lote_id,
    bodegaId: fila.bodega_id,
    fecha: fila.fecha,
    vigente: fila.vigente,
    cantidad: aDiezmilesimas(sinSigno(fila.cantidad)),
    costoTotal: aCentavosEnteros(sinSigno(fila.costo_total)),
    yaCorregido: aDiezmilesimas(fila.ya_corregido),
    destino: fila.destino,
    conceptoDeGastoId: fila.concepto_de_gasto_id,
    localidadId: fila.localidad_id,
    departamentoId: fila.departamento_id,
    activoFijoId: fila.activo_fijo_id,
    causa: fila.causa,
    conSoporte: fila.con_soporte,
  };
}

/** De dónde viene una entrada, para saber si tiene «costo real» (V-5): los sobrantes y los errores de registro no. */
function origenDe(fila: FilaDeEntrada): OrigenDeEntrada {
  if (fila.clase === 'recepcion_de_compra') return 'recepcion';
  if (fila.clase === 'saldo_inicial') return 'saldo_inicial';
  if (fila.clase === 'ajuste') return fila.tiene_origen ? 'error_de_registro' : 'sobrante';
  if (fila.clase === 'entrada_de_traslado') return 'traslado';
  return fila.causa === 'donacion_recibida' ? 'donacion' : 'entrada_manual';
}

function aEntrada(fila: FilaDeEntrada): EntradaParaSobrante {
  return {
    fecha: fila.fecha,
    secuencia: Number(fila.secuencia),
    origen: origenDe(fila),
    cantidad: aDiezmilesimas(fila.cantidad),
    costoTotal: aCentavosEnteros(fila.costo_total),
    repartos: aCentavosEnteros(fila.repartos),
  };
}

/**
 * Lo que el kardex sabe de las salidas que corrige un error de registro y de las entradas que sirven de costo a un
 * sobrante. La salida se lee unida a su documento: si el usuario no ve su bodega, no la encuentra.
 */
export class ConsultasDeCorreccionesDrizzle implements ConsultasDeCorrecciones {
  async salida(movimientoId: string): Promise<SalidaCorregible | null> {
    const { rows } = await transaccionEnCurso().execute<FilaDeSalida>(sql`
      select m.id as movimiento_id, m.documento_id, d.clase, m.articulo_id, m.lote_id, m.bodega_id, m.fecha::text as fecha,
             (m.vigente and d.estado = 'vigente') as vigente, m.cantidad::text as cantidad,
             m.costo_total::text as costo_total, d.destino, d.concepto_de_gasto_id, d.localidad_id,
             d.departamento_id, d.activo_fijo_id, coalesce(d.causa, f.causa) as causa, f.con_soporte,
             coalesce((select sum(c.cantidad) from inventarios.movimientos c
                        where c.movimiento_de_origen_id = m.id and c.tipo = 'entrada' and c.vigente), 0)::text as ya_corregido
        from inventarios.movimientos m
        join inventarios.documentos d on d.id = m.documento_id
        left join lateral (
          select l.causa, l.con_soporte from inventarios.lineas_de_ajuste l
           where l.ajuste_id = d.ajuste_id
             and (l.movimiento_id = m.id
                  or (l.movimiento_id is null and l.articulo_id = m.articulo_id
                      and l.lote_id is not distinct from m.lote_id and l.cantidad = m.cantidad))
           order by l.movimiento_id nulls last, l.orden
           limit 1) f on true
       where m.id = ${movimientoId}::uuid and m.tipo = 'salida'`);
    return rows[0] ? aSalida(rows[0]) : null;
  }

  async documentoConCorrecciones(documentoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute(sql`
      select 1
        from inventarios.movimientos c
        join inventarios.movimientos origen on origen.id = c.movimiento_de_origen_id
       where origen.documento_id = ${documentoId}::uuid and c.tipo = 'entrada' and c.vigente
       limit 1`);
    return rows.length > 0;
  }

  /** Por la función `inventarios.entradas_del_articulo`: las de todas las bodegas, vea o no el usuario sus documentos. */
  async entradasDelArticulo(articuloId: string): Promise<EntradaParaSobrante[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeEntrada>(sql`
      select fecha::text as fecha, secuencia::text as secuencia, cantidad::text as cantidad,
             costo_total::text as costo_total, clase, causa, tiene_origen, repartos::text as repartos
        from inventarios.entradas_del_articulo(${articuloId}::uuid)`);
    return rows.map(aEntrada);
  }
}
