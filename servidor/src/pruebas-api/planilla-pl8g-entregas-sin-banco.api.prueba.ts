/** PL-8g: sin Bancos, el efectivo de un anticipo se entrega al pagarlo, con firma o huella (§37.20). */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { nitValido } from './soporte/escenario-de-documentos.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  PERMISOS_BASE_DE_DESCUENTOS,
  RUTA_DE_DESCUENTOS,
  crearDescuento,
  prestamoDe,
} from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let otro: string;

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Entregas sin banco',
    usuario: 'propietarioentregas',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  otro = await otraPersona();
  await fijarVariableDePlanilla(entorno, cuenta.empresaId, {
    clave: 'planilla.anticipos.separacion_de_funciones',
    valor: 'avisar',
  });
});

/** Otra persona de la misma planilla, a quien sí le llegó el dinero. */
async function otraPersona(): Promise<string> {
  const terceroId = await nuevaPersona(cuenta, { nit: nitValido('7700001') });
  const alta = await cuenta.propietario.post(
    '/api/planilla/trabajadores',
    altaDeTrabajador({ ...escenario, terceroId }),
  );
  if (alta.estado !== 201) throw new Error(JSON.stringify(alta.cuerpo));
  return alta.cuerpo.trabajador.id;
}

const registrar = (cambios: Record<string, unknown>) =>
  cuenta.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenario.trabajadorId,
    monto: '300.00',
    forma: 'efectivo_sin_banco',
    pagador: 'Caja de la finca',
    ...cambios,
  });

