/**
 * GOCE-1b: un salario ordinario por mes no baja con los días. Si la ordinaria aprobada ya lo pagó, no se registra un goce
 * que lo volvería a pagar.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { armarContabilidadDePlanilla, type ContabilidadDePlanilla } from './contabilidad-planilla.soporte.js';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  prepararPlanilla,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { datosDePuesto } from './planilla-trabajadores.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let mixto: EscenarioDePlanilla;
let contabilidad: ContabilidadDePlanilla;

const salarioPorMes = {
  codigo: 'SALARIO_MES',
  nombre: 'Salario por mes',
  nombreEnRecibo: null,
  tipo: 'ingreso',
  naturaleza: 'salario_ordinario',
  formaDeCalculo: 'monto_mensual',
  referenciaDeProductividad: null,
  valor: '3100',
  proporcional: false,
  baseDePorcentaje: null,
  conceptosBaseIds: [],
  unidad: null,
  ordenEnRecibo: 110,
  imprimir: true,
  activo: true,
};

beforeAll(async () => {
  const modulos = ['terceros', 'planilla', 'bancos', 'contabilidad'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Salario por mes', usuario: 'propietariogocemes', modulos });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  const concepto = await cuenta.propietario.post('/api/planilla/conceptos', salarioPorMes);
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  const puesto = await cuenta.propietario.post('/api/planilla/puestos', datosDePuesto(501, { tipoDePago: 'mixto' }));
  const conceptos = [{ conceptoId: concepto.cuerpo.id, valor: '3100', cantidad: null, consentimientoEn: null }];
  mixto = await prepararPlanilla(cuenta, { condicion: { puestoId: puesto.cuerpo.id, ajustes: {}, conceptos } });
  contabilidad = await armarContabilidadDePlanilla(entorno, { cuenta, escenario: mixto }, { nombre: 'Goce por mes' });
}, 120_000);

describe('un salario por mes de un mixto, ya pagado en la ordinaria aprobada', () => {
  it('no se registra un goce que lo volvería a pagar', async () => {
    const planilla = await crearPlanillaDeLaSemana(cuenta, mixto, 0);
    const ruta = `${RUTA_DE_PLANILLAS}/${planilla.id}`;
    expect((await cuenta.propietario.post(`${ruta}/calcular`, {})).estado).toBe(200);
    const aprobada = await contabilidad.aprobador.post(`${ruta}/aprobar`, { motivoBajoMinimo: 'Acuerdo de la finca' });
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);

    const goce = { trabajadorId: mixto.trabajadorId, primerDia: '2026-03-05', diasHabiles: '3', pago: 'planilla' };
    const respuesta = await cuenta.propietario.post('/api/planilla/vacaciones', goce);

    expect(respuesta.cuerpo.error?.codigo, JSON.stringify(respuesta.cuerpo)).toBe('goce_en_dias_pagados');
  });
});
