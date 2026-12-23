import { and, asc, eq, getTableColumns, ilike, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { CuadrillaDto, FiltroDeCuadrillas } from '../../aplicacion/dto/cuadrilla.dto.js';
import type { ConsultasDeCuadrillas, ResumenDeJornadas } from '../../aplicacion/puertos/puertos-de-cuadrillas.js';
import {
  avisosDeCuadrilla,
  datosQueFaltanDelPlazo,
  motivosDeIntermediario,
  TEXTOS_DE_MOTIVOS,
} from '../../dominio/cuadrillas/avisos-de-cuadrilla.js';
import { PoliticaDeTrabajadoresEnConfiguracion } from '../politica-de-trabajadores-en-configuracion.js';
import { cuadrillas } from './cuadrillas.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';
import { jornadasDeCuadrilla } from './jornadas-de-cuadrilla.tablas.js';
import { puestos } from './puestos.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const contratista = alias(terceros, 'contratista');
const encargado = alias(terceros, 'encargado');

const sinRepartir = sql<number>`(select count(*)::int from ${jornadasDeCuadrilla} j
  where j.cuadrilla_id = ${cuadrillas.id} and j.clase = 'propia' and j.estado = 'vigente' and j.repartida_en is null)`;
const ultimaJornada = sql<string | null>`(select max(j.fecha)::text from ${jornadasDeCuadrilla} j
  where j.cuadrilla_id = ${cuadrillas.id} and j.estado = 'vigente')`;

function seleccionar(condicion: SQL | undefined) {
  return transaccionEnCurso()
    .select({
      ...getTableColumns(cuadrillas),
      localidadNombre: localidades.nombre,
      grupoDePagoNombre: gruposDePago.nombre,
      puestoNombre: puestos.nombre,
      naturaleza: puestos.naturalezaDeLaLabor,
      encargadoNombre: encargado.nombreMostrar,
      contratistaNombre: contratista.nombreMostrar,
      jornadasSinRepartir: sinRepartir,
      ultimaJornada,
    })
    .from(cuadrillas)
    .leftJoin(localidades, eq(localidades.id, cuadrillas.localidadId))
    .leftJoin(gruposDePago, eq(gruposDePago.id, cuadrillas.grupoDePagoId))
    .leftJoin(puestos, eq(puestos.id, cuadrillas.puestoId))
    .leftJoin(trabajadores, eq(trabajadores.id, cuadrillas.encargadoTrabajadorId))
    .leftJoin(encargado, eq(encargado.id, trabajadores.terceroId))
    .leftJoin(contratista, eq(contratista.id, cuadrillas.contratistaTerceroId))
    .where(condicion)
    .orderBy(asc(cuadrillas.nombre));
}

type Fila = Awaited<ReturnType<typeof seleccionar>>[number];

const modalidadTemporal = () =>
  new PoliticaDeTrabajadoresEnConfiguracion().modalidadTemporalPredeterminada(contextoEnCurso());

function aDto(fila: Fila, modalidad: 'hecho' | 'fecha'): CuadrillaDto {
  const { empresaId, cuentaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, naturaleza, ...datos } = fila;
  const plazo = { naturalezaDelPuesto: naturaleza, modalidadTemporal: modalidad };
  return {
    ...datos,
    avisos: avisosDeCuadrilla(datos, plazo),
    faltaParaElPlazo: datosQueFaltanDelPlazo(datos, plazo),
    motivosDeIntermediario: motivosDeIntermediario(datos).map((motivo) => TEXTOS_DE_MOTIVOS[motivo]),
  };
}

function condicionesDe(filtro: FiltroDeCuadrillas): SQL | undefined {
  const { estado, clase, localidadId, grupoDePagoId, texto } = filtro;
  return and(
    estado === undefined ? undefined : eq(cuadrillas.estado, estado),
    clase === undefined ? undefined : eq(cuadrillas.clase, clase),
    localidadId === undefined ? undefined : eq(cuadrillas.localidadId, localidadId),
    grupoDePagoId === undefined ? undefined : eq(cuadrillas.grupoDePagoId, grupoDePagoId),
    texto === undefined ? undefined : ilike(cuadrillas.nombre, `%${texto.replace(/[%_\\]/g, '\\$&')}%`),
  );
}

export class ConsultasDeCuadrillasDrizzle implements ConsultasDeCuadrillas {
  async listar(filtro: FiltroDeCuadrillas): Promise<CuadrillaDto[]> {
    const modalidad = await modalidadTemporal();
    return (await seleccionar(condicionesDe(filtro))).map((fila) => aDto(fila, modalidad));
  }

  async obtener(cuadrillaId: string): Promise<CuadrillaDto> {
    const [fila] = await seleccionar(eq(cuadrillas.id, cuadrillaId));
    if (!fila) throw new RecursoNoEncontrado('La cuadrilla');
    return aDto(fila, await modalidadTemporal());
  }

  async resumenDeJornadas(cuadrillaId: string): Promise<ResumenDeJornadas> {
    const resultado = await transaccionEnCurso().execute<Record<string, string | number | null>>(sql`
      select min(fecha)::text as primera, max(fecha)::text as ultima, count(*)::int as total,
             (count(*) filter (where clase = 'propia' and repartida_en is null))::int as sin_repartir
        from planilla.jornadas_de_cuadrilla
       where cuadrilla_id = ${cuadrillaId} and estado = 'vigente'`);
    const fila = resultado.rows[0]!;
    return {
      primera: fila.primera as string | null,
      ultima: fila.ultima as string | null,
      total: Number(fila.total),
      sinRepartir: Number(fila.sin_repartir),
    };
  }
}
