import { gte, lte, eq, type SQL } from 'drizzle-orm';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { FiltrosDeDescartadas } from '../../aplicacion/dto/descartadas.dto.js';
import type { FilaDescartada } from '../../aplicacion/puertos/consultas-de-descartadas.js';
import { aCentavosEnteros } from '../../dominio/decimales.js';
import { costoDeLineaSql } from './sql-de-lineas-de-compra.js';

/** Lo que las dos clases de descartadas dicen de la línea, su documento y quién la descartó. */
export const columnasDeLaLinea = {
  numeroDeLinea: lineasDeDocumento.numero,
  tipoDeDocumento: documentos.tipo,
  serie: documentos.serie,
  numero: documentos.numero,
  fechaEmision: documentos.fechaEmision,
  proveedorNombre: documentos.nombreEmisor,
  conceptoNombre: conceptosDeGasto.nombre,
  descripcion: lineasDeDocumento.descripcion,
  costo: costoDeLineaSql,
  nombres: usuarios.nombres,
  apellidos: usuarios.apellidos,
};

/** Documento vigente más los filtros que lleguen. */
export function filtrosDelDocumento({ desde, hasta, proveedorId }: FiltrosDeDescartadas): (SQL | undefined)[] {
  return [
    eq(documentos.estado, 'vigente'),
    desde ? gte(documentos.fechaEmision, desde) : undefined,
    hasta ? lte(documentos.fechaEmision, hasta) : undefined,
    proveedorId ? eq(documentos.proveedorId, proveedorId) : undefined,
  ];
}

type FilaDeLaBase = Omit<
  FilaDescartada,
  'documento' | 'costoCentavos' | 'montoCentavos' | 'descartadaEn' | 'descartadaPorNombre' | 'tipoDeDocumento'
> & {
  tipoDeDocumento: string;
  serie: string | null;
  numero: string;
  costo: string;
  monto: string | null;
  creadoEn: Date;
  nombres: string | null;
  apellidos: string | null;
};

export function aFilaDescartada(fila: FilaDeLaBase): FilaDescartada {
  const { serie, numero, costo, monto, creadoEn, nombres, apellidos, ...resto } = fila;
  return {
    ...resto,
    documento: serie ? `${serie}-${numero}` : numero,
    costoCentavos: aCentavosEnteros(costo),
    montoCentavos: monto === null ? null : aCentavosEnteros(monto),
    descartadaEn: creadoEn.toISOString(),
    descartadaPorNombre: nombres === null ? null : `${nombres} ${apellidos ?? ''}`.trim(),
  };
}
