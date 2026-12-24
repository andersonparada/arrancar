import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeHechos,
  datosDeFactura,
  eventoRegistrado,
} from '../../../pruebas/escenario-de-hechos.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeHechos>>;

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
});

const registrado = () => eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura(), 2);

describe('el motivo de un enlace que falta', () => {
  it('el motivo nombra el rol y el concepto que faltan, nunca su identificador', async () => {
    e.enlaces.quitar('gasto_por_concepto', 'concepto-1');
    e.llaves.porRol.set('gasto_por_concepto', [{ llave: 'concepto-1', nombre: 'Medicinas', activo: true }]);
    const evento = registrado();

    await e.avisar(evento);

    const { errorDetalle } = e.hechos.de(evento.id)!;
    expect(errorDetalle).toContain('para «Medicinas» (concepto');
    expect(errorDetalle).toContain('pulse «Volver a procesar»');
    expect(errorDetalle).not.toContain('concepto-1');
    expect(errorDetalle).not.toContain('gasto_por_concepto');
  });

  it('sin el nombre a la vista dice por qué se elige el enlace, sin identificador', async () => {
    e.enlaces.quitar('gasto_por_concepto', 'concepto-1');
    const evento = registrado();

    await e.avisar(evento);

    const { errorDetalle } = e.hechos.de(evento.id)!;
    expect(errorDetalle).toContain('que se elige por concepto');
    expect(errorDetalle).not.toContain('concepto-1');
  });
});