describe('la constancia de entrega sin Bancos', () => {
  it('sin firma ni huella no se paga ni se registra nada', async () => {
    const respuesta = await registrar({});

    expect(respuesta.cuerpo.error.codigo).toBe('anticipo_invalido');
  });

  it('el pago deja la entrega marcada por quien pagó', async () => {
    const respuesta = await registrar({ constancia: 'huella' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const [entrega] = await comoPropietario<{ forma: string; monto: string; constancia: string; marcada: boolean }>(
      `select forma, monto, constancia, entregado_en is not null as marcada
         from planilla.entregas_de_anticipos where descuento_id = $1`,
      [respuesta.cuerpo.descuento.id],
    );
    expect(entrega).toEqual({ forma: 'efectivo_sin_banco', monto: '300.00', constancia: 'huella', marcada: true });
  });

  it('la base no acepta un anticipo pagado en efectivo sin su entrega', async () => {
    const { cuerpo } = await registrar({ constancia: 'firma' });

    const sinEntrega = comoPropietario(
      `insert into planilla.descuentos_programados (empresa_id, cuenta_id, trabajador_id, localidad_id,
         grupo_de_pago_id, concepto_id, clase, forma, cuota, monto_total, fecha_de_inicio, autorizacion_escrita,
         forma_de_pago, pagador, fecha_de_pago, periodos_minimos_del_plan)
       select empresa_id, cuenta_id, trabajador_id, localidad_id, grupo_de_pago_id, concepto_id, clase, forma, cuota,
         monto_total, fecha_de_inicio, autorizacion_escrita, forma_de_pago, pagador, fecha_de_pago,
         periodos_minimos_del_plan
         from planilla.descuentos_programados where id = $1`,
      [cuerpo.descuento.id],
    );

    await expect(sinEntrega).rejects.toThrow('anticipo_sin_entrega');
  });
});

const anularPorError = async (cambios: Record<string, unknown>) => {
  const { cuerpo } = await registrar({ constancia: 'firma' });
  const respuesta = await cuenta.propietario.post(`/api/planilla/descuentos/${cuerpo.descuento.id}/anular`, {
    motivo: 'El anticipo se registró en la persona equivocada',
    causa: 'registro_por_error',
    ...cambios,
  });
  return { id: cuerpo.descuento.id as string, respuesta };
};

describe('un anticipo entregado sin Bancos y registrado por error', () => {
  it('pide decir si salió el dinero', async () => {
    const { respuesta } = await anularPorError({});

    expect(respuesta.cuerpo.error.codigo).toBe('dinero_de_la_caja_obligatorio');
  });

  it.each([
    ['lo_devolvio', 'registre_un_abono'],
    ['no_se_cobrara', 'condone_el_anticipo'],
  ])('con %s no anula y dice el camino', async (dineroDeLaCaja, codigo) => {
    const { respuesta } = await anularPorError({ dineroDeLaCaja });

    expect([respuesta.estado, respuesta.cuerpo.error.codigo]).toEqual([409, codigo]);
  });

  it('si no salió se anula sin condonar, con su marca y la constancia conservada', async () => {
    const { id, respuesta } = await anularPorError({ dineroDeLaCaja: 'no_salio' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo).toMatchObject({ estado: 'anulado', anuladoPorError: true, dineroDeLaCaja: 'no_salio' });
    const filas = await comoPropietario('select 1 from planilla.entregas_de_anticipos where descuento_id = $1', [id]);
    expect(filas).toHaveLength(1);
    const condonadas = await comoPropietario('select 1 from planilla.condonaciones where descuento_id = $1', [id]);
    expect(condonadas).toHaveLength(0);
  });

  it('si salió a otra persona crea el anticipo correcto en la misma operación', async () => {
    const correcto = { trabajadorId: otro, monto: '300.00', pagador: 'Caja de la finca', constancia: 'huella' };

    const { respuesta } = await anularPorError({ dineroDeLaCaja: 'a_otra_persona', correcto });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    const nuevo = await cuenta.propietario.get(`/api/planilla/descuentos/${respuesta.cuerpo.corregidoEnDescuentoId}`);
    expect(nuevo.cuerpo).toMatchObject({ trabajadorId: otro, estado: 'vigente', montoTotal: '300.00' });
  });

  it('el anticipo correcto no puede ser de la misma persona', async () => {
    const correcto = {
      trabajadorId: escenario.trabajadorId,
      monto: '300.00',
      pagador: 'Caja de la finca',
      constancia: 'firma',
    };

    const { respuesta } = await anularPorError({ dineroDeLaCaja: 'a_otra_persona', correcto });

    expect(respuesta.cuerpo.error.codigo).toBe('anticipo_correcto_invalido');
  });
});

describe('las constancias de lo voluntario', () => {
  it('avisa, sin bloquear, que ese número de documento ya está en otro descuento', async () => {
    const papel = { constanciaNumero: 'AUT 77', constanciaFecha: null };
    await crearDescuento(cuenta.propietario, prestamoDe(escenario, papel));

    const segundo = await crearDescuento(cuenta.propietario, prestamoDe(escenario, { constanciaNumero: 'aut77' }));

    expect(segundo).toMatchObject({ advertencias: [expect.objectContaining({ codigo: 'documento_repetido' })] });
  });

  it('sin la constancia de su clase no se registra', async () => {
    const sinPapel = { constanciaTipo: null, constanciaFecha: null };

    const respuesta = await cuenta.propietario.post(RUTA_DE_DESCUENTOS, prestamoDe(escenario, sinPapel));

    expect(respuesta.cuerpo.error.codigo).toBe('constancia_obligatoria');
  });
});

describe('separación de funciones con quien pagó el efectivo', () => {
  const fijar = (valor: string) =>
    fijarVariableDePlanilla(entorno, cuenta.empresaId, {
      clave: 'planilla.anticipos.separacion_de_funciones',
      valor,
    });

  async function registradoPorUnoYPagadoPorOtra() {
    const pagadora = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: `Pagadora ${'abcdefgh'[Math.floor(Math.random() * 8)]}`,
      apellidos: 'Del Efectivo',
      permisos: [
        ...PERMISOS_BASE_DE_DESCUENTOS,
        'planilla.descuentos.ver',
        'planilla.descuentos.anular',
        'planilla.montos.ver',
        'planilla.anticipos.pagar',
        'planilla.anticipos.condonar',
      ],
    });
    const { cuerpo } = await registrar({ forma: undefined, pagador: undefined });
    const ruta = `${RUTA_DE_DESCUENTOS}/${cuerpo.descuento.id}`;
    const pago = await pagadora.post(`/api/planilla/anticipos/${cuerpo.descuento.id}/pagar`, {
      forma: 'efectivo_sin_banco',
      pagador: 'Caja de la finca',
      constancia: 'firma',
    });
    expect(pago.estado, JSON.stringify(pago.cuerpo)).toBeLessThan(300);
    return { pagadora, ruta };
  }

  it('con bloquear no lo anula por error; con avisar sí, con su aviso', async () => {
    const { pagadora, ruta } = await registradoPorUnoYPagadoPorOtra();
    const anulacion = {
      motivo: 'Se registró por equivocación',
      causa: 'registro_por_error',
      dineroDeLaCaja: 'no_salio',
    };

    await fijar('bloquear');
    const rechazada = await pagadora.post(`${ruta}/anular`, anulacion);
    await fijar('avisar');
    const aceptada = await pagadora.post(`${ruta}/anular`, anulacion);

    expect(rechazada.cuerpo.error.codigo).toBe('quien_registro_o_pago_no_condona');
    expect(aceptada.estado, JSON.stringify(aceptada.cuerpo)).toBe(200);
    expect(aceptada.cuerpo.advertencias).toContainEqual(expect.objectContaining({ codigo: 'anula_quien_registro' }));
  });
});
