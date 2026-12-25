import { and, asc, desc, eq, isNotNull, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import type { CompraYaContadaDto, FiltrosDeComprasYaContadas } from '../../aplicacion/dto/compra-ya-contada.dto.js';
import type {
  CicloConSaldoInicial,
  ConsultasDeComprasYaContadas,
} from '../../aplicacion/puertos/compras-ya-contadas.js';
import { ciclos } from './ciclos.tablas.js';
import { comprasYaContadas } from './compras-ya-contadas.tablas.js';

const COLUMNAS = {
  marca: comprasYaContadas,
  cicloCodigo: ciclos.codigo,
  serie: documentos.serie,
  numero: documentos.numero,
  proveedorNombre: documentos.nombreEmisor,
  nombres: usuarios.nombres,
  apellidos: usuarios.apellidos,
};

const numeroDe = ({ serie, numero }: { serie: string | null; numero: string }) =>
  serie ? `${serie}-${numero}` : numero;

function consulta() {
  return transaccionEnCurso()
    .select(COLUMNAS)
    .from(comprasYaContadas)
    .innerJoin(ciclos, eq(ciclos.id, comprasYaContadas.cicloId))
    .innerJoin(documentos, eq(documentos.id, comprasYaContadas.documentoDeCompraId))
    .leftJoin(usuarios, eq(usuarios.id, comprasYaContadas.creadoPor));
}

type FilaConNombres = Awaited<ReturnType<typeof consulta>>[number];

function aDto({ marca, cicloCodigo, nombres, apellidos, ...documento }: FilaConNombres): CompraYaContadaDto {
  return {
    id: marca.id,
    cicloId: marca.cicloId,
    cicloCodigo,
    localidadId: marca.localidadId,
    documentoDeCompraId: marca.documentoDeCompraId,
    documento: numeroDe(documento),
    proveedorNombre: documento.proveedorNombre,
    fechaDelOrigen: marca.fechaDelOrigen,
    monto: marca.monto,
    estado: marca.estado,
    registradoEn: marca.creadoEn.toISOString(),
    registradoPorNombre: nombres ? `${nombres} ${apellidos}`.trim() : null,
    fechaDeAnulacion: marca.fechaDeAnulacion,
    motivoDeAnulacion: marca.motivoDeAnulacion,
    avisos: [],
  };
}

function condiciones(filtros: FiltrosDeComprasYaContadas): SQL[] {
  const lista: SQL[] = [];
  if (filtros.cicloId) lista.push(eq(comprasYaContadas.cicloId, filtros.cicloId));
  if (filtros.localidadId) lista.push(eq(comprasYaContadas.localidadId, filtros.localidadId));
  if (!filtros.incluirAnuladas) lista.push(eq(comprasYaContadas.estado, 'vigente'));
  return lista;
}

/** Las marcas con el ciclo, la compra y quién la hizo; la RLS limita empresa y localidad. */
export class ConsultasDeComprasYaContadasDrizzle implements ConsultasDeComprasYaContadas {
  async listar(filtros: FiltrosDeComprasYaContadas): Promise<CompraYaContadaDto[]> {
    const filas = await consulta()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(comprasYaContadas.creadoEn));
    return filas.map(aDto);
  }

  async obtener(id: string): Promise<CompraYaContadaDto> {
    const [fila] = await consulta().where(eq(comprasYaContadas.id, id));
    if (!fila) throw new RecursoNoEncontrado('La marca');
    return aDto(fila);
  }

  async documentoDe(documentoId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ serie: documentos.serie, numero: documentos.numero })
      .from(documentos)
      .where(eq(documentos.id, documentoId));
    return fila ? numeroDe(fila) : '';
  }

  ciclosConSaldo(): Promise<CicloConSaldoInicial[]> {
    return transaccionEnCurso()
      .select({ cicloId: ciclos.id, localidadId: ciclos.localidadId, codigo: ciclos.codigo, nombre: ciclos.nombre })
      .from(ciclos)
      .where(isNotNull(ciclos.saldoInicialEn))
      .orderBy(asc(ciclos.codigo));
  }
}
