import { beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import {
  afiliadoConSueldoMensual,
  inscribirEnElIgss,
  MES,
  PERMISOS_DE_DECLARACIONES,
  planillaDeMarzo,
  RUTA_DE_DECLARACIONES,
} from './planilla-declaraciones.soporte.js';
import type { EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

/** La reversa del ajuste a la cuota mínima queda en su mes mientras siga abierto, y el gasto no se duplica. */
const entorno = usarEntornoApi();
let base: ContabilidadDePlanilla;
let declarante: ClienteApi;
/** El gasto antes de presentar la declaración: sueldos y cuotas de la planilla, sin el ajuste. */
let sinAjuste: number;

beforeAll(async () => {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Reversa del ajuste',
    usuario: 'propietarioreversaajuste',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  await inscribirEnElIgss(cuenta);
  const escenario = await afiliadoConSueldoMensual(cuenta, { n: 3, numeroDeAfiliacion: '777001', salario: '2000' });
  base = await armarContabilidadDePlanilla(
    entorno,
    { cuenta, escenario: escenario as EscenarioDePlanilla },
    { nombre: 'Reversa del ajuste' },
  );
  // El ajuste no lleva concepto: se carga al enlace general del gasto de administración.
  await base.enlazar('planilla_administracion', null, base.cuentas.gasto);
  declarante = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Declarante',
    apellidos: 'De reversa',
    permisos: [
      ...PERMISOS_DE_DECLARACIONES,
      'planilla.declaraciones.ver',
      'planilla.declaraciones.preparar',
      'planilla.declaraciones.presentar',
      'planilla.declaraciones.anular',
    ],
  });
  await planillaDeMarzo(cuenta, { escenario, aprobador: base.aprobador });
  sinAjuste = await saldoDeLaCuenta(base.cuentas.gasto);
});

/** Prepara y presenta marzo con el ajuste estimado. Devuelve el id y el ajuste en centavos. */
async function presentarMarzo(numero: string) {
  const preparada = await declarante.post(RUTA_DE_DECLARACIONES, { mes: MES });
  expect(preparada.estado, JSON.stringify(preparada.cuerpo)).toBe(201);
  const { id, total, ajusteEstimado } = preparada.cuerpo;
  const boleta = (Number(total) + Number(ajusteEstimado)).toFixed(2);
  const presentada = await declarante.post(`${RUTA_DE_DECLARACIONES}/${id}/presentada`, {
    numeroDePlanillaIgss: numero,
    totalDeLaBoleta: boleta,
  });
  expect(presentada.estado, JSON.stringify(presentada.cuerpo)).toBe(200);
  return { id: id as string, ajuste: Math.round(Number(ajusteEstimado) * 100) };
}

async function anular(id: string) {
  const anulada = await declarante.post(`${RUTA_DE_DECLARACIONES}/${id}/anular`, { motivo: 'El portal traía otra' });
  expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
}

const fechaDeLaReversa = async (declaracionId: string) =>
  (
    await comoPropietario<{ fecha: string }>(
      `select fecha::text as fecha from contabilidad.partidas
        where origen_modulo = 'planilla.ajustes-minimos' and origen_documento_id = $1 and reversa_de_id is not null`,
      [declaracionId],
    )
  ).map(({ fecha }) => fecha);

describe('anular una declaración con ajuste a la cuota mínima', () => {
  it('con el mes abierto reversa en la fecha del ajuste, y presentarla otra vez deja el gasto una sola vez', async () => {
    const primera = await presentarMarzo('PL-REV-1');
    expect(primera.ajuste).toBeGreaterThan(0);
    expect(await saldoDeLaCuenta(base.cuentas.gasto)).toBe(sinAjuste + primera.ajuste);

    await anular(primera.id);
    expect(await fechaDeLaReversa(primera.id)).toEqual(['2026-03-31']);
    expect(await saldoDeLaCuenta(base.cuentas.gasto)).toBe(sinAjuste);

    const segunda = await presentarMarzo('PL-REV-2');
    expect(await saldoDeLaCuenta(base.cuentas.gasto)).toBe(sinAjuste + segunda.ajuste);

    for (const mes of [1, 2, 3]) {
      const cerrado = await cerrarMes(base.cuenta.propietario, mes, { motivo: 'Cierre de la prueba' });
      expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBeLessThan(300);
    }
    await anular(segunda.id);
    expect(await fechaDeLaReversa(segunda.id)).toEqual(['2026-04-01']);
    expect(await saldoDeLaCuenta(base.cuentas.gasto)).toBe(sinAjuste);
  });
});
