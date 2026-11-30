import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { FilaComparativa, SeccionComparativa } from '../../../dominio/estados/comparativo.js';
import type { GrupoDeInventario, Inventario, LineaDeInventario } from '../../../dominio/estados/inventario.js';
import type {
  FilaComparativaDto,
  GrupoDeInventarioDto,
  InventarioDto,
  LineaDeInventarioDto,
  ParDeImportesDto,
  SeccionComparativaDto,
} from '../../dto/estados.dto.js';

export const parDeImportes = (actualCentavos: number, anteriorCentavos: number): ParDeImportesDto => ({
  actual: deCentavos(actualCentavos),
  anterior: deCentavos(anteriorCentavos),
});

export const filaComparativaADto = (fila: FilaComparativa): FilaComparativaDto => ({
  clave: fila.clave,
  nombre: fila.nombre,
  ...parDeImportes(fila.actualCentavos, fila.anteriorCentavos),
});

export const seccionComparativaADto = (seccion: SeccionComparativa): SeccionComparativaDto => ({
  clave: seccion.clave,
  nombre: seccion.nombre,
  filas: seccion.filas.map(filaComparativaADto),
  ...parDeImportes(seccion.actualCentavos, seccion.anteriorCentavos),
});

const lineaDeInventarioADto = (linea: LineaDeInventario): LineaDeInventarioDto => ({
  cuentaId: linea.cuentaId,
  codigo: linea.codigo,
  nombre: linea.nombre,
  rubro: linea.rubro,
  importe: deCentavos(linea.importeCentavos),
});

const grupoDeInventarioADto = (grupo: GrupoDeInventario): GrupoDeInventarioDto => ({
  clave: grupo.clave,
  nombre: grupo.nombre,
  lineas: grupo.lineas.map(lineaDeInventarioADto),
  total: deCentavos(grupo.totalCentavos),
});

export const inventarioADto = (fecha: string, inventario: Inventario): InventarioDto => ({
  fecha,
  grupos: inventario.grupos.map(grupoDeInventarioADto),
  cuadra: inventario.cuadra,
});
