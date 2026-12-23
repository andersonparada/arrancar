import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearDescuento, planillaConDias, prestamoDe, recibosDe } from './planilla-descuentos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_PLANILLAS, prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

/**
 * PL-RANGO: los parámetros `desde` y `hasta` de dos funciones SQL chocaban con las columnas de `planilla.planillas`, así
 * que el rango no se aplicaba. El tope del mes de un descuento y los días sin DPI del año se miden en su período.
 */
const entorno = usarEntornoApi();

/** Las semanas 4, 5 y 8 cuentan desde el 2 de marzo de 2026: cierran en abril, abril y mayo. La 52 es de marzo de 2027. */
const [MARZO, MARZO_DOS, ABRIL, ABRIL_DOS, MAYO, MARZO_2027, MARZO_2027_DOS] = [0, 1, 4, 5, 8, 52, 53];

const FUENTE = 'Acuerdo de prueba rangos de fechas';
const borrarLaCifra = () => comoPropietario(`delete from planilla.parametros_legales where fuente = $1`, [FUENTE]);

beforeAll(async () => {
  await borrarLaCifra();
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  expect(cifra.estado, JSON.stringify(cifra.cuerpo)).toBe(201);
});

afterAll(async () => {
  await borrarLaCifra();
});

interface Empresa {
  cuenta: CuentaDePrueba;
  escenario: EscenarioDePlanilla;
  aprobador: ClienteApi;
}

async function empresa(nombre: string, usuario: string, finEstimado = '2026-06-30'): Promise<Empresa> {
  const cuenta = await darDeAltaCuenta(entorno, { nombre, usuario, modulos: ['terceros', 'planilla'] });
  const escenario = await prepararPlanilla(cuenta, {
    jornalDelPuesto: '300',
    relacion: { fechaDeFinEstimada: finEstimado },
  });
  const aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: nombre,
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  return { cuenta, escenario, aprobador };
}

async function calculada({ cuenta, escenario }: Empresa, semana: number): Promise<string> {
  const id = await planillaConDias(cuenta, { escenario, semana });
  const respuesta = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/calcular`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return id;
}

async function aprobada(datos: Empresa, semana: number): Promise<string> {
  const id = await calculada(datos, semana);
  const respuesta = await datos.aprobador.post(`${RUTA_DE_PLANILLAS}/${id}/aprobar`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return id;
}

describe('el tope mensual de un descuento en planilla semanal', () => {
  let datos: Empresa;
  let descuentoId: string;

  beforeAll(async () => {
    datos = await empresa('Tope del mes', 'propietariotopemes');
    const prestamo = prestamoDe(datos.escenario, { forma: 'monto_mensual', cuota: '50.00', montoTotal: '1000.00' });
    descuentoId = (await crearDescuento(datos.cuenta.propietario, prestamo)).id;
  });

  const retenido = async (planillaId: string) => {
    const [recibo] = await recibosDe(datos.cuenta.propietario, planillaId);
    return recibo!.lineas.find((linea) => linea.descuentoProgramadoId === descuentoId)?.monto ?? '0.00';
  };

  it('retiene Q50 en cada mes: marzo, abril y mayo, y nada más en la segunda semana del mes', async () => {
    const retenidos: string[] = [];
    for (const semana of [MARZO, MARZO_DOS, ABRIL, ABRIL_DOS, MAYO]) {
      retenidos.push(await retenido(await aprobada(datos, semana!)));
    }

    expect(retenidos).toEqual(['50.00', '0.00', '50.00', '0.00', '50.00']);
  });
});

describe('los días sin DPI de cada año calendario', () => {
  let datos: Empresa;

  beforeAll(async () => {
    datos = await empresa('Sin DPI', 'propietariosindpi', '2027-12-31');
    await comoPropietario(`update terceros.terceros set dpi = null where id = $1`, [datos.escenario.terceroId]);
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: datos.cuenta.empresaId });
    const limite = await entorno.soporte.put('/api/configuracion/planilla.sin_dpi.dias_por_anio', {
      nivel: 'empresa',
      valor: 8,
      motivo: 'Control corto para la prueba',
    });
    expect(limite.estado, JSON.stringify(limite.cuerpo)).toBe(204);
  });

  const excedido = async (planillaId: string) => {
    const [recibo] = await recibosDe(datos.cuenta.propietario, planillaId);
    return recibo!.avisos.some(({ codigo }) => codigo === 'dias_sin_dpi_excedidos');
  };

  it('seis días de 2026 no se suman a los de 2027: avisa solo al pasar de 8 dentro del año', async () => {
    const de2026 = await excedido(await aprobada(datos, MARZO!));
    const primera = await excedido(await aprobada(datos, MARZO_2027!));
    const segunda = await excedido(await calculada(datos, MARZO_2027_DOS!));

    expect([de2026, primera, segunda]).toEqual([false, false, true]);
  });
});
