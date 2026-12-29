import { describe, expect, it } from 'vitest';
import type { DocumentoNeutral } from '../../../core/contratos/facturacion-fel.contratos.js';
import { documentoDePrueba, lineaDePrueba } from '../../pruebas/documentos-de-prueba.js';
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
  const linea = lineaDePrueba({ cantidad: '1', totalCentavos });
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
});
