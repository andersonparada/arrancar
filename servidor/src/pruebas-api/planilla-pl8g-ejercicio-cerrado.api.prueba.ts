/** PL-8g (§37.25, 4): «salió a otra persona» de un anticipo de un ejercicio ya definitivo. */
import { beforeAll, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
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
  type Empresa,
} from './planilla-pl8g-correccion.soporte.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-07-15T18:00:00Z') });

const entorno = usarEntornoApi();
let empresa: Empresa;

beforeAll(async () => {
  empresa = await prepararEmpresa(entorno, 'ejerciciocerrado', '2025-01-01');
  await iniciarContabilidad(empresa.cuenta, '2025-01-01', 'desde_la_carga');
  await enlazarCuentas(empresa);
});

it('avisa que el ejercicio está cerrado y la partida lleva la fecha de la corrección', async () => {
  const [a, b] = [await otraPersona(empresa), await otraPersona(empresa)];
  const deA = await entregarAnticipo(empresa, a, { fecha: '2025-12-10' });
  await comoPropietario(
    `update contabilidad.periodos set estado = 'cerrado', cerrado_en = now()
       where empresa_id = $1 and ejercicio = 2025 and mes = 12`,
    [empresa.cuenta.empresaId],
  );
  await comoPropietario(
    `update contabilidad.periodos set estado = 'definitivo', definitivo_por = 'cierre_de_ejercicio',
        cerrado_en = now() where empresa_id = $1 and ejercicio = 2025 and mes = 12`,
    [empresa.cuenta.empresaId],
  );

  const respuesta = await anularPorError(empresa.cuenta.propietario, {
    descuentoId: deA,
    a: { trabajadorId: b, fecha: '2025-12-10' },
  });

  ok(respuesta);
  const deB = respuesta.cuerpo.corregidoEnDescuentoId as string;
  expect(respuesta.cuerpo.advertencias).toContainEqual(
    expect.objectContaining({ codigo: 'original_de_ejercicio_cerrado' }),
  );
  const saldos = await saldosDe(empresa, [deA, deB], [a, b]);
  expect(saldos).toEqual({ porCobrar: [0, 50_000], caja: -50_000, otrasCuentas: 0 });
  const movimientos = await movimientosDeCaja(empresa, [deA, deB]);
  expect(movimientos.map(({ fecha }) => fecha)).toEqual(['2025-12-10', '2026-07-15', '2026-07-15']);
});
