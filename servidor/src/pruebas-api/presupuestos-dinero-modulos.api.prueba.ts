/** «Dinero por mes» con lo que responde cada módulo: bancos, cartera, ventas con retención, planilla y siembras. */
import { beforeAll, describe, expect, it } from 'vitest';
import { obtenerRegistroModulos } from '../modulos/core/modulos-sistema/registro-global.js';
import { inscribirEnElIgss } from './planilla-declaraciones.soporte.js';
import { PERMISOS_DE_PAGOS, planillaAprobada } from './planilla-pagos.soporte.js';
import { prepararPlanilla } from './planilla-planillas.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  RUTA_DE_CICLOS,
} from './soporte/escenario-de-ciclos.js';
import { EscenarioDeCobrosApi } from './soporte/escenario-de-cobros.js';
import { crearUsuarioConPermisos, darDeAltaCuenta } from './soporte/escenarios.js';

const entorno = usarEntornoApi();

beforeAll(() => {
  for (const modulo of obtenerRegistroModulos().listar())
    for (const permiso of modulo.permisos)
      if (permiso.clave.startsWith('presupuestos.dinero.')) permiso.enPreparacion = false;
});

async function dinero(usuario: ClienteApi) {
  const respuesta = await usuario.get('/api/presupuestos/dinero?meses=2');
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

describe('dinero por mes con los demás módulos', () => {
  it('bancos pone el saldo; la factura a crédito entra sin la retención, que baja el IVA del mes siguiente', async () => {
    const cobros = await EscenarioDeCobrosApi.preparar(entorno, 'dinerocartera', ['presupuestos']);
    // Q11,200 con IVA a un agente que retiene el 15 % de Q1,200: Q180.
    await cobros.facturar('11200.00');

    const { saldos, meses, incompleto } = await dinero(cobros.propietario);

    expect(saldos).toContainEqual(expect.objectContaining({ titulo: 'Bancos', total: '1000.00' }));
    const entra = meses.reduce((total: number, mes: { entra: string }) => total + Number(mes.entra), 0);
    expect(entra).toBe(11020);
    expect(meses[1].impuestos).toMatchObject([{ clase: 'iva', monto: '1020.00' }]);
    expect(incompleto).toBe(false);
  });

  it('planilla pone los sueldos aprobados sin pagar y las cuotas del IGSS', async () => {
    const cuenta = await darDeAltaCuenta(entorno, {
      nombre: 'Dinero con planilla',
      usuario: 'dineroplanilla',
      modulos: ['terceros', 'planilla', 'bancos', 'presupuestos'],
    });
    await inscribirEnElIgss(cuenta);
    const escenario = await prepararPlanilla(cuenta, {
      trabajador: { afiliadoIgss: true, numeroDeAfiliacion: '12345', motivoSinIgss: null },
      relacion: { tipoDeContrato: 'indefinido', fechaDeFinEstimada: null },
    });
    const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Aprobador',
      apellidos: 'Del Dinero',
      permisos: [...PERMISOS_DE_PAGOS, 'planilla.montos.ver', 'planilla.planillas.aprobar'],
    });
    const { netoCentavos } = await planillaAprobada(cuenta, { escenario, semana: 1, aprobador });

    const { meses } = await dinero(cuenta.propietario);

    const lineas = meses[0].lineas as { origen: string; concepto: string; sentido: string; monto: string }[];
    const centavosDe = (concepto: string) =>
      Math.round(Number(lineas.find((linea) => linea.concepto === concepto)?.monto) * 100);
    expect(centavosDe('Sueldos por pagar')).toBe(netoCentavos);
    // Laboral y patronal juntas: entre el 10 % y el 25 % de lo que se le paga a la persona.
    expect(centavosDe('IGSS')).toBeGreaterThan(netoCentavos * 0.1);
    expect(centavosDe('IGSS')).toBeLessThan(netoCentavos * 0.25);
  });

  it('cultivos muestra sus siembras aparte, sin sumarlas', async () => {
    const siembras = await armarEscenarioDeSiembras(entorno, 'dinerosiembras', ['presupuestos']);
    const propietario = siembras.cuenta.propietario;
    const parcelaId = await crearParcelaSembrable(siembras, { codigo: 'DIN-1', uso: 'cultivo_anual' });
    const ciclo = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(siembras, parcelaId, { codigo: 'DIN-1' }));
    const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true });
    const renglon = await propietario.post(`${RUTA_DE_CICLOS}/${ciclo.cuerpo.id}/presupuesto`, {
      ...{ rubroId: rubro.cuerpo.id, concepto: 'Fertilizante', mes: '2026-05-01' },
      ...{ cantidad: '10', unidad: 'qq', costoUnitario: '250.50' },
    });
    expect(renglon.estado, JSON.stringify(renglon.cuerpo)).toBe(201);

    const { siembras: aparte, meses } = await dinero(propietario);

    expect(aparte.siembras).toMatchObject([{ presupuestado: '2505.00', gastado: '0.00' }]);
    expect(meses.map((mes: { sale: string }) => mes.sale)).toEqual(['0.00', '0.00']);
  });
});
