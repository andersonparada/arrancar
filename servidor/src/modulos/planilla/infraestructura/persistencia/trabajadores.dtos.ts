import type {
  ConceptoDeCondicionDto,
  CondicionDto,
  CuentaDto,
  RelacionDto,
  TrabajadorDto,
} from '../../aplicacion/dto/trabajador.dto.js';
import { conceptosDeSistemaDelPuesto } from '../../dominio/conceptos-de-sistema-del-puesto.js';
import type { TipoDePago } from '../../dominio/datos-de-puesto.js';
import type { DerivadosDeRelacion } from './derivados-de-relaciones.drizzle.js';
import type { condiciones } from './condiciones.tablas.js';
import type { relacionesLaborales } from './relaciones-laborales.tablas.js';
import type { trabajadores } from './trabajadores.tablas.js';

export type FilaDeTrabajador = typeof trabajadores.$inferSelect & {
  nombre: string;
  dpi: string | null;
  tipoDePagoActual?: TipoDePago | null;
};

/** La cuenta de la fila, entera: quien entrega el resultado al usuario decide si la ve o la enmascara. */
export const cuentaDeLaFila = (fila: FilaDeTrabajador): CuentaDto | null =>
  fila.banco && fila.tipoDeCuenta && fila.numeroDeCuenta
    ? { banco: fila.banco, tipoDeCuenta: fila.tipoDeCuenta, numeroDeCuenta: fila.numeroDeCuenta }
    : null;

/** De la fila de `trabajadores` (con el nombre y el DPI de Terceros) a lo que ve la pantalla. */
export function trabajadorDto(fila: FilaDeTrabajador): TrabajadorDto {
  const { empresaId, cuentaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos } = fila;
  const { banco, tipoDeCuenta, numeroDeCuenta, mayoriaDeclaradaPor, mayoriaDeclaradaEn, cuentaCambiadaPor, ...dto } =
    campos;
  const { dpi, cuentaCambiadaEn, ...visibles } = dto;
  return {
    ...visibles,
    tieneDpi: dpi !== null,
    mayoriaDeclarada: mayoriaDeclaradaPor !== null,
    cuenta: cuentaDeLaFila(fila),
    cuentaCambiadaEn: cuentaCambiadaEn?.toISOString() ?? null,
  };
}

export function relacionDto(
  fila: typeof relacionesLaborales.$inferSelect,
  derivados: DerivadosDeRelacion,
): RelacionDto {
  const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto } = fila;
  return { ...dto, ...derivados };
}

/** De la fila de `condiciones` y sus conceptos a lo que ve la pantalla. */
export function condicionDto(fila: typeof condiciones.$inferSelect, conceptos: ConceptoDeCondicionDto[]): CondicionDto {
  const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto } = fila;
  return { ...dto, conceptos, conceptosDeSistema: conceptosDeSistemaDelPuesto(fila) };
}
