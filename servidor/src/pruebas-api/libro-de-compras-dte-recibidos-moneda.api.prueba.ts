/**
 * MM-L2: la bandeja de DTE con moneda. Qué columnas trae la SAT en moneda original (V-2) está por verificar con un archivo
 * real: estas pruebas usan el archivo de prueba y suponen que «Gran Total (Moneda Original)» viene en la moneda del DTE.
 * Revisar con el primer cliente.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { xlsDePrueba } from '../modulos/core/intercambio/infraestructura/lectura/xls/xls-de-prueba.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { consultar, HOY, nitValido, NIT_DE_LA_EMPRESA } from './soporte/escenario-de-documentos.js';
import { prepararBandejaGeneral, RUTA_DTE, type BandejaGeneral } from './soporte/escenario-de-bandeja.js';

const entorno = usarEntornoApi();
const NIT_DEL_PROVEEDOR = nitValido('4600001');
const MOTIVO = 'Prueba de la bandeja en dólares';
let bandeja: BandejaGeneral;

const propietario = (): ClienteApi => bandeja.escenario.cuenta.propietario;

const ENCABEZADOS = [
  'Fecha de emisión',
  'Número de Autorización',
  'Tipo de DTE (nombre)',
  'Serie',
  'Número del DTE',
  'NIT del emisor',
  'Nombre completo del emisor',
  'ID del receptor',
  'Estado',
  'Moneda',
  'Gran Total (Moneda Original)',
  'IVA (monto de este impuesto)',
  'Marca de anulado',
  'Fecha de anulación',
  'Petróleo (monto de este impuesto)',
];

function filaEnDolares(): string[] {
  const valores: Record<string, string> = {
    'Fecha de emisión': `${HOY}T10:15:30.123-06:00`,
    'Número de Autorización': crypto.randomUUID(),
    'Tipo de DTE (nombre)': 'FACT',
    Serie: 'USD1',
    'Número del DTE': '77',
    'NIT del emisor': NIT_DEL_PROVEEDOR,
    'Nombre completo del emisor': 'Agro del Norte, S.A.',
    'ID del receptor': NIT_DE_LA_EMPRESA,
    Estado: 'Vigente',
    Moneda: 'USD',
    'Gran Total (Moneda Original)': '1120.00',
    'IVA (monto de este impuesto)': '120.00',
    'Marca de anulado': 'No',
    'Fecha de anulación': '',
    'Petróleo (monto de este impuesto)': '0',
  };
  return ENCABEZADOS.map((titulo) => valores[titulo] ?? '');
}

beforeAll(async () => {
  bandeja = await prepararBandejaGeneral(entorno, {
    usuario: 'bandejamoneda',
    nitDelProveedor: NIT_DEL_PROVEEDOR,
    modulos: ['terceros', 'libro-de-compras', 'multimoneda'],
  });
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: bandeja.escenario.cuenta.empresaId });
  const tipo = await entorno.soporte.post('/api/tipos-de-cambio', {
    moneda: 'USD',
    fecha: HOY,
    referencia: '7.5',
    motivo: MOTIVO,
  });
  expect(tipo.estado).toBe(201);
});

afterAll(async () => {
  vi.restoreAllMocks();
  await consultar(`delete from core.tipos_de_cambio where moneda = 'USD' and motivo = $1`, [MOTIVO]);
});

describe('un DTE en dólares en la bandeja', () => {
  it('el archivo con Multimoneda activo entra con su moneda y los montos como vienen', async () => {
    const archivo = xlsDePrueba([['Consulta de DTE recibidos'], ENCABEZADOS, filaEnDolares()]);

    const respuesta = await propietario().subirImagen('POST', `${RUTA_DTE}/importar`, {
      nombreArchivo: 'consulta.xls',
      tipoMime: 'application/vnd.ms-excel',
      contenido: archivo,
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.lote).toMatchObject({ filasNuevas: 1, filasRechazadas: 0 });
    const lista = await propietario().get(`${RUTA_DTE}?loteId=${respuesta.cuerpo.lote.id}`);
    expect(lista.cuerpo.elementos[0]).toMatchObject({ moneda: 'USD', total: '1120.00', iva: '120.00' });
  });

  it('al confirmar se registra en dólares: el libro en quetzales al tipo de la emisión', async () => {
    const id = await bandeja.sembrar({ moneda: 'USD', numero: '9201' });

    const respuesta = await propietario().post(`${RUTA_DTE}/confirmar`, { ids: [id] });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const documentoId = respuesta.cuerpo.resultados[0].documentoId as string;
    const [fila] = await consultar<Record<string, string>>(
      'select moneda, total_en_moneda, total, iva from libro_de_compras.documentos where id = $1',
      [documentoId],
    );
    expect(fila).toMatchObject({ moneda: 'USD', total_en_moneda: '1120.00', total: '8400.00', iva: '900.00' });
  });
});
