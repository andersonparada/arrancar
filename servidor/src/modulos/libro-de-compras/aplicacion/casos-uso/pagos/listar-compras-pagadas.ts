import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { FiltroDeCompras, ListaDeComprasPagadas, CompraPagadaDto } from '../../puertos/puertos-de-pagos.js';

export interface ComprasPagadasDto {
  filas: CompraPagadaDto[];
  total: string;
  /** Quienes anotaron pagos en lo filtrado (sin contar el filtro de usuario), por nombre. */
  usuarios: { id: string; nombre: string }[];
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  consulta: ListaDeComprasPagadas;
}

/** La lista de control de «Compras ya pagadas», con su total. */
export class ListarComprasPagadas {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { usuarioId, ...filtro }: FiltroDeCompras): Promise<ComprasPagadasDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const todas = await this.dependencias.consulta.listar(filtro);
      const filas = usuarioId ? todas.filter((fila) => fila.usuarioId === usuarioId) : todas;
      const total = deCentavos(filas.reduce((suma, fila) => suma + aCentavos(fila.total), 0));
      return { filas, total, usuarios: quienesAnotaron(todas) };
    });
  }
}

function quienesAnotaron(filas: readonly CompraPagadaDto[]): ComprasPagadasDto['usuarios'] {
  const nombres = new Map(filas.flatMap((f) => (f.usuarioId ? [[f.usuarioId, f.usuarioNombre ?? 'Sin nombre']] : [])));
  return [...nombres].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
