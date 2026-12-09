import { describe, expect, it } from 'vitest';
import type { FormatoDeChequeDetalle, PlantillaDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import { consejoParaElRechazo, vistaDeAdopcion } from './adopcion-de-version';
import { formatoDeEjemplo } from './ejemplos-de-formato';

const plantillaNueva = (): PlantillaDeCheque => {
  const formato = formatoDeEjemplo();
  formato.beneficiario.xMm = 27;
  return { clave: 'cheque_suelto', version: 2, nombre: 'Cheque suelto', descripcion: '', formato };
};

const detalle = (cambios: Partial<FormatoDeChequeDetalle> = {}): FormatoDeChequeDetalle => ({
  id: 'f1',
  nombre: 'Banco',
  base: 'cheque_suelto',
  versionDeBase: 1,
  ajustes: { montoEnNumeros: { xMm: 130 } },
  probado: true,
  probadoEn: '2026-12-01T10:00:00Z',
  activo: true,
  chequerasQueLoUsan: 1,
  versionNueva: { version: 2, motivo: 'Se corrigió la posición del beneficiario' },
  resuelto: { ...formatoDeEjemplo(), montoEnNumeros: { ...formatoDeEjemplo().montoEnNumeros, xMm: 130 } },
  danado: false,
  ...cambios,
});

describe('vistaDeAdopcion', () => {
  it('pone los ajustes de la cuenta sobre la versión nueva y dice lo que cambia', () => {
    const vista = vistaDeAdopcion(detalle(), plantillaNueva());
    expect(vista?.version).toBe(2);
    expect(vista?.motivo).toBe('Se corrigió la posición del beneficiario');
    expect(vista?.despues.beneficiario.xMm).toBe(27);
    expect(vista?.despues.montoEnNumeros.xMm).toBe(130);
    expect(vista?.cambios.map((c) => c.texto)).toEqual(['Beneficiario: pasa de 25 a 27 mm desde la izquierda']);
    expect(vista?.fueraDelPapel).toEqual([]);
  });

  it('avisa si con la versión nueva un campo quedaría fuera del papel', () => {
    const plantilla = plantillaNueva();
    plantilla.formato.papel = { anchoMm: 120, altoMm: 76 };
    const vista = vistaDeAdopcion(detalle(), plantilla);
    expect(vista?.fueraDelPapel.map((fuera) => fuera.clave)).toContain('montoEnNumeros');
  });

  it('sin versión nueva, dañado o sin plantilla no hay qué mostrar', () => {
    expect(vistaDeAdopcion(detalle({ versionNueva: null }), plantillaNueva())).toBeNull();
    expect(vistaDeAdopcion(detalle({ resuelto: null, danado: true }), plantillaNueva())).toBeNull();
    expect(vistaDeAdopcion(detalle(), undefined)).toBeNull();
  });
});

describe('consejoParaElRechazo', () => {
  it('dice cómo seguir cuando el ajuste fino de alguna chequera ya no cabe', () => {
    expect(consejoParaElRechazo('ajustes_no_caben_en_la_version')).toContain('ajuste fino');
  });

  it('un error que no conoce no inventa consejo', () => {
    expect(consejoParaElRechazo('otro')).toBeNull();
  });
});
