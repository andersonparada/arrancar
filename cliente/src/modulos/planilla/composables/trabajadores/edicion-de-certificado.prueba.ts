import { describe, expect, it } from 'vitest';
import {
  certificadoAbierto,
  certificadoCerrado,
  consultaDelCertificado,
  problemasDelCertificado,
  relacionConCertificado,
} from './edicion-de-certificado';

describe('certificado de trabajo (CT art. 87)', () => {
  it('se abre vacío: sin eficiencia, sin conducta y sin causa', () => {
    expect(certificadoAbierto('r1')).toEqual({
      abierta: true,
      relacionId: 'r1',
      eficiencia: '',
      conducta: '',
      causa: false,
    });
    expect(certificadoCerrado().abierta).toBe(false);
  });

  it('solo hay certificado cuando la relación terminó', () => {
    expect(relacionConCertificado({ fechaDeFin: '2026-12-15' })).toBe(true);
    expect(relacionConCertificado({ fechaDeFin: null })).toBe(false);
  });

  it('sin pedir nada no manda nada, y lo vacío o en blanco tampoco viaja', () => {
    expect(consultaDelCertificado(certificadoAbierto('r1'))).toEqual({});
    expect(consultaDelCertificado({ ...certificadoAbierto('r1'), eficiencia: '   ', conducta: '' })).toEqual({});
  });

  it('manda solo lo que el trabajador pidió, sin espacios de más', () => {
    const edicion = { ...certificadoAbierto('r1'), eficiencia: ' Muy buena ', causa: true };
    expect(consultaDelCertificado(edicion)).toEqual({ eficiencia: 'Muy buena', causa: true });
    expect(consultaDelCertificado({ ...certificadoAbierto('r1'), conducta: 'Excelente' })).toEqual({
      conducta: 'Excelente',
    });
  });

  it('pasarse de 300 letras en eficiencia o conducta avisa cuál campo acortar', () => {
    const largo = 'a'.repeat(301);
    expect(problemasDelCertificado(certificadoAbierto('r1'))).toEqual({});
    expect(problemasDelCertificado({ ...certificadoAbierto('r1'), eficiencia: 'a'.repeat(300) })).toEqual({});
    const problemas = problemasDelCertificado({ ...certificadoAbierto('r1'), eficiencia: largo, conducta: largo });
    expect(Object.keys(problemas).sort()).toEqual(['conducta', 'eficiencia']);
    expect(problemas.eficiencia).toContain('acórtelo');
  });
});
