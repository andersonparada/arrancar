/**
 * PL-8g (§37.25, 4 y 6): «salió a otra persona» con Contabilidad activa, corregido el 15 de julio: entrega del mismo mes,
 * de un mes abierto, de uno cerrado y de un ejercicio cerrado; monto igual, menor y mayor, y corrección en cadena.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import {
  anularPorError,
  enlazarCuentas,
  entregarAnticipo,
  iniciarContabilidad,
  movimientosDeCaja,
  ok,
  otraPersona,
  prepararEmpresa,
  saldosDe,
  separacion,
  type Empresa,
} from './planilla-pl8g-correccion.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-07-15T18:00:00Z') });

const entorno = usarEntornoApi();
let empresa: Empresa;

beforeAll(async () => {
  empresa = await prepararEmpresa(entorno, 'salioaotra', '2026-01-01');
  await iniciarContabilidad(empresa.cuenta, '2026-01-01', 'desde_la_carga');
  await enlazarCuentas(empresa);
});

async function parDePersonas(fecha: string) {
  const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
  const deA = await entregarAnticipo(empresa, a, { fecha });
  return { a, b, deA };
}

async function corregir(caso: { a: string; b: string; deA: string }, datos: { fecha: string; monto?: string }) {
  const respuesta = await anularPorError(empresa.cuenta.propietario, {
    descuentoId: caso.deA,
    a: { trabajadorId: caso.b, ...datos },
  });
  ok(respuesta);
  const deB = respuesta.cuerpo.corregidoEnDescuentoId as string;
  const codigos = (respuesta.cuerpo.advertencias as { codigo: string }[]).map(({ codigo }) => codigo);
  const documentos = [caso.deA, deB];
  return {
    deB,
    codigos,
    advertencias: respuesta.cuerpo.advertencias as { codigo: string; detalle: string }[],
    saldos: await saldosDe(empresa, documentos, [caso.a, caso.b]),
    movimientos: await movimientosDeCaja(empresa, documentos),
  };
}

/** Reversa de A el 15 de julio, partida de B en `fechaDeB`, A en cero, B en Q500 y la caja de la corrección en cero. */
async function comprobar(entrega: string, fechaDeB: string) {
  const caso = await parDePersonas(entrega);
  const hecho = await corregir(caso, { fecha: entrega });

  expect(hecho.saldos).toEqual({ porCobrar: [0, 50_000], caja: -50_000, otrasCuentas: 0 });
  expect(hecho.movimientos.map(({ documento, fecha, centavos }) => [documento, fecha, centavos])).toEqual(
    expect.arrayContaining([
      [caso.deA, entrega, -50_000],
      [caso.deA, '2026-07-15', 50_000],
      [hecho.deB, fechaDeB, -50_000],
    ]),
  );
  return { ...hecho, glosaDeB: hecho.movimientos.find(({ documento }) => documento === hecho.deB)!.glosa };
}

describe('«salió a otra persona», corregido el 15 de julio', () => {
  it('entregado el 3 de julio: la partida de B lleva la fecha real', async () => {
    const { codigos } = await comprobar('2026-07-03', '2026-07-03');

    expect(codigos).not.toContain('original_de_ejercicio_cerrado');
    expect(codigos).not.toContain('anticipo_anterior_al_inicio');
  });

  it('entregado en junio con el mes abierto: la partida lleva el 15 de julio y las dos fechas en la glosa', async () => {
    const { glosaDeB } = await comprobar('2026-06-10', '2026-07-15');

    expect(glosaDeB).toContain('Entregado el 10/06/2026, registrado al corregir');
  });

  it('entregado en junio con el mes cerrado: igual', async () => {
    const caso = await parDePersonas('2026-06-11');
    for (const mes of [1, 2, 3, 4, 5, 6]) {
      ok(await cerrarMes(empresa.cuenta.propietario, mes, { motivo: 'Cierre de la prueba' }));
    }

    const hecho = await corregir(caso, { fecha: '2026-06-11' });

    expect(hecho.saldos).toEqual({ porCobrar: [0, 50_000], caja: -50_000, otrasCuentas: 0 });
    expect(hecho.movimientos.map(({ fecha }) => fecha)).toEqual(['2026-06-11', '2026-07-15', '2026-07-15']);
    expect(hecho.codigos).not.toContain('original_de_ejercicio_cerrado');
  });
});

describe('el monto del anticipo correcto', () => {
  it('menor se acepta, avisa, deja la diferencia en la caja y en la auditoría', async () => {
    const caso = await parDePersonas('2026-07-02');

    const hecho = await corregir(caso, { fecha: '2026-07-02', monto: '400.00' });

    expect(hecho.saldos).toEqual({ porCobrar: [0, 40_000], caja: -40_000, otrasCuentas: 0 });
    expect(hecho.advertencias).toContainEqual(
      expect.objectContaining({ codigo: 'diferencia_en_caja', detalle: expect.stringContaining('Q100.00') }),
    );
    const [rastro] = await comoPropietario<{ diferencia: number }>(
      `select (anterior->>'diferenciaEnCajaCentavos')::int as diferencia from core.auditoria
        where registro_id = $1 and accion = 'anular'`,
      [caso.deA],
    );
    expect(rastro!.diferencia).toBe(10_000);
  });

  it('mayor se rechaza con avisar y con bloquear', async () => {
    const caso = await parDePersonas('2026-07-06');
    const pedido = { descuentoId: caso.deA, a: { trabajadorId: caso.b, monto: '500.01' } };
    const otro = await crearUsuarioConPermisos(entorno, empresa.cuenta, {
      nombres: 'Quien',
      apellidos: 'Corrige',
      permisos: [
        'planilla.montos.ver',
        'planilla.descuentos.ver',
        'planilla.descuentos.anular',
        'planilla.anticipos.condonar',
        'planilla.anticipos.pagar',
        'planilla.grupos-de-pago.ver-todos',
        'empresas.localidades.ver-todas',
      ],
    });

    const conAvisar = await anularPorError(empresa.cuenta.propietario, pedido);
    await separacion(empresa, 'bloquear');
    const conBloquear = await anularPorError(otro, pedido);
    await separacion(empresa, 'avisar');

    expect(conAvisar.cuerpo.error.codigo).toBe('anticipo_correcto_invalido');
    expect(conBloquear.cuerpo.error.codigo).toBe('anticipo_correcto_invalido');
  });

  it('en cadena de A a B y a C, solo C queda debiendo', async () => {
    const caso = await parDePersonas('2026-07-07');
    const primera = await corregir(caso, { fecha: '2026-07-07' });
    const c = await otraPersona(empresa);

    const segunda = await corregir({ a: caso.b, b: c, deA: primera.deB }, { fecha: '2026-07-07' });

    const documentos = [caso.deA, primera.deB, segunda.deB];
    const saldos = await saldosDe(empresa, documentos, [caso.a, caso.b, c]);
    expect(saldos).toEqual({ porCobrar: [0, 0, 50_000], caja: -50_000, otrasCuentas: 0 });
  });
});
