import type { BloqueImpreso, DocumentoImpreso } from '../../../dominio/impresion/documento-impreso.js';
import type { InventarioDto, LibroDeInventariosDto } from '../../dto/estados.dto.js';
import { bloqueDeFirmas } from './bloque-de-firmas.js';
import { columna, fechaCorta, fila, monto } from './formato-de-impresion.js';

const COLUMNAS = [columna('Código', 14), columna('Cuenta', 68), columna('Importe', 18, 'right')];

/** Un inventario: por cada grupo (activo, pasivo y patrimonio) sus cuentas con saldo y el total. */
function bloqueDeInventario(titulo: string, inventario: InventarioDto): BloqueImpreso {
  const filas = inventario.grupos.flatMap((grupo) => [
    fila(['', grupo.nombre, ''], 'subtotal'),
    ...grupo.lineas.map((linea) => fila([linea.codigo ?? '', linea.nombre, monto(linea.importe)])),
    fila(['', `Total ${grupo.nombre.toLowerCase()}`, monto(grupo.total)], 'total'),
  ]);
  return { titulo: `${titulo} al ${fechaCorta(inventario.fecha)}`, columnas: COLUMNAS, filas };
}

/**
 * El Libro de Inventarios (C. Com. art. 373): el inventario inicial si el ejercicio es el del inicio de la
 * contabilidad, el balance detallado por cuenta y los espacios de firma.
 */
export function documentoDeInventarios(libro: LibroDeInventariosDto): DocumentoImpreso {
  const bloques = [
    ...(libro.inventarioInicial ? [bloqueDeInventario('Inventario inicial', libro.inventarioInicial)] : []),
    bloqueDeInventario('Balance detallado', libro.balanceDetallado),
    bloqueDeFirmas(libro.firmantes),
  ];
  return { subtitulos: [`Ejercicio ${libro.ejercicio}`, libro.rotulo], bloques };
}
