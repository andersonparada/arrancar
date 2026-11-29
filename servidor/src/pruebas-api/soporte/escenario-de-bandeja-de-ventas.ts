/**
 * Lo común de las pruebas de la bandeja de DTE emitidos (LV-4): las filas de la consulta de la SAT, el `.xls`, la
 * subida y una reserva de filas ya importadas. El mapa de columnas es el supuesto del módulo: revisar con el primer
 * cliente, cuando haya un archivo real.
 */
import { expect } from 'vitest';
import { xlsDePrueba } from '../../modulos/core/intercambio/infraestructura/lectura/xls/xls-de-prueba.js';
import type { ClienteApi } from './cliente-api.js';
import { consultar, HOY, NIT_DE_LA_EMPRESA } from './escenario-de-documentos.js';
import { NIT_DEL_CLIENTE } from './escenario-de-ventas.js';

export const RUTA_DTE_EMITIDOS = '/api/libro-de-ventas/dte-emitidos';
export const NIT_DE_CLIENTE_NUEVO = '11111119';

export const ENCABEZADOS_DE_EMITIDOS = [
  'Fecha de emisión',
  'Número de Autorización',
  'Tipo de DTE (nombre)',
  'Serie',
  'Número del DTE',
  'NIT del emisor',
  'ID del receptor',
  'Nombre completo del receptor',
  'Estado',
  'Moneda',
  'Gran Total (Moneda Original)',
  'IVA (monto de este impuesto)',
  'Marca de anulado',
];

let consecutivo = 0;
const uuid = () => `${String(++consecutivo).padStart(8, '0')}-1111-4222-8333-444444444444`;

/** Una fila de la consulta de la SAT; `cambios` ajusta cualquier columna por su encabezado. */
export function filaDeEmitidos(cambios: Record<string, string> = {}): string[] {
  const valores: Record<string, string> = {
    'Fecha de emisión': `${HOY}T10:15:30.123-06:00`,
    'Número de Autorización': uuid(),
    'Tipo de DTE (nombre)': 'FACT',
    Serie: 'SAT1',
    'Número del DTE': `N${String(consecutivo).padStart(4, '0')}`,
    'NIT del emisor': NIT_DE_LA_EMPRESA,
    'ID del receptor': NIT_DEL_CLIENTE,
    'Nombre completo del receptor': 'Distribuidora Quiroa',
    Estado: 'Vigente',
    Moneda: 'GTQ',
    'Gran Total (Moneda Original)': '1120.000000',
    'IVA (monto de este impuesto)': '120.00000000',
    'Marca de anulado': 'No',
    ...cambios,
  };
  return ENCABEZADOS_DE_EMITIDOS.map((titulo) => valores[titulo] ?? '');
}

export const xlsDeEmitidos = (filas: string[][]) =>
  xlsDePrueba([['Consulta de DTE emitidos'], ENCABEZADOS_DE_EMITIDOS, ...filas]);

export const subirEmitidos = (cliente: ClienteApi, contenido: Buffer) =>
  cliente.subirImagen('POST', `${RUTA_DTE_EMITIDOS}/importar`, {
    nombreArchivo: 'emitidos.xls',
    tipoMime: 'application/vnd.ms-excel',
    contenido,
  });

export const listarEmitidos = async (cliente: ClienteApi, consulta = ''): Promise<any[]> =>
  (await cliente.get(`${RUTA_DTE_EMITIDOS}${consulta}`)).cuerpo.elementos;

export const registrarEmitidos = (cliente: ClienteApi, ids: string[], extra: Record<string, unknown> = {}) =>
  cliente.post(`${RUTA_DTE_EMITIDOS}/registrar`, { ids, ...extra });

export const auditoriaDeEmitidos = (accion: string, id: string) =>
  consultar<{ motivo: string | null }>(
    "select motivo from core.auditoria where recurso = 'libro-de-ventas.dte-emitidos' and accion = $1 and registro_id = $2",
    [accion, id],
  );

type Clase = 'normal' | 'compra' | 'anulada' | 'clienteNuevo' | 'nota';

/**
 * Las filas que usan los casos de cada prueba, subidas en un solo archivo (la importación está limitada a 10
 * solicitudes por minuto por usuario): facturas normales, una factura especial, una anulada, un receptor nuevo y una
 * nota de crédito.
 */
export class ReservaDeEmitidos {
  private readonly filas: Record<Clase, any[]> = { normal: [], compra: [], anulada: [], clienteNuevo: [], nota: [] };

  async subir(cliente: ClienteApi, normales = 14): Promise<void> {
    const archivo = Array.from({ length: normales }, () => filaDeEmitidos());
    archivo.push(
      filaDeEmitidos({ 'Tipo de DTE (nombre)': 'FESP' }),
      filaDeEmitidos({ 'Marca de anulado': 'Si' }),
      filaDeEmitidos({ 'ID del receptor': NIT_DE_CLIENTE_NUEVO, 'Nombre completo del receptor': 'Nuevo, S.A.' }),
      filaDeEmitidos({
        'Tipo de DTE (nombre)': 'NCRE',
        'Gran Total (Moneda Original)': '112',
        'IVA (monto de este impuesto)': '12',
      }),
    );
    const respuesta = await subirEmitidos(cliente, xlsDeEmitidos(archivo));
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    for (const dte of await listarEmitidos(cliente, `?loteId=${respuesta.cuerpo.lote.id}&limite=100`)) {
      this.filas[this.claseDe(dte)].push(dte);
    }
  }

  /** La siguiente fila sin usar de esa clase. */
  tomar(clase: Clase): any {
    return this.filas[clase].shift()!;
  }

  private claseDe(dte: any): Clase {
    if (dte.tipoDte === 'FESP') return 'compra';
    if (dte.tipoDte === 'NCRE') return 'nota';
    if (dte.estadoSat === 'anulado') return 'anulada';
    return dte.nitReceptor === NIT_DE_CLIENTE_NUEVO ? 'clienteNuevo' : 'normal';
  }
}
