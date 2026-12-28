/**
 * ASU-EMP, revisión: el sueldo semanal entra en los controles del asueto; mover o quitar uno después de calcular obliga a
 * calcular de nuevo; el que nadie cobró se puede corregir; y dos en la misma semana dan sus dos bonificaciones. Semanas de
 * lunes a domingo desde el 2 de marzo de 2026.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  accionesDeAsuetos,
  datosDelAsueto,
  MOTIVOS,
  pagado,
  prepararAsuetos,
  RUTA_DE_ASUETOS,
} from './planilla-asuetos-de-empresa.soporte.js';
import type { EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDePersona } from './planilla-reportes-contingencia.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let de: EscenarioDePlanilla;

const { enLaPlanilla, exito, asuetoDeEmpresa, calculada, sinPagar } = accionesDeAsuetos(() => ({ cuenta, de }));

const cambiarFecha = (id: string, fecha: string) =>
  cuenta.propietario.put(`${RUTA_DE_ASUETOS}/${id}`, datosDelAsueto(fecha));

const quitar = (id: string) => cuenta.propietario.delete(`${RUTA_DE_ASUETOS}/${id}`);

const inactivar = async (id: string, fecha: string) => {
  const cuerpo = { ...datosDelAsueto(fecha), activo: false };
  expect((await cuenta.propietario.put(`${RUTA_DE_ASUETOS}/${id}`, cuerpo)).estado).toBe(200);
};

async function exigirRecalculo(planillaId: string) {
  const rechazada = await enLaPlanilla(planillaId, 'aprobar', MOTIVOS);
  expect(rechazada.cuerpo.error?.codigo, JSON.stringify(rechazada.cuerpo)).toBe('asuetos_cambiados_desde_el_calculo');
  await exito(planillaId, 'calcular');
}

/** Un grupo donde solo está una persona con sueldo de Q896.00 por semana (Q128.00 diarios). */
async function grupoDeSueldoSemanal(): Promise<string> {
  const grupo = await cuenta.propietario.post('/api/planilla/grupos-de-pago', {
    codigo: 'SUELDO-SEM',
    nombre: 'Sueldo semanal',
    periodicidad: 'semanal',
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(901, { tipoDePago: 'sueldo', salarioBase: '896', unidadDelSalario: 'semana' }),
  );
  expect(puesto.estado, JSON.stringify(puesto.cuerpo)).toBe(201);
  await altaDePersona(cuenta, {
    escenario: de,
    puestoId: puesto.cuerpo.id as string,
    cambios: { condicion: { grupoDePagoId: grupo.cuerpo.id } },
  });
  return grupo.cuerpo.id as string;
}

beforeAll(async () => {
  ({ cuenta, de } = await prepararAsuetos(entorno, 'Asuetos revisados'));
}, 120_000);

describe('el asueto en un grupo de sueldo semanal', () => {
  it('no aprueba lo calculado sin él, no se elimina ya pagado y la aprobada avisa y se complementa', async () => {
    const grupo = await grupoDeSueldoSemanal();
    const antes = await calculada(3, [], grupo);
    const asuetoId = await asuetoDeEmpresa('2026-03-25');
    await exigirRecalculo(antes);
    expect(await pagado(antes, 'asueto_pagado')).toBe('128.00');
    await exito(antes, 'aprobar', MOTIVOS);
    expect((await quitar(asuetoId)).cuerpo.error?.codigo).toBe('asueto_de_empresa_usado');

    const aprobada = await calculada(6, [], grupo);
    await exito(aprobada, 'aprobar', MOTIVOS);
    await asuetoDeEmpresa('2026-04-15');
    expect(await sinPagar(aprobada)).toMatchObject([{ asueto: '128.00' }]);
    const complementaria = (await exito(aprobada, 'complementaria')) as { id: string };
    await exito(complementaria.id, 'calcular');
    expect(await pagado(complementaria.id, 'asueto_pagado')).toBe('128.00');
    await exito(complementaria.id, 'aprobar', MOTIVOS);
    const otra = (await exito(aprobada, 'complementaria')) as { id: string };
    const vacia = await enLaPlanilla(otra.id, 'calcular');
    expect(vacia.cuerpo.error?.mensaje, JSON.stringify(vacia.cuerpo)).toContain('no tiene nada que pagar');
  }, 120_000);
});

describe('corregir un asueto de la empresa', () => {
  it('moverlo o quitarlo después de calcular obliga a calcular de nuevo', async () => {
    const movida = await calculada(7, ['2026-04-20', '2026-04-21']);
    const movido = await asuetoDeEmpresa('2026-04-22');
    await exito(movida, 'calcular');
    expect((await cambiarFecha(movido, '2026-07-15')).estado).toBe(200);
    await exigirRecalculo(movida);
    expect(await pagado(movida, 'asueto_pagado')).toBe('0.00');

    const quitado = await asuetoDeEmpresa('2026-05-06');
    const sinEl = await calculada(9, ['2026-05-04', '2026-05-05']);
    expect((await quitar(quitado)).estado).toBe(204);
    await exigirRecalculo(sinEl);
    expect(await pagado(sinEl, 'asueto_pagado')).toBe('0.00');
  }, 120_000);

  it.each([
    {
      como: 'eliminarlo',
      semana: 13,
      fecha: '2026-06-03',
      dias: ['2026-06-01', '2026-06-02'],
      despues: quitar,
      estado: 204,
    },
    {
      como: 'reactivarlo con otra fecha',
      semana: 14,
      fecha: '2026-06-10',
      dias: ['2026-06-08', '2026-06-09'],
      despues: (id: string) => cambiarFecha(id, '2026-07-22'),
      estado: 200,
    },
  ])(
    'inactivarlo y $como después de calcular obliga a calcular de nuevo',
    async ({ semana, fecha, dias, despues, estado }) => {
      const asuetoId = await asuetoDeEmpresa(fecha);
      const id = await calculada(semana, dias);
      expect(await pagado(id, 'asueto_pagado')).toBe('128.00');

      await inactivar(asuetoId, fecha);
      expect((await despues(asuetoId)).estado).toBe(estado);

      await exigirRecalculo(id);
      expect(await pagado(id, 'asueto_pagado')).toBe('0.00');
    },
    120_000,
  );

  it('el escrito en un período aprobado que nadie cobró se corrige y se elimina', async () => {
    const id = await calculada(10, ['2026-05-11', '2026-05-12']);
    await exito(id, 'aprobar', MOTIVOS);
    const asuetoId = await asuetoDeEmpresa('2026-05-13');

    const corregido = await cambiarFecha(asuetoId, '2026-05-14');
    expect(corregido.estado, JSON.stringify(corregido.cuerpo)).toBe(200);
    expect((await quitar(asuetoId)).estado).toBe(204);
  }, 120_000);
});

describe('dos asuetos en la misma semana', () => {
  it('la ordinaria y la complementaria suman lo mismo que todo junto', async () => {
    await asuetoDeEmpresa('2026-05-21');
    const ordinaria = await calculada(11, ['2026-05-18', '2026-05-19', '2026-05-22', '2026-05-23']);
    await exito(ordinaria, 'aprobar', MOTIVOS);
    await asuetoDeEmpresa('2026-05-20');
    const complementaria = (await exito(ordinaria, 'complementaria')) as { id: string };
    await exito(complementaria.id, 'calcular');

    await asuetoDeEmpresa('2026-05-27');
    await asuetoDeEmpresa('2026-05-28');
    const junta = await calculada(12, ['2026-05-25', '2026-05-26', '2026-05-29', '2026-05-30']);
    for (const clave of ['asueto_pagado', 'septimo_dia', 'bonificacion_incentivo']) {
      const enDos = Number(await pagado(ordinaria, clave)) + Number(await pagado(complementaria.id, clave));
      expect(enDos, clave).toBeCloseTo(Number(await pagado(junta, clave)), 1);
    }
  }, 120_000);
});

describe('lo pagado de menos en una aprobada que ya pagó un asueto (QA-15)', () => {
  it('dice solo lo que falta, lo mismo que paga la complementaria', async () => {
    await asuetoDeEmpresa('2026-06-17');
    const ordinaria = await calculada(15, ['2026-06-15', '2026-06-16', '2026-06-18', '2026-06-19']);
    await exito(ordinaria, 'aprobar', MOTIVOS);
    expect(await pagado(ordinaria, 'asueto_pagado')).toBe('128.00');

    await asuetoDeEmpresa('2026-06-20');
    expect(await sinPagar(ordinaria)).toMatchObject([{ asueto: '128.00' }]);
    const complementaria = (await exito(ordinaria, 'complementaria')) as { id: string };
    await exito(complementaria.id, 'calcular');
    expect(await pagado(complementaria.id, 'asueto_pagado')).toBe('128.00');
  }, 120_000);
});
