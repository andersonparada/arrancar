import { describe, expect, it } from 'vitest';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import type { VersionDePlantillaConUso } from '../../servicios/tipos-de-plantillas-de-soporte';
import { baseCerrada, datosDeBase, datosDeVersion, edicionDeVersion, erroresDeBase } from './edicion-de-version';

const campo = { xMm: 10, yMm: 20, anchoMm: 30, visible: true };
const formato = {
  papel: { anchoMm: 180, altoMm: 90 },
  desplazamiento: { xMm: 0, yMm: 0 },
  letra: { familia: 'monoespaciada', tamanoPt: 10 },
  fecha: { modo: 'texto', lugarYFecha: campo },
  beneficiario: campo,
  montoEnNumeros: campo,
  montoEnLetras: { ...campo, segundaLinea: null },
  noNegociable: { ...campo, preimpreso: false },
  paraAbonoEnCuenta: { ...campo, preimpreso: false },
  talonFecha: null,
  talonBeneficiario: null,
  talonMonto: null,
  talonConcepto: null,
  comprobante: null,
} as unknown as FormatoDeCheque;

const vigente: VersionDePlantillaConUso = {
  clave: 'cheque_suelto',
  numero: 4,
  accion: 'publicar',
  nombre: 'Cheque suelto',
  descripcion: 'Un cheque',
  huella: 'v1:x',
  activa: true,
  motivo: 'Antes',
  creadaEn: '2026-12-02T00:00:00Z',
  creadaPor: null,
  formato,
  uso: { cuentas: 1, formatos: 1, chequeras: 2, formatosProbados: 0, chequerasProbadas: 0 },
};

describe('edición de una versión', () => {
  it('parte de la vigente, fija en cuál se basa y deja el motivo vacío', () => {
    const edicion = edicionDeVersion(vigente);
    expect(edicion).toMatchObject({ abierta: true, clave: 'cheque_suelto', basadaEn: 4, motivo: '' });
    expect(edicion.formato).not.toBe(formato);
    expect(edicion.formato).toEqual(formato);
  });

  it('manda los textos sin espacios y las medidas escritas como números', () => {
    const edicion = edicionDeVersion(vigente);
    edicion.nombre = '  Cheque nuevo ';
    edicion.motivo = ' Se movió la fecha ';
    (edicion.formato!.beneficiario as { xMm: number | string }).xMm = '12.5';
    const datos = datosDeVersion(edicion)!;
    expect(datos).toMatchObject({ basadaEn: 4, nombre: 'Cheque nuevo', motivo: 'Se movió la fecha' });
    expect((datos.formato.beneficiario as { xMm: number }).xMm).toBe(12.5);
  });

  it('no arma datos si todavía no hay formato', () => {
    expect(datosDeVersion({ ...edicionDeVersion(vigente), formato: null })).toBeNull();
  });
});

describe('edición de una base nueva', () => {
  it('pide la clave bien escrita, nombre, descripción y de cuál copia', () => {
    expect(Object.keys(erroresDeBase(baseCerrada())).sort()).toEqual(['clave', 'copiaDe', 'descripcion', 'nombre']);
    const lista = { ...baseCerrada(), clave: 'cheque_x', nombre: 'X', descripcion: 'Y', copiaDe: 'cheque_suelto' };
    expect(erroresDeBase(lista)).toEqual({});
    expect(datosDeBase({ ...lista, clave: ' cheque_x ' })).toEqual({
      clave: 'cheque_x',
      nombre: 'X',
      descripcion: 'Y',
      copiaDe: 'cheque_suelto',
    });
  });

  it('rechaza una clave con mayúsculas', () => {
    expect(erroresDeBase({ ...baseCerrada(), clave: 'Cheque' }).clave).toContain('minúsculas');
  });
});
