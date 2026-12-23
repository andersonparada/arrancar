/**
 * PL-8g (§37.23, puntos 1, 6, 7 y 8): los anticipos ya entregados solo entran como saldos por Excel, el anticipo correcto
 * de «a otra persona» guarda la fecha real aunque su mes esté cerrado y la cuota sindical pide una de dos constancias.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { cargarAnticipo, importarAnticipo } from './planilla-anticipos-cargados.soporte.js';
import { RUTA_DE_DESCUENTOS as RUTA, crearDescuento, prestamoDe } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { nitValido } from './soporte/escenario-de-documentos.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let otra: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Carga inicial de anticipos',
    usuario: 'propietariocargainicial',
    modulos: ['terceros', 'planilla', 'contabilidad'],
  });
  escenario = await prepararPlanilla(cuenta);
  await fijarElInicioDeLaEmpresa(cuenta, '2026-01-01');
  const inicio = await cuenta.propietario.put('/api/contabilidad/inicio', {
    fecha: '2026-01-01',
    caso: 'desde_la_carga',
    mascara: '9.9.99.99',
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
  const terceroId = await nuevaPersona(cuenta, { nit: nitValido('8800001') });
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId }),
  );
  expect(alta.estado, JSON.stringify(alta.cuerpo)).toBe(201);
  otra = alta.cuerpo.trabajador.id;
});

const anticipo = (cambios: Record<string, unknown> = {}) => ({
  trabajadorId: escenario.trabajadorId,
  clase: 'anticipo',
  forma: 'cuota',
  cuota: '100.00',
  montoTotal: '500.00',
  fechaDeInicio: '2026-03-02',
  ...cambios,
});

const eventosDe = (nombre: string, descuentoId: string) =>
  comoPropietario<{ fecha: string; entrega: string | null }>(
    `select datos->>'fecha' as fecha, datos->>'fechaDeEntrega' as entrega from core.registro_de_eventos
      where nombre = $1 and datos->>'descuentoId' = $2`,
    [nombre, descuentoId],
  );

describe('los anticipos ya entregados', () => {
  it('el formulario general ya no los crea', async () => {
    const respuesta = await cuenta.propietario.post(RUTA, anticipo());

    expect(respuesta.cuerpo.error.codigo).toBe('anticipo_solo_desde_anticipos');
  });

  it('por Excel se cargan con su fecha de entrega y su vale, sin publicar salida de dinero', async () => {
    const creado = await cargarAnticipo(cuenta.propietario, anticipo({ valeDeEntregaAnterior: 'Vale 12' }));

    expect(creado).toMatchObject({ fechaDeEntregaAnterior: '2025-06-02', valeDeEntregaAnterior: 'Vale 12' });
    expect(await eventosDe('planilla.anticipo_pagado', creado.id)).toEqual([]);
  });

  it('con la contabilidad iniciada rechaza una entrega posterior al inicio', async () => {
    const respuesta = await importarAnticipo(cuenta.propietario, anticipo({ fechaDeEntregaAnterior: '2026-02-01' }));

    expect(respuesta.cuerpo.guardado).toBe(false);
    expect(respuesta.cuerpo.errores[0].mensaje).toContain('Regístrelo en Anticipos');
  });

  it('anularlo por error no pregunta por la caja ni publica reversa', async () => {
    const { id } = await cargarAnticipo(cuenta.propietario, anticipo({ montoTotal: '200.00', cuota: '40.00' }));

    const respuesta = await cuenta.propietario.post(`${RUTA}/${id}/anular`, {
      motivo: 'Se cargó a la persona equivocada',
      causa: 'registro_por_error',
    });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ anuladoPorError: true, dineroDeLaCaja: null });
    expect(respuesta.cuerpo.advertencias).toContainEqual({
      codigo: 'saldo_en_la_apertura',
      detalle: 'Si este saldo está en la apertura, su contador debe corregirla.',
    });
    expect(await eventosDe('planilla.anticipo_anulado', id)).toEqual([]);
  });
});

describe('«salió a otra persona» con otra fecha de entrega', () => {
  const corregir = async (fecha: string) => {
    const registrado = await cuenta.propietario.post('/api/planilla/anticipos', {
      trabajadorId: escenario.trabajadorId,
      monto: '150.00',
      forma: 'efectivo_sin_banco',
      pagador: 'Caja de la finca',
      constancia: 'firma',
    });
    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    const correcto = { trabajadorId: otra, monto: '150.00', pagador: 'Caja', constancia: 'firma', fecha };
    const anulado = await cuenta.propietario.post(`${RUTA}/${registrado.cuerpo.descuento.id}/anular`, {
      motivo: 'El dinero salió a otra persona',
      causa: 'registro_por_error',
      dineroDeLaCaja: 'a_otra_persona',
      correcto,
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    return anulado.cuerpo.corregidoEnDescuentoId as string;
  };

  it('guarda la fecha real en el documento y la entrega, y la partida lleva la de la corrección', async () => {
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala' }).format(new Date());

    const nuevo = await corregir('2026-03-10');

    const ficha = await cuenta.propietario.get(`${RUTA}/${nuevo}`);
    expect(ficha.cuerpo).toMatchObject({ fechaDePago: '2026-03-10', fechaDeInicio: '2026-03-10' });
    const [entrega] = await comoPropietario<{ dia: string }>(
      `select (entregado_en at time zone 'America/Guatemala')::date::text as dia
         from planilla.entregas_de_anticipos where descuento_id = $1`,
      [nuevo],
    );
    expect(entrega!.dia).toBe('2026-03-10');
    expect(await eventosDe('planilla.anticipo_pagado', nuevo)).toEqual([{ fecha: hoy, entrega: '2026-03-10' }]);
  });
});

describe('la cuota sindical o de cooperativa', () => {
  const cuota = (cambios: Record<string, unknown>) =>
    prestamoDe(escenario, {
      clase: 'cuota_sindical',
      autorizacionEscrita: false,
      constanciaNumero: 'OF-9',
      constanciaFecha: null,
      ...cambios,
    });

  it('basta la solicitud de la organización o la del trabajador, y el mismo oficio cubre a otra persona', async () => {
    await crearDescuento(cuenta.propietario, cuota({}));
    const deOtra = await crearDescuento(cuenta.propietario, cuota({ trabajadorId: otra }));
    const repetida = await crearDescuento(cuenta.propietario, cuota({ constanciaTipo: 'autorizacion_del_trabajador' }));

    expect(deOtra.advertencias).toEqual([]);
    expect(repetida.advertencias).toContainEqual(expect.objectContaining({ codigo: 'documento_repetido' }));
  });
});
