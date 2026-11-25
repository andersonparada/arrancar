import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  FiltroDeInmueblesLeido,
  InmuebleParaReporte,
  LecturasDeReportesDeTenencia,
  PagadorDelIusiGuardado,
  ValorGuardadoParaReporte,
} from '../../aplicacion/puertos/lecturas-de-reportes.js';

type FilaDeInmueble = {
  id: string;
  nombre: string;
  situacion_registral: InmuebleParaReporte['situacionRegistral'];
  registro: InmuebleParaReporte['registro'];
  numero_de_finca: string | null;
  folio: string | null;
  libro: string | null;
  titularidad: InmuebleParaReporte['titularidad'];
  matricula_fiscal: string | null;
  codigo_catastral: string | null;
  localidad: string | null;
};

type FilaDeValor = {
  inmueble_id: string;
  fuente: 'matricula_fiscal' | 'catastro_municipal';
  vigente_desde: string;
  origen: string;
  valor_terreno: string | null;
  valor_construcciones: string | null;
  valor_cultivos_permanentes: string | null;
  valor_total: string;
  categoria_iusi: string | null;
  documento: string | null;
};

type FilaDePagador = {
  inmueble_id: string;
  numero: number;
  anio_de_numero: number;
  clase: PagadorDelIusiGuardado['clase'];
  lado: PagadorDelIusiGuardado['lado'];
  contraparte: string;
  iusi_a_cargo_de: PagadorDelIusiGuardado['iusiACargoDe'];
  estado: PagadorDelIusiGuardado['estado'];
  fecha_de_inicio: string;
  fecha_de_fin: string | null;
  prorroga_automatica: boolean;
  fecha_de_terminacion: string | null;
};

function aValor(fila: FilaDeValor): ValorGuardadoParaReporte {
  return {
    vigenteDesde: fila.vigente_desde,
    origen: fila.origen,
    valorTerreno: fila.valor_terreno,
    valorConstrucciones: fila.valor_construcciones,
    valorCultivosPermanentes: fila.valor_cultivos_permanentes,
    valorTotal: fila.valor_total,
    categoriaIusi: fila.categoria_iusi,
    documento: fila.documento,
  };
}

function aInmueble(fila: FilaDeInmueble, valores: Map<string, ValorGuardadoParaReporte>): InmuebleParaReporte {
  return {
    inmuebleId: fila.id,
    nombre: fila.nombre,
    situacionRegistral: fila.situacion_registral,
    registro: fila.registro,
    numeroDeFinca: fila.numero_de_finca,
    folio: fila.folio,
    libro: fila.libro,
    titularidad: fila.titularidad,
    matriculaFiscal: fila.matricula_fiscal,
    codigoCatastral: fila.codigo_catastral,
    localidadNombre: fila.localidad,
    matricula: valores.get(`${fila.id}|matricula_fiscal`) ?? null,
    catastro: valores.get(`${fila.id}|catastro_municipal`) ?? null,
  };
}

/**
 * Lee con SQL directo los inmuebles (por empresa, con el alcance opcional por localidad), el valor vigente de cada
 * serie y los contratos de las parcelas. Los contratos y las parcelas llevan el alcance por localidad: el operador
 * solo ve los de sus localidades.
 */
export class LecturasDeReportesDeTenenciaDrizzle implements LecturasDeReportesDeTenencia {
  async superficiesDeContratos(contratoIds: string[]): Promise<Map<string, string>> {
    if (contratoIds.length === 0) return new Map();
    const ids = sql.join(
      contratoIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const { rows } = await transaccionEnCurso().execute<{ contrato_id: string; superficie: string }>(sql`
      select pc.contrato_id, sum(coalesce(pc.superficie_m2, p.superficie_total_m2, 0))::text as superficie
        from parcelas.parcelas_de_contratos pc
        join parcelas.parcelas p on p.id = pc.parcela_id
       where pc.contrato_id in (${ids})
       group by pc.contrato_id`);
    return new Map(rows.map((fila) => [fila.contrato_id, fila.superficie]));
  }

  async inmueblesConValores({
    fecha,
    titularidad,
    localidadId,
  }: FiltroDeInmueblesLeido): Promise<InmuebleParaReporte[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeInmueble>(sql`
      select i.id, i.nombre, i.situacion_registral, i.registro, i.numero_de_finca, i.folio, i.libro, i.titularidad,
             i.matricula_fiscal, i.codigo_catastral, l.nombre as localidad
        from empresas.inmuebles i
        left join empresas.localidades l on l.id = i.localidad_id
       where i.activo
         and (${titularidad ?? null}::text is null or i.titularidad = ${titularidad ?? null}::text)
         and (${localidadId ?? null}::uuid is null or i.localidad_id = ${localidadId ?? null}::uuid)
       order by i.nombre`);
    const valores = await this.valoresVigentes(fecha);
    return rows.map((fila) => aInmueble(fila, valores));
  }

  async pagadoresDelIusi(): Promise<PagadorDelIusiGuardado[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDePagador>(sql`
      select distinct pi.inmueble_id, c.numero, c.anio_de_numero, c.clase, c.lado, c.contraparte, c.iusi_a_cargo_de,
             c.estado, c.fecha_de_inicio::text as fecha_de_inicio, c.fecha_de_fin::text as fecha_de_fin, c.prorroga_automatica,
             c.fecha_de_terminacion::text as fecha_de_terminacion
        from parcelas.parcelas_de_inmuebles pi
        join parcelas.parcelas_de_contratos pc on pc.parcela_id = pi.parcela_id
        join parcelas.contratos c on c.id = pc.contrato_id
       where c.estado <> 'anulado'`);
    return rows.map((fila) => ({
      inmuebleId: fila.inmueble_id,
      contratoNumero: fila.numero,
      contratoAnio: fila.anio_de_numero,
      clase: fila.clase,
      lado: fila.lado,
      contraparte: fila.contraparte,
      iusiACargoDe: fila.iusi_a_cargo_de,
      estado: fila.estado,
      fechaDeInicio: fila.fecha_de_inicio,
      fechaDeFin: fila.fecha_de_fin,
      prorrogaAutomatica: fila.prorroga_automatica,
      fechaDeTerminacion: fila.fecha_de_terminacion,
    }));
  }

  /** El de mayor `vigente_desde <= fecha` de cada fuente, por inmueble: la llave es `inmueble|fuente`. */
  private async valoresVigentes(fecha: string): Promise<Map<string, ValorGuardadoParaReporte>> {
    const { rows } = await transaccionEnCurso().execute<FilaDeValor>(sql`
      select distinct on (inmueble_id, fuente) inmueble_id, fuente, vigente_desde::text as vigente_desde, origen, valor_terreno,
             valor_construcciones, valor_cultivos_permanentes, valor_total, categoria_iusi, documento
        from empresas.valores_de_inmueble
       where vigente_desde <= ${fecha}::date
       order by inmueble_id, fuente, vigente_desde desc`);
    return new Map(rows.map((fila) => [`${fila.inmueble_id}|${fila.fuente}`, aValor(fila)]));
  }
}
