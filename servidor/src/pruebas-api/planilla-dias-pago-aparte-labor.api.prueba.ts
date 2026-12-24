import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import * as atencion from './planilla-dias-atencion.soporte.js';
import * as dias from './planilla-dias.soporte.js';
import { PERIODO_DE_CONTINGENCIA, RUTA_DE_CONTINGENCIA } from './planilla-reportes-contingencia.soporte.js';

/** PL-DIA-6b: lo menos de ley de «Se pagó aparte» cuenta el precio pactado de la labor (CT arts. 121 y 128). */
const entorno = usarEntornoApi();
let de: dias.EscenarioDelDia;
/** Por hora a Q25, más que la hora del jornal de Q130. */
let aVeinticinco: string;
let sinPrecio: string;

interface Anotado {
  persona: string;
  fecha: string;
  formaId: string;
  horas: string;
}

async function porRevisar({ persona, fecha, formaId, horas }: Anotado) {
  const cuerpo = dias.cuerpoDelDia(de.escenario, {
    cuadrillaId: await dias.nuevaCuadrilla(de.cuenta, de.escenario),
    fecha,
    personas: [dias.presente(persona)],
    tarjetas: [dias.tarjeta(formaId, [persona], { renglones: [{ persona, horas }] })],
  });
  const respuesta = await de.cuenta.propietario.post(dias.RUTA_DE_DIAS, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  const { diaId } = respuesta.cuerpo as { diaId: string };
  return (await atencion.personaDelDia(de.cuenta.propietario, diaId, persona)).revisiones[0]!.id;
}

async function pagar(revisionId: string, monto: string) {
  const respuesta = await atencion.atender(de.cuenta.propietario, revisionId, {
    atencion: 'pagada_aparte',
    conceptoId: de.escenario.conceptos.bono,
    monto,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo.avisos as { codigo: string; mensaje: string }[];
}

async function marcadasEnLaContingencia() {
  const respuesta = await de.cuenta.propietario.get(`${RUTA_DE_CONTINGENCIA}${PERIODO_DE_CONTINGENCIA}`);
  const filas = respuesta.cuerpo.filas as { aviso: string }[];
  return filas.filter((f) => f.aviso === 'trabajo_pagado_bajo_lo_de_ley').length;
}

async function quedoBajo(revisionId: string) {
  const [fila] = await comoPropietario<{ bajo_lo_de_ley: boolean }>(
    `select bajo_lo_de_ley from planilla.revisiones_del_dia where id = $1`,
    [revisionId],
  );
  return fila!.bajo_lo_de_ley;
}

beforeAll(async () => {
  de = await dias.prepararElDia(entorno, 'El día con precio de labor', 'propietariodialabor');
  const porHora = { forma: 'hora', usaJornalDeLaPersona: false };
  aVeinticinco = await dias.crearForma(de.cuenta, porHora, { precio: '25' });
  sinPrecio = await dias.crearForma(de.cuenta, porHora);
}, 120_000);

describe('el precio de la labor en lo que se paga aparte', () => {
  it.each([
    { caso: 'domingo sin el recargo', quien: 1, fecha: '2026-03-15', horas: '8', monto: '200', toca: 'Q300.00' },
    { caso: 'horas sobre el máximo', quien: 3, fecha: '2026-03-17', horas: '14', monto: '48', toca: 'Q75.00' },
  ])(
    '$caso: avisa con la cifra de la labor y queda en la contingencia',
    async ({ quien, fecha, horas, monto, toca }) => {
      const revisionId = await porRevisar({ persona: de.gente[quien]!, fecha, formaId: aVeinticinco, horas });
      const antes = await marcadasEnLaContingencia();

      const avisos = await pagar(revisionId, monto);

      expect(avisos.find((a) => a.codigo === 'pago_bajo_lo_de_ley')?.mensaje).toContain(`al menos ${toca}`);
      expect(await quedoBajo(revisionId)).toBe(true);
      expect(await marcadasEnLaContingencia()).toBe(antes + 1);
    },
    60_000,
  );

  it('con el precio de la labor pendiente avisa que no se pudo comprobar', async () => {
    const datos = { persona: de.gente[2]!, fecha: '2026-03-22', formaId: sinPrecio, horas: '8' };
    const revisionId = await porRevisar(datos);

    const avisos = await pagar(revisionId, '500');

    expect(avisos.find((a) => a.codigo === 'pago_sin_comprobar')?.mensaje).toContain('el precio de la labor');
    expect(await quedoBajo(revisionId)).toBe(false);
  }, 60_000);
});
