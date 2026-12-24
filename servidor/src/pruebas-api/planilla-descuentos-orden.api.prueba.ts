/**
 * PL-ORD: lo importado junto desde Excel se registra en una sola transacción y, aun así, conserva su orden: con la misma
 * fecha de recepción, la fila de arriba va primero en el cálculo y el recibo avisa de que no caben.
 */
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS, planillaConDias, recibosDe } from './planilla-descuentos.soporte.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();

const COLUMNAS = [
  'Persona',
  'Clase',
  'Forma',
  'Cuota',
  'Monto total',
  'Empieza el',
  'Juzgado',
  'Expediente',
  'Fecha en que la empresa recibió la orden',
  'En la liquidación',
  'Beneficiario',
  'Número del oficio',
  'Fecha del oficio',
  'Quién recibió el oficio',
  'A quién manda entregar',
];

async function archivoDeEmbargos(persona: string, beneficiario: string): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Descuentos');
  hoja.addRow(COLUMNAS);
  for (const numero of [1, 2, 3]) {
    hoja.addRow([
      persona,
      'Embargo común',
      'Cuota por planilla',
      500,
      1000 * numero,
      new Date(Date.UTC(2026, 2, 2)),
      'Juzgado Primero de Familia',
      `01234-2026-0000${numero}`,
      new Date(Date.UTC(2026, 1, 20)),
      'No alcanza la liquidación',
      beneficiario,
      `O-${numero}`,
      new Date(Date.UTC(2026, 1, 18)),
      'Ana Pérez, administración',
      'Al beneficiario',
    ]);
  }
  return Buffer.from(await libro.xlsx.writeBuffer());
}

describe('orden de los embargos importados el mismo día', () => {
  it('descuenta en el orden de las filas y avisa de que no caben', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Orden de descuentos',
      usuario: 'propietarioordendescuentos',
      modulos: ['terceros', 'planilla'],
    });
    const escenario = await prepararPlanilla(cuenta, { jornalDelPuesto: '300' });
    const { propietario } = cuenta;
    const persona = (await propietario.get(`/api/planilla/trabajadores/${escenario.trabajadorId}`)).cuerpo;
    const tercero = (await propietario.get(`/api/terceros/${escenario.terceroId}`)).cuerpo;

    const importado = await propietario.subirImagen('POST', `${RUTA_DE_DESCUENTOS}/importar?ensayo=false`, {
      nombreArchivo: 'descuentos.xlsx',
      tipoMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      contenido: await archivoDeEmbargos(persona.trabajador.codigo, tercero.nombreMostrar),
    });
    expect(importado.cuerpo, JSON.stringify(importado.cuerpo)).toMatchObject({ guardado: true, filas: 3 });

    const planillaId = await planillaConDias(cuenta, { escenario, semana: 0 });
    await propietario.post(`${RUTA_DE_PLANILLAS}/${planillaId}/calcular`, {});

    const [recibo] = await recibosDe(propietario, planillaId);
    const descuentos = (await propietario.get(RUTA_DE_DESCUENTOS)).cuerpo as Array<{ id: string; montoTotal: string }>;
    const retenido = ['1000.00', '2000.00', '3000.00'].map((total) => {
      const { id } = descuentos.find(({ montoTotal }) => montoTotal === total)!;
      return recibo!.lineas.find(({ descuentoProgramadoId }) => descuentoProgramadoId === id)!;
    });
    // El 35 % de una semana de este jornal pasa de Q500.00 y no llega a Q1,000.00: la primera cabe y la tercera no.
    const [deArriba, delMedio, deAbajo] = retenido.map(({ monto }) => Number(monto));
    expect(deArriba).toBe(500);
    expect(delMedio).toBeGreaterThan(0);
    expect(delMedio).toBeLessThan(500);
    expect(deAbajo).toBe(0);
    expect(recibo!.avisos.map(({ codigo }) => codigo)).toContain('embargos_del_mismo_dia');
  });
});
