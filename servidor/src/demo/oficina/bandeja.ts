/** Los tres DTE de enero que la SAT entrega y todavía no se registran: se registran en vivo. */
import { randomUUID } from 'node:crypto';
import { libroDeExcel } from '../excel.js';
import { q } from '../comunes.js';
import type { Libros } from './empresa.js';
import { mesSiguiente } from './plan.js';

const ENCABEZADOS = [
  ...['Número de Autorización', 'Tipo de DTE (nombre)', 'Serie', 'Número del DTE', 'Fecha de emisión'],
  ...['NIT del emisor', 'Nombre completo del emisor', 'ID del receptor', 'Moneda'],
  ...['Gran Total (Moneda Original)', 'IVA (monto de este impuesto)'],
];

/** Uno por proveedor: el del arrendante lleva retención al registrarlo. */
export const RECIBIDOS = [
  { proveedor: 'arrendante', dia: 2, total: 336_000, iva: 36_000 },
  { proveedor: 'suministros', dia: 5, total: 224_000, iva: 24_000 },
  { proveedor: 'servicios', dia: 8, total: 112_000, iva: 12_000 },
] as const;

/** Fechas del mes que sigue al último cargado, sin pasar del día en que se enseña. */
function fechaDelDte(libros: Libros, dia: number): string {
  const mes = mesSiguiente(libros.plan.meses[libros.plan.meses.length - 1]!.mes);
  const fecha = `${mes}-0${dia}`;
  return fecha < libros.plan.dia ? fecha : libros.plan.dia;
}

export async function importarLaBandeja(libros: Libros, nitDeLaEmpresa: string): Promise<void> {
  const terceros = await libros.contadora.get<{ nombreMostrar: string; proveedor: { id: string } | null }[]>(
    '/api/terceros?papel=proveedor',
  );
  const filas = RECIBIDOS.map(({ proveedor, dia, total, iva }) => {
    const { id, nit } = libros.proveedores[proveedor];
    const nombre = terceros.find((tercero) => tercero.proveedor?.id === id)!.nombreMostrar;
    const fecha = fechaDelDte(libros, dia);
    return [
      ...[randomUUID().toUpperCase(), 'FACT', 'EJEMPLO', `BANDEJA-${dia}`, fecha],
      ...[nit, nombre, nitDeLaEmpresa, 'GTQ', q(total), q(iva)],
    ];
  });
  const archivo = await libroDeExcel(ENCABEZADOS, filas);
  await libros.contadora.subir('/api/libro-de-compras/dte-recibidos/importar', archivo, 'bandeja.xlsx');
}
