import { beforeEach, describe, expect, it } from 'vitest';
import { AVISO_DE_FALTANTE_DE_UN_ANIO_ANTERIOR, avisosDeRepartos } from '../../../dominio/avisos-de-soporte.js';
import { EscenarioDeSoporteYFactura } from '../../../pruebas/escenario-de-soporte-y-factura.js';
import { LineaSinMovimiento } from '../../errores-de-soporte-y-factura.js';

let e: EscenarioDeSoporteYFactura;

beforeEach(() => {
  e = new EscenarioDeSoporteYFactura();
});

/** Se aprobó sin soporte (queda marcada) y después se completó: tiene soporte y la marca. */
async function completado() {
  const faltante = await e.faltantes({ soporte: false });
  await e.completarSoporte(faltante.ajusteId, faltante.lineaId);
  return faltante;
}

const factura = (ajuste: { lineas: { factura: { estado: string; porque: string | null } }[] }) =>
  ajuste.lineas[0]!.factura;

describe('la respuesta de la factura al dejar sin soporte', () => {
  beforeEach(() => e.entran('2026-08-01'));

  it('«No se factura» por la causa exceptuada vuelve a «Pendiente»', async () => {
    const faltante = await completado();
    expect(factura(await e.noSeFactura(faltante))).toMatchObject({ porque: 'causa_exceptuada' });

    expect(factura(await e.dejarSin(faltante))).toMatchObject({ estado: 'pendiente', porque: null });
  });

  it('la de una empresa sin débito fiscal se conserva', async () => {
    const faltante = await completado();
    e.fiscal.regimen = 'pequeno_contribuyente';
    await e.noSeFactura(faltante);

    expect(factura(await e.dejarSin(faltante))).toMatchObject({ porque: 'sin_debito_fiscal' });
  });

  it('«Facturado» se conserva', async () => {
    const faltante = await completado();
    await e.facturar(faltante);

    expect(factura(await e.dejarSin(faltante))).toMatchObject({ estado: 'anotada' });
  });
});

describe('lo que no cuesta nada', () => {
  beforeEach(() => e.entran('2025-06-01', '0.00'));

  it('«No se factura» por no tener costo se conserva', async () => {
    const faltante = await e.faltantes({ soporte: false, fecha: '2025-06-05' });
    await e.completarSoporte(faltante.ajusteId, faltante.lineaId);
    e.ajustes.extras.set(faltante.lineaId, {
      ...e.ajustes.extras.get(faltante.lineaId),
      facturaResolucion: 'no_se_factura',
      sinFacturaPor: 'sin_costo',
    });

    expect(factura(await e.dejarSin(faltante))).toMatchObject({ estado: 'no_se_factura', porque: 'sin_costo' });
  });

  it('un faltante de un año anterior con costo Q0.00 no avisa ni publica', async () => {
    const faltante = await e.faltantes({ soporte: true, fecha: '2025-06-05' });

    const ajuste = await e.dejarSin(faltante);

    expect(ajuste.avisos).not.toContain(AVISO_DE_FALTANTE_DE_UN_ANIO_ANTERIOR);
    expect(e.publicador.publicados).toEqual([]);
  });
});

describe('el aviso del flete o la rebaja', () => {
  const dejarConRepartos = async (monto: bigint, cambios: { verCostos?: boolean; fecha?: string } = {}) => {
    const fecha = cambios.fecha ?? '2026-08-10';
    await e.entran(`${fecha.slice(0, 4)}-06-01`);
    const faltante = await e.faltantes({ soporte: true, fecha });
    e.soporteYFactura.repartos.set(e.movimientoDe(faltante.lineaId), monto);
    return (await e.dejarSin(faltante, cambios)).avisos;
  };

  it('dice el flete o la rebaja, con el monto solo si se ven los costos', async () => {
    expect(await dejarConRepartos(3_000n)).toEqual(expect.arrayContaining(avisosDeRepartos([3_000n], true)));
    expect(await dejarConRepartos(-3_000n)).toEqual(expect.arrayContaining(avisosDeRepartos([-3_000n], true)));
    const sinCostos = await dejarConRepartos(3_000n, { verCostos: false });
    expect(sinCostos).toEqual(expect.arrayContaining(avisosDeRepartos([3_000n], false)));
    expect(sinCostos.join(' ')).not.toContain('Q30.00');
  });

  it('no sale con el flete anulado ni en un faltante de un año anterior', async () => {
    const anulado = await dejarConRepartos(0n);
    const anterior = await dejarConRepartos(3_000n, { fecha: '2025-06-05' });

    expect([...anulado, ...anterior].join(' ')).not.toContain('que no se movi');
    expect(anterior).toContain(AVISO_DE_FALTANTE_DE_UN_ANIO_ANTERIOR);
  });
});

/** Dos faltantes con soporte que usan el mismo archivo (la base todavía lo impide; VCJ-4j lo permitirá). */
async function compartido() {
  const faltante = await e.faltantes({ cuantos: 2, soporte: true });
  const [primera, segunda] = e.ajustes.guardados.get(faltante.ajusteId)!.lineas;
  segunda!.soporteArchivoId = primera!.soporteArchivoId;
  return faltante;
}

const conSoporte = (faltante: { lineaIds: string[] }) =>
  faltante.lineaIds.map((id) => e.ajustes.extras.get(id)!.conSoporte);

describe('las líneas que comparten el archivo', () => {
  beforeEach(() => e.entran('2026-08-01'));

  it('se dejan sin soporte todas solo si se pide', async () => {
    const una = await compartido();
    await e.dejarSin(una);
    expect(conSoporte(una)).toEqual([false, true]);

    const todas = await compartido();
    e.publicador.publicados.length = 0;
    await e.dejarSin(todas, { tambienLasQueLoComparten: true });

    expect(conSoporte(todas)).toEqual([false, false]);
    expect(e.publicador.publicados).toHaveLength(2);
    expect(e.archivos.desligados.slice(-2).map(({ lineaId }) => lineaId)).toEqual(todas.lineaIds);
  });

  it('se corrigen todas solo si se pide', async () => {
    const faltante = await compartido();

    const una = await e.corregirSoporte(faltante, false);
    expect(una.lineas.map((l) => l.soporteNumero)).toEqual(['D-9', 'D-1']);
    const todas = await e.corregirSoporte(faltante, true, 'D-10');

    expect(todas.lineas.map((l) => l.soporteNumero)).toEqual(['D-10', 'D-10']);
  });

  it('una línea sin movimiento no deja cambiar ninguna, sola o junto a otra que sí lo tiene', async () => {
    const faltante = await compartido();
    delete e.ajustes.extras.get(faltante.lineaIds[1]!)!.movimientoId;
    const segunda = { ajusteId: faltante.ajusteId, lineaId: faltante.lineaIds[1]! };

    await expect(e.dejarSin(segunda)).rejects.toThrow(LineaSinMovimiento);
    await expect(e.dejarSin(faltante, { tambienLasQueLoComparten: true })).rejects.toThrow(LineaSinMovimiento);

    expect(conSoporte(faltante)).toEqual([true, true]);
    expect(e.publicador.publicados).toEqual([]);
    expect(e.archivos.desligados).toEqual([]);
    await expect(e.corregirSoporte(segunda, false)).resolves.toBeDefined();
  });
});
