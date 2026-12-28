import { describe, expect, it } from 'vitest';
import { exigirDatosDeCamada, exigirEspecieConCamada, exigirLoteDeLaCamada } from './camada.js';
import { CamadaInvalida, MismoCelo, PartoInvalido } from './errores-de-reproduccion.js';
import { exigirDatosDelParto } from './reglas-del-parto.js';
import { exigirOtroCelo } from './servicio.js';

const sinDueno = { propietarioId: null, propietario: null, porcentajePropio: null };
const cerda = { especie: 'porcino' as const, localidadId: 'finca', propiedad: 'propio', ...sinDueno };

describe('camada', () => {
  it('es solo de las cerdas', () => {
    expect(() => exigirEspecieConCamada('porcino')).not.toThrow();
    expect(() => exigirEspecieConCamada('bovino')).toThrow(CamadaInvalida);
  });

  it('con nacidos vivos pide lote; sin ellos no admite lote ni peso', () => {
    expect(() => exigirDatosDeCamada({ criasVivas: 12, loteId: null, pesoTotalKg: null })).toThrow(CamadaInvalida);
    expect(() => exigirDatosDeCamada({ criasVivas: 0, loteId: 'lote', pesoTotalKg: null })).toThrow(CamadaInvalida);
    expect(() => exigirDatosDeCamada({ criasVivas: 0, loteId: null, pesoTotalKg: '3' })).toThrow(CamadaInvalida);
    expect(() => exigirDatosDeCamada({ criasVivas: 12, loteId: 'lote', pesoTotalKg: '17.4' })).not.toThrow();
  });

  it('va a un lote de cerdos, de su finca y de su mismo dueño y porcentaje', () => {
    expect(() => exigirLoteDeLaCamada(cerda, cerda)).not.toThrow();
    const otroDueno = { ...cerda, propiedad: 'de_tercero', propietario: 'Don Juan' };
    for (const lote of [{ ...cerda, localidadId: 'otra' }, otroDueno, { ...cerda, especie: 'ovino' as const }])
      expect(() => exigirLoteDeLaCamada(cerda, lote)).toThrow(CamadaInvalida);
    const sociedad = { ...otroDueno, propiedad: 'en_sociedad', porcentajePropio: '50.00' };
    expect(() => exigirLoteDeLaCamada(sociedad, { ...sociedad, porcentajePropio: '50' })).not.toThrow();
    expect(() => exigirLoteDeLaCamada(sociedad, { ...sociedad, porcentajePropio: '40' })).toThrow(CamadaInvalida);
  });

  it('con tercero registrado en ambos el dueño se compara por id; si a uno le falta, por nombre', () => {
    const deTercero = { ...cerda, propiedad: 'de_tercero', propietario: 'Juan Pérez' };
    const renombrado = { ...deTercero, propietario: 'Juan Pérez López' };

    expect(() =>
      exigirLoteDeLaCamada({ ...deTercero, propietarioId: 't1' }, { ...renombrado, propietarioId: 't1' }),
    ).not.toThrow();
    expect(() => exigirLoteDeLaCamada(deTercero, { ...deTercero, propietarioId: 't1' })).not.toThrow();
    expect(() =>
      exigirLoteDeLaCamada({ ...deTercero, propietarioId: 't1' }, { ...deTercero, propietarioId: 't2' }),
    ).toThrow(CamadaInvalida);
  });

  it('solo de momias se anota como aborto', () => {
    const momias = { tipo: 'normal' as const, criasVivas: 0, criasMuertas: 0, criasMomificadas: 3 };

    expect(() => exigirDatosDelParto(momias, 'porcino')).toThrow(PartoInvalido);
    expect(() => exigirDatosDelParto(momias, 'porcino')).toThrow(/como aborto/);
    expect(() => exigirDatosDelParto({ ...momias, tipo: 'aborto' }, 'porcino')).not.toThrow();
  });

  it('dos dosis a 5 días o menos son el mismo celo; a 6 ya no', () => {
    expect(() => exigirOtroCelo(['2026-02-01'], '2026-02-02')).toThrow(MismoCelo);
    expect(() => exigirOtroCelo(['2026-02-06'], '2026-02-01')).toThrow(MismoCelo);
    expect(() => exigirOtroCelo(['2026-02-01'], '2026-02-07')).not.toThrow();
  });
});
