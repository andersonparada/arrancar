import { describe, expect, it } from 'vitest';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import { ConsultarIsrDelMes } from './consultas-de-isr.js';
import { MarcarPresentada } from './marcar-presentada.js';
import { PagarDeclaracion } from './pagar-declaracion.js';
import { PagarIsrRetenido } from './isr-retenido.js';
import { PrepararDeclaracion } from './preparar-declaracion.js';
import { entornoDeDeclaraciones, operador, vista, type OpcionesDelEntorno } from './dobles-de-declaraciones.soporte.js';

const DICIEMBRE = '2026-12-01';
const cuenta = { cuentaBancariaId: 'cuenta-1' };
const numero = { numeroDePlanillaIgss: 'PL-1226', totalDeLaBoleta: '1400.00' };

/** Diciembre preparado el 2 de enero, ya cerrado, en un entorno cuyo reloj luego se mueve. */
async function diciembrePreparado(opciones: OpcionesDelEntorno) {
  const reloj = { ...opciones, hoy: '2027-01-02' };
  const entorno = entornoDeDeclaraciones(reloj);
  const ficha = (await new PrepararDeclaracion(entorno.dependencias).ejecutar(operador, {
    mes: DICIEMBRE,
    vista,
  })) as DeclaracionDto;
  return { ...entorno, ficha, mover: (hoy: string) => void (reloj.hoy = hoy) };
}

describe('el IGSS recibe el mes calendario vencido', () => {
  it('el 15 de diciembre preparar diciembre es solo una vista previa: no crea nada ni bloquea el mes', async () => {
    const { dependencias, anotaciones } = entornoDeDeclaraciones({ hoy: '2026-12-15' });

    const previa = await new PrepararDeclaracion(dependencias).ejecutar(operador, { mes: DICIEMBRE, vista });

    expect(previa).toMatchObject({ vistaPrevia: true, mes: DICIEMBRE, trabajadores: 2, total: '1400.00' });
    expect(previa).not.toHaveProperty('id');
    expect(anotaciones.auditoria).toEqual([]);
    expect(await dependencias.declaraciones.delMes(DICIEMBRE)).toBeNull();
  });

  it('la vista previa no muestra dinero sin permiso, pero tampoco se pide así', async () => {
    const { dependencias } = entornoDeDeclaraciones({ hoy: '2026-12-15' });
    await expect(
      Promise.resolve().then(() =>
        new PrepararDeclaracion(dependencias).ejecutar(operador, { mes: DICIEMBRE, vista: { verMontos: false } }),
      ),
    ).rejects.toMatchObject({ codigo: 'montos_sin_permiso' });
  });

  it('el 2 de enero prepara y presenta diciembre; el 15 de diciembre no se presenta', async () => {
    const { dependencias, ficha, mover } = await diciembrePreparado({});
    const presentar = new MarcarPresentada(dependencias);

    mover('2026-12-15');
    await expect(
      presentar.ejecutar(operador, { declaracionId: ficha.id, solicitud: numero, vista }),
    ).rejects.toMatchObject({ codigo: 'mes_no_cerrado' });

    mover('2027-01-02');
    const presentada = await presentar.ejecutar(operador, { declaracionId: ficha.id, solicitud: numero, vista });
    expect(presentada).toMatchObject({ estado: 'presentada', fechaDePresentacion: '2027-01-02' });
  });

  it('una fecha de presentación del 31 de diciembre para diciembre se rechaza', async () => {
    const { dependencias, ficha } = await diciembrePreparado({});

    await expect(
      new MarcarPresentada(dependencias).ejecutar(operador, {
        declaracionId: ficha.id,
        solicitud: { ...numero, fecha: '2026-12-31' },
        vista,
      }),
    ).rejects.toMatchObject({ codigo: 'mes_no_cerrado' });
  });

  it('la fecha de pago de la boleta tampoco puede ser anterior al cierre', async () => {
    const { dependencias, ficha } = await diciembrePreparado({});
    await new MarcarPresentada(dependencias).ejecutar(operador, { declaracionId: ficha.id, solicitud: numero, vista });
    const pagar = new PagarDeclaracion(dependencias);

    await expect(
      pagar.ejecutar(operador, { declaracionId: ficha.id, solicitud: { ...cuenta, fecha: '2026-12-31' }, vista }),
    ).rejects.toMatchObject({ codigo: 'mes_no_cerrado' });
    const pagada = await pagar.ejecutar(operador, {
      declaracionId: ficha.id,
      solicitud: { ...cuenta, fecha: '2027-01-02' },
      vista,
    });
    expect(pagada).toMatchObject({ estado: 'pagada', fechaDePago: '2027-01-02' });
  });
});

describe('pagar el ISR retenido de un mes que todavía no termina', () => {
  const pagarEl15 = (opciones: OpcionesDelEntorno) =>
    new PagarIsrRetenido(entornoDeDeclaraciones({ hoy: '2026-12-15', ...opciones }).dependencias).ejecutar(operador, {
      solicitud: { mes: DICIEMBRE, ...cuenta },
      vista,
    });

  it('por omisión se bloquea con mes_no_cerrado', async () => {
    await expect(pagarEl15({})).rejects.toMatchObject({ codigo: 'mes_no_cerrado' });
  });

  it('con la opción avisar se acepta con un aviso claro', async () => {
    const pago = await pagarEl15({ pagoDelIsrAntesDelCierre: 'avisar' });

    expect(pago.estado).toBe('vigente');
    expect(pago.avisos.map(({ codigo }) => codigo)).toEqual(['isr_pagado_antes_del_cierre']);
  });

  it('con el mes cerrado se paga sin aviso aunque la empresa elija bloquear', async () => {
    const pago = await new PagarIsrRetenido(entornoDeDeclaraciones({ hoy: '2027-01-05' }).dependencias).ejecutar(
      operador,
      { solicitud: { mes: DICIEMBRE, ...cuenta }, vista },
    );

    expect(pago.avisos).toEqual([]);
  });
});

describe('el aviso de recibos con ISR sin pagar', () => {
  const delMes = (opciones: OpcionesDelEntorno) =>
    new ConsultarIsrDelMes(entornoDeDeclaraciones(opciones).dependencias).ejecutar(operador, {
      mes: DICIEMBRE,
      vista,
    });

  it('con el criterio de pago avisa, sin cifras, que se verán en el mes en que se paguen', async () => {
    const respuesta = await delMes({ recibosConIsrSinPagar: 3 });

    expect(respuesta.avisos.filter(({ codigo }) => codigo !== 'isr_mes_sin_terminar')).toEqual([
      {
        codigo: 'isr_con_recibos_sin_pagar',
        detalle: 'Hay recibos aprobados con ISR que todavía no se pagan; se verán en el mes en que se paguen.',
      },
    ]);
  });

  it('no avisa si todo está pagado ni con el criterio de devengo', async () => {
    const cerrado = { hoy: '2027-01-05' };
    expect((await delMes({ ...cerrado, recibosConIsrSinPagar: 0 })).avisos).toEqual([]);
    expect((await delMes({ ...cerrado, recibosConIsrSinPagar: 3, mesDeRetencionDelIsr: 'devengo' })).avisos).toEqual(
      [],
    );
  });
});
