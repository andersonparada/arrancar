import { describe, expect, it } from 'vitest';
import {
  esFacturaEspecial,
  esNotaDeDebito,
  esReciboFel,
  llevaFacturaAfectada,
  CODIGO_DE_RECIBO,
  familiaDelCodigo,
  GRUPOS_DE_TIPOS_SAT,
  opcionesDeTipoSat,
  TIPOS_SAT,
  tituloDelRegistro,
} from './tipos-de-documento-sat';

describe('tipos de documento por código de la SAT', () => {
  it('deduce la familia de cada código', () => {
    expect(familiaDelCodigo('FACT')).toBe('factura');
    expect(familiaDelCodigo('FCAM')).toBe('factura');
    expect(familiaDelCodigo('FPEQ')).toBe('factura_pequeno_contribuyente');
    expect(familiaDelCodigo('FAPE')).toBe('factura_pequeno_contribuyente_electronico');
    expect(familiaDelCodigo('FAAE')).toBe('factura_contribuyente_agropecuario');
    expect(familiaDelCodigo('FPEC')).toBe('factura_primario_pecuario');
    expect(familiaDelCodigo('FESP')).toBe('factura_especial');
    expect(familiaDelCodigo('NCRE')).toBe('nota_de_credito');
  });

  it('el recibo no tiene código de la SAT y un código desconocido o vacío no tiene familia', () => {
    expect(familiaDelCodigo(CODIGO_DE_RECIBO)).toBe('recibo');
    expect(familiaDelCodigo('')).toBeNull();
    expect(familiaDelCodigo('XXXX')).toBeNull();
  });

  it('ofrece todos los códigos y el recibo, cada uno con su grupo', () => {
    const opciones = opcionesDeTipoSat();
    expect(opciones).toHaveLength(TIPOS_SAT.length + 1);
    expect(opciones.every((opcion) => Object.values(GRUPOS_DE_TIPOS_SAT).includes(opcion.grupo))).toBe(true);
    expect(opciones.filter((opcion) => opcion.valor === CODIGO_DE_RECIBO)).toHaveLength(1);
  });

  it('los textos llevan el código y el nombre del encabezado de la factura', () => {
    const textos = Object.fromEntries(opcionesDeTipoSat().map(({ valor, texto }) => [valor, texto]));
    expect(textos.FACT).toBe('FACT — Factura');
    expect(textos.FCAM).toBe('FCAM — Factura cambiaria');
    expect(textos.FARP).toBe('FARP — Factura contribuyente régimen primario');
    expect(textos.NCRE).toBe('NCRE — Nota de crédito');
    expect(textos.NDEB).toBe('NDEB — Nota de débito');
  });

  it('los recibos FEL (RECI, RDON) son de la familia recibo, con su nombre y el grupo de recibos', () => {
    expect(familiaDelCodigo('RECI')).toBe('recibo');
    expect(familiaDelCodigo('RDON')).toBe('recibo');
    const opciones = opcionesDeTipoSat();
    expect(opciones.find((opcion) => opcion.valor === 'RECI')).toMatchObject({
      texto: 'RECI — Recibo electrónico (FEL), con autorización de la SAT',
      grupo: 'Recibos',
    });
    expect(opciones.find((opcion) => opcion.valor === 'RDON')).toMatchObject({
      texto: 'RDON — Recibo por donación',
      grupo: 'Recibos',
    });
    const sinFel = opciones.find((opcion) => opcion.valor === CODIGO_DE_RECIBO);
    expect(sinFel).toMatchObject({ texto: 'Recibo (sin FEL): de papel, sin autorización de la SAT', grupo: 'Recibos' });
  });

  it('solo RECI y RDON son recibos FEL; el recibo sin FEL, las facturas y lo desconocido no', () => {
    expect(esReciboFel('RECI')).toBe(true);
    expect(esReciboFel('RDON')).toBe(true);
    expect(esReciboFel(CODIGO_DE_RECIBO)).toBe(false);
    expect(esReciboFel('FACT')).toBe(false);
    expect(esReciboFel('')).toBe(false);
  });

  it('la nota de débito deduce su familia y se puede elegir', () => {
    expect(familiaDelCodigo('NDEB')).toBe('nota_de_debito');
    const ndeb = opcionesDeTipoSat().find((opcion) => opcion.valor === 'NDEB');
    expect(ndeb).toMatchObject({ texto: 'NDEB — Nota de débito', grupo: 'Notas de débito' });
    expect(ndeb?.deshabilitada).toBeUndefined();
    expect(esNotaDeDebito('NDEB')).toBe(true);
    expect(llevaFacturaAfectada('NDEB') && llevaFacturaAfectada('NCRE')).toBe(true);
    expect(llevaFacturaAfectada('FACT')).toBe(false);
  });

  it('usa el patrón de nombres de la SAT (sin «de» y con «pequeño contribuyente»)', () => {
    const nombres = Object.fromEntries(TIPOS_SAT.map(({ codigo, nombre }) => [codigo, nombre]));
    expect(nombres).toMatchObject({
      FPEQ: 'Factura pequeño contribuyente',
      FCAP: 'Factura cambiaria pequeño contribuyente',
      FAPE: 'Factura pequeño contribuyente régimen electrónico',
      FCPE: 'Factura cambiaria pequeño contribuyente régimen electrónico',
      FACA: 'Factura contribuyente agropecuario',
      FCCA: 'Factura cambiaria contribuyente agropecuario',
      FAAE: 'Factura contribuyente agropecuario régimen electrónico especial',
      FCAE: 'Factura cambiaria contribuyente agropecuario régimen electrónico especial',
      FARP: 'Factura contribuyente régimen primario',
      FCRP: 'Factura cambiaria contribuyente régimen primario',
      FPEC: 'Factura contribuyente régimen pecuario',
      FCPC: 'Factura cambiaria contribuyente régimen pecuario',
      FACT: 'Factura',
      FCAM: 'Factura cambiaria',
      FESP: 'Factura especial',
      NCRE: 'Nota de crédito',
    });
  });

  it('los derogados van al final, en «Ya no se usan», y la factura especial ya se puede elegir', () => {
    const opciones = opcionesDeTipoSat();
    const de = (codigo: string) => opciones.find((opcion) => opcion.valor === codigo);
    expect(de('FAPE')?.texto).toContain('(solo antes de julio de 2025)');
    const grupos = opciones.map((opcion) => opcion.grupo);
    const alFinal = grupos.slice(grupos.indexOf('Ya no se usan'));
    expect(alFinal).toHaveLength(6);
    expect(new Set(alFinal)).toEqual(new Set(['Ya no se usan']));
    expect(de('FESP')).toMatchObject({ texto: 'FESP — Factura especial' });
    expect(opciones.some((opcion) => opcion.deshabilitada)).toBe(false);
    expect(esFacturaEspecial('FESP')).toBe(true);
    expect(esFacturaEspecial('FACT')).toBe(false);
  });
});

describe('tituloDelRegistro', () => {
  it('dice el tipo que se registra y, para cualquier factura, «Registrar factura»', () => {
    expect(tituloDelRegistro('NCRE')).toBe('Registrar nota de crédito');
    expect(tituloDelRegistro('NDEB')).toBe('Registrar nota de débito');
    expect(tituloDelRegistro(CODIGO_DE_RECIBO)).toBe('Registrar recibo');
    expect(tituloDelRegistro('FACT')).toBe('Registrar factura');
    expect(tituloDelRegistro('FESP')).toBe('Registrar factura');
    expect(tituloDelRegistro('')).toBe('Registrar factura');
  });
});
