import { describe, expect, it } from 'vitest';
import type { RegimenDeIvaDeLaEmpresa } from '../../puertos/puertos-de-provisiones.js';
import { avisoDeEspecieConIva } from './aviso-de-especie-con-iva.js';

const operador = { empresaId: 'e', cuentaId: 'c', usuarioId: 'u' };
const conRegimen = (regimen: string | null): RegimenDeIvaDeLaEmpresa => ({ regimenIva: async () => regimen });

const avisoDe = (especieConIva: 'si' | 'no' | 'segun_regimen', regimen: string | null) =>
  avisoDeEspecieConIva(conRegimen(regimen), { operador, politica: { especieConIva }, fecha: '2026-12-15' });

describe('avisoDeEspecieConIva', () => {
  it('«si» avisa y «no» calla sin leer el régimen', async () => {
    expect(await avisoDe('si', null)).toHaveLength(1);
    expect(await avisoDe('no', 'general')).toEqual([]);
  });

  it('según el régimen: el general avisa', async () => {
    expect((await avisoDe('segun_regimen', 'general'))[0]).toContain('Ley del IVA, art. 3');
  });

  it('según el régimen: el pequeño contribuyente no causa IVA y no avisa', async () => {
    expect(await avisoDe('segun_regimen', 'pequeno_contribuyente')).toEqual([]);
    expect(await avisoDe('segun_regimen', 'pequeno_contribuyente_electronico')).toEqual([]);
  });

  it('según el régimen: si no se pudo leer pide verificar el régimen de IVA', async () => {
    expect((await avisoDe('segun_regimen', null))[0]).toContain('verifique su régimen de IVA');
  });
});
