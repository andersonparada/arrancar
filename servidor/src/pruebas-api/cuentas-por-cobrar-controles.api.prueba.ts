import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/cuentas-por-cobrar/controles';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

const controles = (cambios: Record<string, unknown> = {}) => ({
  topeDeDescuentoSinPermiso: 5,
  topeMaximoDeDescuento: 20,
  topeDeGasto: '150.50',
  topeDeCobroDirecto: '0.00',
  minutosDeBloqueo: 10,
  sinExistencia: 'bloquear',
  loteVencido: 'bloquear',
  alExcederElLimiteDeCredito: 'avisar',
  arqueoCiego: 'siempre',
  toleranciaDeCierre: '2.00',
  montoDeDevolucionSinAutorizacion: '0.00',
  diasParaAceptarDevoluciones: null,
  ...cambios,
});

/** Cambiar un control auditado pide el motivo. */
const conMotivo = (cambios: Record<string, unknown> = {}) => ({ ...controles(cambios), motivo: 'Lo acordó el dueño' });

beforeAll(async () => {
  const modulos = ['terceros', 'cuentas-por-cobrar'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Controles', usuario: 'propietariocontroles', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Controles ajena',
    usuario: 'propietariocontrolesajena',
    modulos,
  });
});

describe('controles de ventas y caja por API', () => {
  it('sin cambios devuelve los predeterminados, con los montos como texto', async () => {
    const actuales = await cuenta.propietario.get(RUTA);

    expect(actuales.cuerpo).toEqual({
      topeDeDescuentoSinPermiso: 0,
      topeMaximoDeDescuento: 100,
      topeDeGasto: '0.00',
      topeDeCobroDirecto: '0.00',
      minutosDeBloqueo: 5,
      sinExistencia: 'descarga_pendiente',
      loteVencido: 'bloquear',
      alExcederElLimiteDeCredito: 'pedir_permiso',
      arqueoCiego: 'segun_usuarios',
      toleranciaDeCierre: '0.00',
      montoDeDevolucionSinAutorizacion: '0.00',
      diasParaAceptarDevoluciones: null,
    });
  });

  it('el plazo para devolver se puede volver a dejar en blanco', async () => {
    expect((await cuenta.propietario.put(RUTA, conMotivo({ diasParaAceptarDevoluciones: 15 }))).estado).toBe(200);
    const enBlanco = await cuenta.propietario.put(RUTA, conMotivo({ diasParaAceptarDevoluciones: null }));

    expect(enBlanco.estado, JSON.stringify(enBlanco.cuerpo)).toBe(200);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toMatchObject({ diasParaAceptarDevoluciones: null });
  });

  it('se guardan para la empresa y no cambian a otra cuenta', async () => {
    const guardados = await cuenta.propietario.put(RUTA, conMotivo());

    expect(guardados.estado).toBe(200);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toEqual(controles());
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toMatchObject({
      topeDeGasto: '0.00',
      arqueoCiego: 'segun_usuarios',
    });
  });

  it('el cambio queda en la auditoría con el antes y el después, y sin cambios no se audita', async () => {
    await cuenta.propietario.put(RUTA, conMotivo({ minutosDeBloqueo: 15 }));
    await cuenta.propietario.put(RUTA, conMotivo({ minutosDeBloqueo: 15 }));

    const entradas = await comoPropietario<{
      accion: string;
      anterior: { antes: { minutosDeBloqueo: number }; despues: { minutosDeBloqueo: number } };
    }>(
      `select accion, anterior from core.auditoria where recurso = 'cuentas-por-cobrar.controles' and registro_id = $1 order by creado_en, id`,
      [cuenta.empresaId],
    );

    const ultima = entradas.at(-1)!;
    expect(ultima.accion).toBe('configurar');
    expect(ultima.anterior.antes.minutosDeBloqueo).toBe(10);
    expect(ultima.anterior.despues.minutosDeBloqueo).toBe(15);
    expect(entradas.filter((entrada) => entrada.anterior.despues.minutosDeBloqueo === 15)).toHaveLength(1);
  });

  it('cambiar un tope pide el motivo y deja su rastro permanente; lo no auditado no lo pide', async () => {
    await cuenta.propietario.put(RUTA, conMotivo());
    const actuales = controles({ minutosDeBloqueo: 20 });
    expect((await cuenta.propietario.put(RUTA, actuales)).estado).toBe(200);

    const sinMotivo = await cuenta.propietario.put(RUTA, controles({ topeDeGasto: '900.00', minutosDeBloqueo: 30 }));

    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_configuracion_requerido');
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toEqual(actuales);
    const rastro = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where recurso = 'cuentas-por-cobrar.configuracion' and empresa_id = $1
       and registro_id = 'cuentas-por-cobrar.movimientos.tope_de_gasto'`,
      [cuenta.empresaId],
    );
    expect(rastro).toContainEqual({ motivo: 'Lo acordó el dueño' });
  });

  it('rechaza lo incoherente o fuera de rango', async () => {
    const descuentos = await cuenta.propietario.put(
      RUTA,
      conMotivo({ topeDeDescuentoSinPermiso: 30, topeMaximoDeDescuento: 20 }),
    );
    const tolerancia = await cuenta.propietario.put(RUTA, conMotivo({ toleranciaDeCierre: '100.01' }));
    const minutos = await cuenta.propietario.put(RUTA, conMotivo({ minutosDeBloqueo: 90 }));
    const opcion = await cuenta.propietario.put(RUTA, conMotivo({ arqueoCiego: 'quizas' }));

    expect(descuentos.cuerpo.error.codigo).toBe('controles_invalidos');
    expect(tolerancia.cuerpo.error.codigo).toBe('controles_invalidos');
    expect(minutos.estado).toBe(400);
    expect(opcion.estado).toBe(400);
  });

  it('un monto negativo se rechaza sin cambiar nada ni auditar', async () => {
    const antes = (await cuenta.propietario.get(RUTA)).cuerpo;
    const registrosAntes = await comoPropietario(
      `select id from core.auditoria where recurso = 'cuentas-por-cobrar.controles' and registro_id = $1`,
      [cuenta.empresaId],
    );

    const gasto = await cuenta.propietario.put(RUTA, conMotivo({ topeDeDescuentoSinPermiso: 9, topeDeGasto: '-5.00' }));
    const tolerancia = await cuenta.propietario.put(
      RUTA,
      conMotivo({ topeDeDescuentoSinPermiso: 9, toleranciaDeCierre: '-1' }),
    );

    expect(gasto.cuerpo.error.codigo).toBe('controles_invalidos');
    expect(tolerancia.cuerpo.error.codigo).toBe('controles_invalidos');
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toEqual(antes);
    const registrosDespues = await comoPropietario(
      `select id from core.auditoria where recurso = 'cuentas-por-cobrar.controles' and registro_id = $1`,
      [cuenta.empresaId],
    );
    expect(registrosDespues).toHaveLength(registrosAntes.length);
  });

  it('solo quien tiene controles.configurar los ve y los cambia', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Sin',
      apellidos: 'Permiso',
      permisos: ['cuentas-por-cobrar.formas.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(403);
    expect((await lector.put(RUTA, conMotivo())).estado).toBe(403);
  });
});
