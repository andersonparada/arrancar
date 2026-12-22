import { describe, expect, it } from 'vitest';
import { AVISO_DE_CUOTA_A_CARGO_DE_LA_EMPRESA } from './aviso-de-cuota-asumida.js';
import { proyectarMontosDeRecibo, type ReciboDto } from './recibo.dto.js';

const linea = (naturaleza: string, monto: string, origen = 'sistema') => ({
  naturaleza,
  monto,
  origen,
  valor: '4.8300',
});

const recibo = (lineas: ReturnType<typeof linea>[]) =>
  ({ cotizaIgss: true, baseSeguridadSocial: '1000.00', avisos: [], lineas }) as unknown as ReciboDto;

const avisoDe = (datos: ReciboDto, verMontos = true) =>
  proyectarMontosDeRecibo(datos, { verMontos, verEmbargos: true }).avisos.find(
    ({ codigo }) => codigo === AVISO_DE_CUOTA_A_CARGO_DE_LA_EMPRESA,
  );

describe('aviso de la cuota que paga la empresa (§37.18, decisión 5)', () => {
  it('suma la línea asumida', () => {
    expect(avisoDe(recibo([linea('igss_laboral_asumida', '12.50')]))?.monto).toBe('12.50');
  });

  it('en un recibo sin línea asumida, es lo que se le bajó a mano a la cuota', () => {
    expect(avisoDe(recibo([linea('igss_laboral', '40.00', 'ajuste_manual')]))?.monto).toBe('8.30');
  });

  it('sin permiso de montos avisa sin la cifra', () => {
    const aviso = avisoDe(recibo([linea('igss_laboral_asumida', '12.50')]), false);

    expect(aviso).toBeDefined();
    expect(aviso).not.toHaveProperty('monto');
  });

  it('con la cuota completa no avisa', () => {
    expect(avisoDe(recibo([linea('igss_laboral', '48.30')]))).toBeUndefined();
  });
});
