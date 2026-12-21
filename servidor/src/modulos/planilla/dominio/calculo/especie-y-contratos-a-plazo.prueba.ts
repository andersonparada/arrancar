import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_SUELDO,
  asignadoDe,
  entradaDeEjemplo,
  montoDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { EntradaDeCalculo } from './entrada.js';

const MARZO = { desde: '2026-03-01', hasta: '2026-03-31' };

describe('la especie no entra en el neto que se paga (B1, PL-CT)', () => {
  const ventaja = asignadoDe('ventaja_economica', { valor: '500.00' }, { proporcional: false });
  const conVentaja = reciboDe(
    entradaDeEjemplo({ tramos: [tramoDe(MARZO, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario'), ventaja])] }),
  );
  const sinVentaja = reciboDe(entradaDeEjemplo());

  it('cuenta en lo devengado y en las bases, pero no suma al neto', () => {
    expect(conVentaja.devengado).toBe(sinVentaja.devengado + 50_000);
    expect(conVentaja.especie).toBe(50_000);
    expect(conVentaja.bases.seguridadSocial).toBe(sinVentaja.bases.seguridadSocial + 50_000);
  });

  it('el neto es el devengado en dinero menos los descuentos: sin pago doble', () => {
    const cuotaDeMas = conVentaja.descuentos - sinVentaja.descuentos;

    expect(conVentaja.neto).toBe(conVentaja.devengado - conVentaja.especie - conVentaja.descuentos);
    expect(conVentaja.neto).toBe(sinVentaja.neto - cuotaDeMas);
  });

  it('sin especie, el neto sigue siendo el devengado menos los descuentos', () => {
    expect(sinVentaja.especie).toBe(0);
    expect(sinVentaja.neto).toBe(sinVentaja.devengado - sinVentaja.descuentos);
  });
});

describe('indemnización en contratos a plazo (B4, P-33 c; caso 1 de §23.4.8)', () => {
  const con = (tipoDeContrato: 'indefinido' | 'plazo_fijo' | 'obra_determinada', enPlazo = false) => {
    const base = entradaDeEjemplo();
    const entrada: EntradaDeCalculo = {
      ...base,
      trabajador: { ...base.trabajador, tipoDeContrato },
      configuracion: { ...base.configuracion, indemnizacionEnContratosAPlazo: enPlazo },
    };
    return reciboDe(entrada);
  };

  it('el indefinido provisiona indemnización', () => {
    expect(montoDe(con('indefinido'), 'PROV_INDEMNIZ')).toBeGreaterThan(0);
  });

  it('el plazo fijo y la obra determinada no la provisionan por omisión', () => {
    expect(montoDe(con('plazo_fijo'), 'PROV_INDEMNIZ')).toBe(0);
    expect(montoDe(con('obra_determinada'), 'PROV_INDEMNIZ')).toBe(0);
  });

  it('con la configuración de la empresa, el plazo fijo sí la provisiona', () => {
    expect(montoDe(con('plazo_fijo', true), 'PROV_INDEMNIZ')).toBe(montoDe(con('indefinido'), 'PROV_INDEMNIZ'));
  });
});
