/**
 * Separación de funciones de los anticipos (`docs/modulos/diseno-planilla.md` §31.3): con Bancos aplicando su aprobación,
 * o con `planilla.anticipos.separacion_de_funciones` en `bloquear`, el anticipo queda «por pagar» y lo paga otra persona;
 * con `avisar` y sin aprobación se registra y se paga a la vez, con el aviso `registra_y_paga` y el rastro `autorizar`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NIVELES_DE_PRUEBA, SIN_APROBACIONES, fijarAprobaciones } from './soporte/aprobaciones-de-bancos.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditoriaDe, cuentaConChequera } from './soporte/ordenes-de-bancos.js';
import { PERMISOS_BASE_DE_DESCUENTOS } from './planilla-descuentos.soporte.js';
import { fijarVariableDePlanilla } from './planilla-pagos.soporte.js';
import { prepararPlanilla, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

const entorno = usarEntornoApi();
const VARIABLE = 'planilla.anticipos.separacion_de_funciones';
const PERMISOS = [
  ...PERMISOS_BASE_DE_DESCUENTOS,
  'planilla.descuentos.ver',
  'planilla.montos.ver',
  'planilla.anticipos.pagar',
];
let conBancos: CuentaDePrueba;
let sinBancos: CuentaDePrueba;
let escenarioConBancos: EscenarioDePlanilla;
let escenarioSinBancos: EscenarioDePlanilla;
let otroConBancos: ClienteApi;
let otroSinBancos: ClienteApi;
let cuentaBancaria: string;

beforeAll(async () => {
  conBancos = await darDeAltaCuenta(entorno, {
    nombre: 'Separación anticipos con Bancos',
    usuario: 'propietarioseparanticbancos',
    modulos: ['terceros', 'planilla', 'bancos'],
  });
  sinBancos = await darDeAltaCuenta(entorno, {
    nombre: 'Separación anticipos sin Bancos',
    usuario: 'propietarioseparanticsin',
    modulos: ['terceros', 'planilla'],
  });
  escenarioConBancos = await prepararPlanilla(conBancos);
  escenarioSinBancos = await prepararPlanilla(sinBancos);
  const otro = { nombres: 'Otra', apellidos: 'Persona', permisos: PERMISOS };
  otroConBancos = await crearUsuarioConPermisos(entorno, conBancos, otro);
  otroSinBancos = await crearUsuarioConPermisos(entorno, sinBancos, otro);
  cuentaBancaria = (await cuentaConChequera(conBancos.propietario, 'Separación', '50000.00')).cuentaBancariaId;
});

afterAll(async () => {
  await fijarAprobaciones(entorno, conBancos.empresaId, { ...SIN_APROBACIONES, niveles: null });
});

const fijar = (cuenta: CuentaDePrueba, valor: 'bloquear' | 'avisar' | null) =>
  fijarVariableDePlanilla(entorno, cuenta.empresaId, { clave: VARIABLE, valor });

const codigos = (cuerpo: { advertencias: Array<{ codigo: string }> }) => cuerpo.advertencias.map((a) => a.codigo);

const registrarConBancos = (cambios: Record<string, unknown> = {}) =>
  conBancos.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenarioConBancos.trabajadorId,
    monto: '400.00',
    forma: 'transferencia',
    cuentaBancariaId: cuentaBancaria,
    ...cambios,
  });

const registrarEfectivo = (cambios: Record<string, unknown> = {}) =>
  sinBancos.propietario.post('/api/planilla/anticipos', {
    trabajadorId: escenarioSinBancos.trabajadorId,
    monto: '300.00',
    forma: 'efectivo_sin_banco',
    constancia: 'firma',
    pagador: 'Caja de la finca',
    ...cambios,
  });

describe('Bancos aplica su aprobación al pago', () => {
  beforeAll(() =>
    fijarAprobaciones(entorno, conBancos.empresaId, {
      ...SIN_APROBACIONES,
      notas_de_debito: true,
      acumular_por: 'no',
      niveles: NIVELES_DE_PRUEBA,
    }),
  );
  afterAll(() => fijarAprobaciones(entorno, conBancos.empresaId, { ...SIN_APROBACIONES, niveles: null }));

  it.each(['avisar', 'bloquear'] as const)(
    'con la variable en %s siempre queda por pagar y lo paga otra persona',
    async (valor) => {
      await fijar(conBancos, valor);
      const registrado = await registrarConBancos();

      expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
      expect(registrado.cuerpo.descuento).toMatchObject({ estado: 'por_pagar', movimientoId: null, formaDePago: null });
      expect(codigos(registrado.cuerpo)).toEqual(['requiere_aprobacion_en_bancos']);
      const id = registrado.cuerpo.descuento.id;
      const mismo = await conBancos.propietario.post(`/api/planilla/anticipos/${id}/pagar`, {
        forma: 'transferencia',
        cuentaBancariaId: cuentaBancaria,
      });
      expect(mismo.estado).toBe(422);
      expect(mismo.cuerpo.error.codigo).toBe('quien_registro_no_paga_el_anticipo');

      const pagado = await otroConBancos.post(`/api/planilla/anticipos/${id}/pagar`, {
        forma: 'transferencia',
        cuentaBancariaId: cuentaBancaria,
      });
      expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(200);
      expect(pagado.cuerpo.descuento).toMatchObject({ estado: 'vigente', formaDePago: 'transferencia' });
      expect(pagado.cuerpo.descuento.movimientoId).not.toBeNull();
      expect(pagado.cuerpo.descuento.pagadoPor).not.toBe(pagado.cuerpo.descuento.registradoPor);
      expect(codigos(pagado.cuerpo)).toContain('requiere_aprobacion_en_bancos');
      const repetido = await otroConBancos.post(`/api/planilla/anticipos/${id}/pagar`, {
        forma: 'transferencia',
        cuentaBancariaId: cuentaBancaria,
      });
      expect(repetido.estado).toBe(409);
      expect(repetido.cuerpo.error.codigo).toBe('anticipo_no_esta_por_pagar');
    },
  );

  it('un anticipo por debajo del umbral de Bancos se registra y se paga con aviso (variable en avisar)', async () => {
    await fijar(conBancos, 'avisar');

    const registrado = await registrarConBancos({ monto: '100.00' });

    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    expect(registrado.cuerpo.descuento.estado).toBe('vigente');
    expect(codigos(registrado.cuerpo)).toEqual(['registra_y_paga']);
  });
});

describe('Bancos no aplica su aprobación', () => {
  it('con avisar se registra y se paga con el aviso registra_y_paga y el rastro autorizar con su motivo', async () => {
    await fijar(conBancos, 'avisar');

    const registrado = await registrarConBancos({ motivo: 'El administrador lo entregó en la finca' });

    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    expect(registrado.cuerpo.descuento).toMatchObject({ estado: 'vigente', formaDePago: 'transferencia' });
    expect(codigos(registrado.cuerpo)).toEqual(['registra_y_paga']);
    const rastro = (await auditoriaDe(registrado.cuerpo.descuento.id)).filter((fila) => fila.accion === 'autorizar');
    expect(rastro).toEqual([
      { accion: 'autorizar', recurso: 'planilla.descuentos', motivo: 'El administrador lo entregó en la finca' },
    ]);
  });

  it('con el valor por omisión (avisar) el motivo es opcional', async () => {
    await fijar(conBancos, null);

    const registrado = await registrarConBancos();

    expect(registrado.estado, JSON.stringify(registrado.cuerpo)).toBe(201);
    expect(codigos(registrado.cuerpo)).toEqual(['registra_y_paga']);
  });

  it('con bloquear queda por pagar y no se descuenta; otra persona lo paga y se anula el por pagar sin movimiento', async () => {
    await fijar(conBancos, 'bloquear');

    const registrado = await registrarConBancos();

    expect(registrado.cuerpo.descuento).toMatchObject({ estado: 'por_pagar', movimientoId: null });
    expect(registrado.cuerpo.advertencias).toEqual([]);
    const id = registrado.cuerpo.descuento.id;
    const anulado = await conBancos.propietario.post(`/api/planilla/descuentos/${id}/anular`, {
      motivo: 'Se registró por error',
    });
    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    expect(anulado.cuerpo.estado).toBe('anulado');
    await fijar(conBancos, null);
  });
});

describe('sin Bancos, en efectivo', () => {
  it('con avisar se paga en el acto con aviso', async () => {
    await fijar(sinBancos, 'avisar');

    const registrado = await registrarEfectivo();

    expect(registrado.cuerpo.descuento.estado).toBe('vigente');
    expect(codigos(registrado.cuerpo)).toEqual(['registra_y_paga']);
  });

  it('con bloquear lo paga otra persona, que anota quién entrega el efectivo', async () => {
    await fijar(sinBancos, 'bloquear');

    const registrado = await registrarEfectivo();
    const id = registrado.cuerpo.descuento.id;
    const mismo = await sinBancos.propietario.post(`/api/planilla/anticipos/${id}/pagar`, {
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    });
    const pagado = await otroSinBancos.post(`/api/planilla/anticipos/${id}/pagar`, {
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    });

    expect(registrado.cuerpo.descuento.estado).toBe('por_pagar');
    expect(mismo.cuerpo.error.codigo).toBe('quien_registro_no_paga_el_anticipo');
    expect(pagado.estado, JSON.stringify(pagado.cuerpo)).toBe(200);
    expect(pagado.cuerpo.descuento).toMatchObject({ estado: 'vigente', pagador: 'Caja de la finca' });
    expect((await auditoriaDe(id)).map((fila) => fila.accion)).toEqual(['crear', 'pagar']);
    await fijar(sinBancos, null);
  });

  it('quien no tiene el permiso de pagar anticipos no paga uno por pagar', async () => {
    await fijar(sinBancos, 'bloquear');
    const registrado = await registrarEfectivo();
    const sinPermiso = await crearUsuarioConPermisos(entorno, sinBancos, {
      nombres: 'Sin',
      apellidos: 'Permiso',
      permisos: [...PERMISOS_BASE_DE_DESCUENTOS, 'planilla.descuentos.ver', 'planilla.montos.ver'],
    });

    const respuesta = await sinPermiso.post(`/api/planilla/anticipos/${registrado.cuerpo.descuento.id}/pagar`, {
      forma: 'efectivo_sin_banco',
      constancia: 'firma',
      pagador: 'Caja de la finca',
    });

    expect(respuesta.estado).toBe(403);
    await fijar(sinBancos, null);
  });
});
