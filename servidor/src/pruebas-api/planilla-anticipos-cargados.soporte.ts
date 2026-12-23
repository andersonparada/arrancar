/**
 * Los anticipos ya entregados solo entran por el Excel de descuentos, como carga de saldos (§37.23, punto 1). Las pruebas
 * que necesitan uno vigente sin pasar por el pago lo cargan así, con las mismas claves que el formulario.
 */
import ExcelJS from 'exceljs';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

const RUTA = '/api/planilla/descuentos';
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const FORMAS: Record<string, string> = {
  cuota: 'Cuota por planilla',
  porcentaje: 'Porcentaje de la base',
  vale_del_periodo: 'Vale del período (anticipo)',
};

export const FECHA_DE_ENTREGA_ANTERIOR = '2025-06-02';

const fecha = (texto: unknown) => (texto ? new Date(`${String(texto)}T00:00:00Z`) : null);
const numero = (texto: unknown) => (texto ? Number(texto) : null);

/** Cada columna de la plantilla y cómo sale de lo que se le pide al formulario. */
const COLUMNAS: Record<string, (cuerpo: Record<string, unknown>) => unknown> = {
  Clase: () => 'Anticipo de salario',
  Forma: (c) => FORMAS[String(c.forma)],
  Cuota: (c) => numero(c.cuota),
  Porcentaje: (c) => numero(c.porcentaje),
  'Monto total': (c) => numero(c.montoTotal),
  'Empieza el': (c) => fecha(c.fechaDeInicio),
  'Consta la autorización escrita': (c) => (c.autorizacionEscrita ? 'Sí' : 'No'),
  'Fecha de entrega': (c) => fecha(c.fechaDeEntregaAnterior ?? FECHA_DE_ENTREGA_ANTERIOR),
  'Número o fecha del vale': (c) => c.valeDeEntregaAnterior ?? null,
};

export async function archivoDeAnticipo(codigo: string, cuerpo: Record<string, unknown>): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Descuentos');
  hoja.addRow(['Persona', ...Object.keys(COLUMNAS)]);
  hoja.addRow([codigo, ...Object.values(COLUMNAS).map((valor) => valor(cuerpo))]);
  return Buffer.from(await libro.xlsx.writeBuffer());
}

/** El cuerpo de la respuesta de importar el anticipo, sin exigir que se haya guardado. */
export async function importarAnticipo(cliente: ClienteApi, cuerpo: Record<string, unknown>) {
  const [persona] = await comoPropietario<{ codigo: string }>(
    'select codigo from planilla.trabajadores where id = $1',
    [cuerpo.trabajadorId],
  );
  return cliente.subirImagen('POST', `${RUTA}/importar?ensayo=false`, {
    nombreArchivo: 'anticipo.xlsx',
    tipoMime: TIPO_XLSX,
    contenido: await archivoDeAnticipo(persona!.codigo, cuerpo),
  });
}

const anticiposDe = async (cliente: ClienteApi, trabajadorId: unknown) =>
  (await cliente.get(`${RUTA}?trabajadorId=${String(trabajadorId)}&clase=anticipo`)).cuerpo as Array<{
    id: string;
    [campo: string]: unknown;
  }>;

/** Carga el anticipo y devuelve su ficha. */
export async function cargarAnticipo(cliente: ClienteApi, cuerpo: Record<string, unknown>) {
  const antes = new Set((await anticiposDe(cliente, cuerpo.trabajadorId)).map(({ id }) => id));
  const respuesta = await importarAnticipo(cliente, cuerpo);
  if (!respuesta.cuerpo.guardado) throw new Error(`Anticipo: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
  const creado = (await anticiposDe(cliente, cuerpo.trabajadorId)).find(({ id }) => !antes.has(id));
  return creado!;
}
