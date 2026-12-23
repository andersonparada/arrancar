import { importarAnticipo } from './planilla-anticipos-cargados.soporte.js';
/**
 * PL-8d (`docs/modulos/diseno-planilla.md` §37.3 y §37.5 d): la deuda con el patrono lleva su subtipo y la constancia de
 * ese subtipo (regla fija, CT arts. 61, 62 y 99), y el anticipo guarda la foto de `planilla.anticipos.periodos_minimos`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { RUTA_DE_DESCUENTOS, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Constancias',
    usuario: 'propietarioconstancias',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
});

/** Una deuda sin subtipo ni constancia: cada prueba agrega lo suyo. */
const deuda = (cambios: Record<string, unknown>) => ({
  ...prestamoDe(escenario, { cuota: '20.00', montoTotal: '200.00' }),
  clase: 'deuda_con_el_patrono',
  ...cambios,
});
const intentar = (cuerpo: Record<string, unknown>) => cuenta.propietario.post(RUTA_DE_DESCUENTOS, cuerpo);

describe('subtipo y constancia de la deuda con el patrono', () => {
  it('sin subtipo no se registra, y un daño sin aceptación ni sentencia tampoco', async () => {
    const sinSubtipo = await intentar(deuda({}));
    expect(sinSubtipo.estado).toBe(400);
    expect(sinSubtipo.cuerpo.error).toMatchObject({ codigo: 'constancia_obligatoria' });

    const danos = await intentar(
      deuda({ subtipoDeDeuda: 'danos', constanciaTipo: 'documento_firmado', constanciaNumero: 'D-1' }),
    );
    expect(danos.estado).toBe(400);
    expect(danos.cuerpo.error.codigo).toBe('danos_sin_aceptacion_ni_sentencia');
  });

  it('la tienda pide el número del documento de venta', async () => {
    const respuesta = await intentar(
      deuda({
        subtipoDeDeuda: 'tienda_o_comisariato',
        constanciaTipo: 'documento_de_venta',
        constanciaFecha: '2026-02-20',
      }),
    );
    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error).toMatchObject({
      codigo: 'constancia_obligatoria',
      detalles: { campo: 'constanciaNumero' },
    });
  });

  it('con su constancia se registra y la ficha la devuelve', async () => {
    const tienda = await crearDescuento(
      cuenta.propietario,
      deuda({
        subtipoDeDeuda: 'tienda_o_comisariato',
        constanciaTipo: 'documento_de_venta',
        constanciaNumero: 'A-0012',
      }),
    );
    const danos = await crearDescuento(
      cuenta.propietario,
      deuda({ subtipoDeDeuda: 'danos', constanciaTipo: 'sentencia', constanciaNumero: 'C-55-2026' }),
    );

    expect(tienda).toMatchObject({ subtipoDeDeuda: 'tienda_o_comisariato', constanciaNumero: 'A-0012' });
    expect(danos).toMatchObject({ subtipoDeDeuda: 'danos', constanciaTipo: 'sentencia', constanciaArchivoId: null });
  });

  it('las demás clases no llevan subtipo ni constancia', async () => {
    const respuesta = await intentar(prestamoDe(escenario, { subtipoDeDeuda: 'prestamo' }));
    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('descuento_invalido');
  });

  it('corregir una deuda conserva la regla: no se le quita la constancia', async () => {
    const creada = await crearDescuento(
      cuenta.propietario,
      deuda({ subtipoDeDeuda: 'prestamo', constanciaTipo: 'documento_firmado', constanciaNumero: 'P-9' }),
    );
    const edicion = await cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${creada.id}`, {
      ...deuda({ subtipoDeDeuda: 'prestamo' }),
      fechaDeInicio: creada.fechaDeInicio,
    });
    expect(edicion.estado).toBe(400);
    expect(edicion.cuerpo.error.codigo).toBe('constancia_obligatoria');
  });
});

describe('períodos mínimos del plan del anticipo', () => {
  const anticipo = (cambios: Record<string, unknown> = {}) =>
    prestamoDe(escenario, {
      clase: 'anticipo',
      cuota: '20.00',
      montoTotal: '100.00',
      autorizacionEscrita: false,
      ...cambios,
    });

  it('el anticipo guarda la foto de la variable y la corrección conserva esa foto', async () => {
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.anticipos.periodos_minimos',
      valor: 8,
    });
    const bajo = await importarAnticipo(cuenta.propietario, anticipo({ cuota: '20.00' }));
    expect(bajo.cuerpo.errores[0].mensaje).toContain('8 períodos');

    const creado = await crearDescuento(cuenta.propietario, anticipo({ cuota: '12.50' }));
    expect(creado.periodosMinimosDelPlan).toBe(8);

    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.anticipos.periodos_minimos',
      valor: 5,
    });
    const corregido = await cuenta.propietario.put(`${RUTA_DE_DESCUENTOS}/${creado.id}`, {
      ...anticipo({ cuota: '20.00' }),
      fechaDeInicio: creado.fechaDeInicio,
    });
    expect(corregido.estado).toBe(400);
    const guardado = await comoPropietario<{ periodos: number }>(
      'select periodos_minimos_del_plan as periodos from planilla.descuentos_programados where id = $1',
      [creado.id],
    );
    expect(guardado[0]?.periodos).toBe(8);
    await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.anticipos.periodos_minimos',
      valor: null,
    });
  });

  it('la variable no baja de cinco', async () => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const respuesta = await entorno.soporte.put('/api/configuracion/planilla.anticipos.periodos_minimos', {
      nivel: 'empresa',
      valor: 4,
      motivo: 'Prueba de mínimo',
    });
    expect(respuesta.estado).toBe(400);
  });
});
