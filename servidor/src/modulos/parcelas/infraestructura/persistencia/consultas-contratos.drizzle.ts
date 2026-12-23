import { and, desc, eq, getTableColumns, gte, ilike, inArray, isNull, lte, ne, or, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ContratoDto, FiltrosDeContratos, ParcelaDeContratoDto } from '../../aplicacion/dto/contrato.dto.js';
import type { ConsultasContratos, ContratoQueTraslapa } from '../../aplicacion/puertos/contratos.js';
import { mapeadorDeContrato } from './contrato.mapeador.js';
import { contratos } from './contratos.tablas.js';
import { parcelasDeContratos } from './parcelas-de-contratos.tablas.js';
import { parcelas } from './parcelas.tablas.js';

/** Los escapes de LIKE, para que `%` y `_` escritos por el usuario sean letras normales. */
const comoTexto = (texto: string) => `%${texto.replace(/[\\%_]/g, '\\$&')}%`;

function condicionesDeIgualdad(filtros: FiltrosDeContratos): Array<SQL | undefined> {
  return [
    filtros.localidadId ? eq(contratos.localidadId, filtros.localidadId) : undefined,
    filtros.lado ? eq(contratos.lado, filtros.lado) : undefined,
    filtros.clase ? eq(contratos.clase, filtros.clase) : undefined,
    filtros.estado ? eq(contratos.estado, filtros.estado) : undefined,
    filtros.contraparteId ? eq(contratos.contraparteId, filtros.contraparteId) : undefined,
    filtros.venceAntesDe ? lte(contratos.fechaDeFin, filtros.venceAntesDe) : undefined,
  ];
}

const contratosDeLasParcelas = (parcelaIds: readonly string[]) =>
  inArray(
    contratos.id,
    transaccionEnCurso()
      .select({ id: parcelasDeContratos.contratoId })
      .from(parcelasDeContratos)
      .where(inArray(parcelasDeContratos.parcelaId, [...parcelaIds])),
  );

/** El texto busca en el nombre de la contraparte y, si es un número entero, también en el número del contrato. */
function condicionDeTexto(texto: string): SQL | undefined {
  const numero = Number(texto);
  return or(
    ilike(contratos.contraparte, comoTexto(texto)),
    Number.isInteger(numero) ? eq(contratos.numero, numero) : undefined,
  );
}

function condicionesDe(filtros: FiltrosDeContratos): SQL[] {
  const condiciones = [
    ...condicionesDeIgualdad(filtros),
    filtros.parcelaId ? contratosDeLasParcelas([filtros.parcelaId]) : undefined,
    filtros.texto ? condicionDeTexto(filtros.texto) : undefined,
  ];
  return condiciones.filter((condicion): condicion is SQL => condicion !== undefined);
}

/** Los contratos solo se leen por esta tabla, que lleva el alcance por localidad: las parcelas y los usos cuelgan de ella. */
export class ConsultasContratosDrizzle implements ConsultasContratos {
  listar(filtros: FiltrosDeContratos): Promise<ContratoDto[]> {
    return this.listarDonde(condicionesDe(filtros));
  }

  async recibidosSobre(parcelaIds: readonly string[]): Promise<ContratoDto[]> {
    if (parcelaIds.length === 0) return [];
    return this.listarDonde([
      eq(contratos.lado, 'recibido'),
      ne(contratos.estado, 'anulado'),
      contratosDeLasParcelas(parcelaIds),
    ]);
  }

  private async listarDonde(condiciones: SQL[]): Promise<ContratoDto[]> {
    const filas = await this.consulta()
      .where(and(...condiciones))
      .orderBy(desc(contratos.fechaDeInicio), desc(contratos.numero));
    const parcelasPorContrato = await this.parcelasDe(filas.map(({ fila }) => fila.id));
    return filas.map(({ fila, ...nombres }) =>
      mapeadorDeContrato.aDto(fila, { ...nombres, parcelas: parcelasPorContrato.get(fila.id) ?? [] }),
    );
  }

  async obtener(contratoId: string): Promise<ContratoDto> {
    const [encontrado] = await this.consulta().where(eq(contratos.id, contratoId));
    if (!encontrado) throw new RecursoNoEncontrado('El contrato');
    const parcelasPorContrato = await this.parcelasDe([contratoId]);
    const { fila, ...nombres } = encontrado;
    return mapeadorDeContrato.aDto(fila, {
      ...nombres,
      parcelas: parcelasPorContrato.get(contratoId) ?? [],
    });
  }

  async recibidosQueTraslapan(consulta: {
    contratoId: string;
    parcelaIds: string[];
    desde: string;
    hasta: string | null;
  }): Promise<ContratoQueTraslapa[]> {
    if (consulta.parcelaIds.length === 0) return [];
    return transaccionEnCurso()
      .select({ contratoId: contratos.id, numero: contratos.numero, parcelaCodigo: parcelas.codigo })
      .from(contratos)
      .innerJoin(parcelasDeContratos, eq(parcelasDeContratos.contratoId, contratos.id))
      .innerJoin(parcelas, eq(parcelas.id, parcelasDeContratos.parcelaId))
      .where(
        and(
          eq(contratos.lado, 'recibido'),
          eq(contratos.estado, 'vigente'),
          ne(contratos.id, consulta.contratoId),
          inArray(parcelasDeContratos.parcelaId, consulta.parcelaIds),
          or(isNull(contratos.fechaDeFin), gte(contratos.fechaDeFin, consulta.desde)),
          consulta.hasta ? lte(contratos.fechaDeInicio, consulta.hasta) : undefined,
        ),
      )
      .orderBy(contratos.numero, parcelas.codigo);
  }

  private consulta() {
    return transaccionEnCurso()
      .select({
        fila: getTableColumns(contratos),
        localidadNombre: localidades.nombre,
        articuloNombre: articulos.nombre,
        unidadDeEspecieNombre: unidades.nombre,
      })
      .from(contratos)
      .innerJoin(localidades, eq(contratos.localidadId, localidades.id))
      .leftJoin(articulos, eq(contratos.articuloId, articulos.id))
      .leftJoin(unidades, eq(contratos.unidadDeEspecieId, unidades.id));
  }

  private async parcelasDe(contratoIds: string[]): Promise<Map<string, ParcelaDeContratoDto[]>> {
    const porContrato = new Map<string, ParcelaDeContratoDto[]>();
    if (contratoIds.length === 0) return porContrato;
    const filas = await transaccionEnCurso()
      .select({
        contratoId: parcelasDeContratos.contratoId,
        parcelaId: parcelas.id,
        codigo: parcelas.codigo,
        nombre: parcelas.nombre,
        superficieM2: parcelasDeContratos.superficieM2,
      })
      .from(parcelasDeContratos)
      .innerJoin(parcelas, eq(parcelas.id, parcelasDeContratos.parcelaId))
      .where(inArray(parcelasDeContratos.contratoId, contratoIds))
      .orderBy(parcelas.codigo);
    for (const { contratoId, ...parcela } of filas) {
      porContrato.set(contratoId, [...(porContrato.get(contratoId) ?? []), parcela]);
    }
    return porContrato;
  }
}
