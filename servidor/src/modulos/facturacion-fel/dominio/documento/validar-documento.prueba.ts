import { describe, expect, it } from 'vitest';
import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { documentoDePrueba, lineaDePrueba, ORIGEN_DE_PRUEBA } from '../../pruebas/documentos-de-prueba.js';
import { DocumentoNoFacturable } from './errores.js';
import { validarDocumento } from './validar-documento.js';

const LIMITES = { topeDeConsumidorFinalCentavos: 250_000 };

function problemasDe(documento: DocumentoNeutral): string[] {
  try {
    validarDocumento(documento, LIMITES);
    return [];
  } catch (error) {
    expect(error).toBeInstanceOf(DocumentoNoFacturable);
    const { detalles } = error as DocumentoNoFacturable;
    return (detalles as { codigo: string; campo: string }[]).map(({ codigo, campo }) => `${codigo}:${campo}`);
  }
}

const aConsumidorFinal = (totalCentavos: number, tipoDte = 'FACT') => {
  const precioUnitario = (totalCentavos / 100).toFixed(2);
  const linea = lineaDePrueba({ cantidad: '1', precioUnitario, totalCentavos });
  const receptor = { clase: 'cf', identificacion: 'CF', nombre: 'Consumidor final', correo: null, direccion: null };
  return documentoDePrueba({ tipoDte, lineas: [linea], receptor: receptor as DocumentoNeutral['receptor'] });
};

describe('validación del documento', () => {
  it('el caso A no tiene problemas', () => {
    expect(problemasDe(documentoDePrueba())).toEqual([]);
  });

  it('caso G: a consumidor final, menos de Q2,500 pasa y Q2,500 pide NIT o CUI', () => {
    expect(problemasDe(aConsumidorFinal(249_999))).toEqual([]);
    expect(problemasDe(aConsumidorFinal(250_000))).toEqual(['consumidor_final_no_admitido:receptor.identificacion']);
  });

  it('las cambiarias no van a consumidor final y necesitan abonos', () => {
    expect(problemasDe(aConsumidorFinal(1000, 'FCAM'))).toEqual([
      'consumidor_final_no_admitido:receptor.identificacion',
      'documento_no_valido:abonos',
    ]);
  });

  it('señala cada campo que falla', () => {
    const base = documentoDePrueba();
    const problemas = problemasDe({
      ...base,
      emisor: { ...base.emisor, direccion: { ...base.emisor.direccion, codigoPostal: '' } },
      receptor: { ...base.receptor, identificacion: '76543210' },
      lineas: [lineaDePrueba({ unidad: 'LIBRA', claseFiscal: 'exportacion' })],
    });

    expect(problemas).toEqual([
      'documento_no_valido:emisor.direccion.codigoPostal',
      'receptor_no_valido:receptor.identificacion',
      'documento_no_valido:lineas.0.unidad',
      'linea_no_facturable:lineas.0.claseFiscal',
    ]);
  });

  it('el tipo tiene que caber en el régimen del mes y ser de los que se emiten', () => {
    expect(problemasDe(documentoDePrueba({ tipoDte: 'FPEQ' }))).toEqual(['regimen_no_coincide:tipoDte']);
    expect(problemasDe(documentoDePrueba({ tipoDte: 'RECI' }))).toEqual(['tipo_de_dte_no_admitido:tipoDte']);
  });

  it.each([
    ['0.99 de centavo de redondeo pasa', { cantidad: '1.2345', precioUnitario: '3.33', totalCentavos: 411 }, []],
    ['cobrar otra cosa no es redondeo', { cantidad: '1.2345', precioUnitario: '3.33', totalCentavos: 450 }, 1],
    ['un centavo justo tampoco', { cantidad: '1', precioUnitario: '1.00', totalCentavos: 101 }, 1],
    ['el descuento se resta antes', { descuentoCentavos: 1_000, totalCentavos: 111_000 }, []],
  ])('%s', (_caso, cambios, esperados) => {
    const problemas = problemasDe(documentoDePrueba({ lineas: [lineaDePrueba(cambios)] }));

    expect(problemas).toEqual(esperados === 1 ? ['documento_no_valido:lineas.0.totalCentavos'] : esperados);
  });

  it.each([
    ['pequeno_contribuyente_electronico', 'FPEQ'],
    ['contribuyente_agropecuario', 'FARP'],
  ])('el régimen derogado %s no emite %s', (regimenIva, tipoDte) => {
    const { emisor } = documentoDePrueba();

    expect(problemasDe(documentoDePrueba({ tipoDte, emisor: { ...emisor, regimenIva } }))).toEqual([
      'regimen_no_coincide:tipoDte',
    ]);
  });

  it('el motivo de una nota admite hasta 200 caracteres', () => {
    const nota = (motivo: string) =>
      problemasDe(documentoDePrueba({ tipoDte: 'NCRE', notaSobre: { ...ORIGEN_DE_PRUEBA, motivo } }));

    expect(nota('x'.repeat(200))).toEqual([]);
    expect(nota('x'.repeat(201))).toEqual(['documento_no_valido:notaSobre.motivo']);
  });
});
