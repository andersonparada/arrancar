import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  operadorDePrueba,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FuncionesDeEmpresa } from '../../../dominio/funciones-de-empresa.js';
import type { SolicitudDeCambioDeFunciones } from '../../dto/funciones.dto.js';
import {
  AutorizacionesEnMemoria,
  CandadoEnMemoria,
  ConsultasParaApagarEnMemoria,
  FuncionesEnMemoria,
  InventariosPeriodicosEnMemoria,
  ModulosParaEncenderEnMemoria,
  NovedadesDeAccesoEnMemoria,
  PerdidasDeAccesoEnMemoria,
  PersonasEnMemoria,
} from '../../funciones/dobles-de-funciones.soporte.js';
import { RevisorAlApagar } from '../../funciones/revisor-al-apagar.js';
import { RevisorAlEncender } from '../../funciones/revisor-al-encender.js';
import { LimiteDeFallosPorUsuario } from '../../funciones/limite-de-fallos-por-usuario.js';
import { PreparadorDeAutorizacion } from '../../funciones/preparador-de-autorizacion.js';
import { SegundaPersona } from '../../funciones/segunda-persona.js';
import { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { CambiarFunciones } from './cambiar-funciones.js';

const DE_FABRICA: FuncionesDeEmpresa = { caja: false, credito: true, cartera: true, controlDeExistencias: true };
const CON_CAJA: FuncionesDeEmpresa = { ...DE_FABRICA, caja: true };
const YO = 'usuario-yo';
const OTRA = 'usuario-otra';

let funciones: FuncionesEnMemoria;
let candado: CandadoEnMemoria;
let consultas: ConsultasParaApagarEnMemoria;
let personas: PersonasEnMemoria;
let modulos: ModulosParaEncenderEnMemoria;
let autorizaciones: AutorizacionesEnMemoria;
let inventarios: InventariosPeriodicosEnMemoria;
let auditoria: AuditoriaEnMemoria;
let cambiar: CambiarFunciones;
let operador: Operador;

beforeEach(() => {
  funciones = new FuncionesEnMemoria(CON_CAJA);
  candado = new CandadoEnMemoria();
  consultas = new ConsultasParaApagarEnMemoria();
  modulos = new ModulosParaEncenderEnMemoria();
  personas = new PersonasEnMemoria([YO, OTRA], { 'otra:clave-de-otra': OTRA, 'yo:clave-de-yo': YO });
  autorizaciones = new AutorizacionesEnMemoria();
  inventarios = new InventariosPeriodicosEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const guardia = new GuardiaDeFunciones({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    funciones,
    candado,
  });
  cambiar = new CambiarFunciones({
    guardia,
    funciones,
    candado,
    revisor: new RevisorAlApagar(consultas),
    encendido: new RevisorAlEncender(modulos),
    autorizacion: new PreparadorDeAutorizacion({
      guardia,
      segundaPersona: new SegundaPersona(personas, 'cuentas-por-cobrar.funciones.configurar'),
      perdidas: new PerdidasDeAccesoEnMemoria(),
      novedades: new NovedadesDeAccesoEnMemoria(),
      permiso: 'cuentas-por-cobrar.funciones.configurar',
      limite: new LimiteDeFallosPorUsuario(),
      auditoria,
    }),
    autorizaciones,
    inventarios,
    auditoria,
    reloj: new RelojFijo('2026-11-30'),
  });
  operador = operadorDePrueba({ usuarioId: YO, recursosAlcanceTotal: ['cuentas-por-cobrar.cajas'] });
});

const solicitud = (cambios: Partial<SolicitudDeCambioDeFunciones> = {}): SolicitudDeCambioDeFunciones => ({
  ...CON_CAJA,
  motivo: 'Cambio de prueba',
  ...cambios,
});

const conOtra = { usuario: 'otra', contrasena: 'clave-de-otra' };

describe('CambiarFunciones: encender y reglas generales', () => {
  it('toma el candado exclusivo, guarda lo nuevo y audita configurar con el antes y el después', async () => {
    funciones.actuales = DE_FABRICA;

    const resultado = await cambiar.ejecutar(operador, solicitud({ caja: true, motivo: 'Abrimos caja' }));

    expect(resultado).toEqual(CON_CAJA);
    expect(candado.orden).toEqual(['exclusivo']);
    expect(funciones.actuales).toEqual(CON_CAJA);
    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'cuentas-por-cobrar.funciones',
      registroId: operador.empresaId,
      accion: 'configurar',
      motivo: 'Abrimos caja',
      anterior: { antes: DE_FABRICA, despues: CON_CAJA, apaga: [], enciende: ['caja'] },
    });
  });

  it('encender la caja sin Bancos se rechaza con caja_sin_bancos y no cambia nada', async () => {
    funciones.actuales = DE_FABRICA;
    modulos.bancos = false;

    await expect(cambiar.ejecutar(operador, solicitud({ caja: true }))).rejects.toMatchObject({
      codigo: 'caja_sin_bancos',
    });
    expect(funciones.actuales).toEqual(DE_FABRICA);
    expect(auditoria.entradas).toHaveLength(0);
  });

  it('encender el control de existencias sin Inventarios se rechaza', async () => {
    funciones.actuales = { ...CON_CAJA, controlDeExistencias: false };
    modulos.inventarios = false;
    const encender = cambiar.ejecutar(operador, solicitud({ controlDeExistencias: true }));
    await expect(encender).rejects.toMatchObject({ codigo: 'existencias_sin_inventarios' });
  });

  it('sin Bancos, fiar y la cartera siguen cambiándose, aun con una caja encendida de antes', async () => {
    modulos.bancos = false;
    funciones.actuales = { ...CON_CAJA, credito: false, cartera: false };

    await cambiar.ejecutar(operador, solicitud({ credito: true, cartera: true }));

    expect(funciones.actuales).toEqual(CON_CAJA);
  });

  it('si nada cambia no guarda ni audita', async () => {
    await cambiar.ejecutar(operador, solicitud());

    expect(auditoria.entradas).toEqual([]);
  });

  it('sin la fila de funciones falla cerrado', async () => {
    funciones.actuales = null;

    await expect(cambiar.ejecutar(operador, solicitud())).rejects.toMatchObject({ codigo: 'funciones_sin_configurar' });
  });

  it('el crédito sin cartera se rechaza y no cambia nada', async () => {
    await expect(cambiar.ejecutar(operador, solicitud({ cartera: false }))).rejects.toMatchObject({
      codigo: 'credito_sin_cartera',
    });
    expect(funciones.actuales).toEqual(CON_CAJA);
  });
});

describe('CambiarFunciones: apagar el crédito y la cartera', () => {
  it('el crédito siempre se puede apagar, aunque la cartera tenga saldos, y no pide segunda persona', async () => {
    consultas.saldos = { porCobrarCentavos: 500_00, aFavorCentavos: 0, clientes: 2 };

    await cambiar.ejecutar(operador, solicitud({ credito: false }));

    expect(funciones.actuales).toEqual({ ...CON_CAJA, credito: false });
    expect(autorizaciones.registradas).toEqual([]);
  });

  it('la cartera con un saldo por cobrar no se apaga, y el mensaje dice cuánto y de cuántos', async () => {
    consultas.saldos = { porCobrarCentavos: 1250_50, aFavorCentavos: 0, clientes: 3 };

    const intento = cambiar.ejecutar(operador, solicitud({ credito: false, cartera: false }));

    await expect(intento).rejects.toMatchObject({
      codigo: 'cartera_con_saldos',
      detalles: { porCobrarCentavos: 1250_50, clientes: 3 },
    });
    expect(funciones.actuales).toEqual(CON_CAJA);
  });

  it('un saldo a favor, aunque sea de un anticipo, también la retiene', async () => {
    consultas.saldos = { porCobrarCentavos: 0, aFavorCentavos: 75_00, clientes: 1 };

    await expect(cambiar.ejecutar(operador, solicitud({ credito: false, cartera: false }))).rejects.toMatchObject({
      codigo: 'cartera_con_saldos',
    });
  });

  it('sin saldos la cartera se apaga junto con el crédito', async () => {
    await cambiar.ejecutar(operador, solicitud({ credito: false, cartera: false }));

    expect(funciones.actuales).toEqual({ ...CON_CAJA, credito: false, cartera: false });
  });
});

describe('CambiarFunciones: apagar la caja', () => {
  const apagarCaja = () => solicitud({ caja: false, segundaPersona: conOtra });

  it.each([
    ['un turno abierto', () => (consultas.turnos = 1), 'caja_con_turno_abierto'],
    ['efectivo en tránsito', () => (consultas.enTransito = 2), 'caja_con_efectivo_en_transito'],
    ['una caja que cerró con efectivo', () => (consultas.sinRetirar = 1), 'caja_con_efectivo_sin_retirar'],
  ])('se rechaza con %s', async (_caso, preparar, codigo) => {
    preparar();

    await expect(cambiar.ejecutar(operador, apagarCaja())).rejects.toMatchObject({ codigo });
    expect(funciones.actuales).toEqual(CON_CAJA);
  });

  it('exige ver todas las cajas: sin eso la revisión vería cero filas y fallaría abierta', async () => {
    const sinAlcance = { ...operador, recursosAlcanceTotal: [] };

    await expect(cambiar.ejecutar(sinAlcance, apagarCaja())).rejects.toMatchObject({
      codigo: 'requiere_ver_todas_las_cajas',
    });
  });

  it('con otra persona con el permiso exige su autorización y la deja registrada y auditada', async () => {
    await expect(cambiar.ejecutar(operador, solicitud({ caja: false }))).rejects.toMatchObject({
      codigo: 'autorizacion_requerida',
    });

    await cambiar.ejecutar(operador, apagarCaja());

    expect(funciones.actuales).toEqual(DE_FABRICA);
    expect(autorizaciones.registradas).toMatchObject([{ solicitadaPor: YO, autorizadaPor: OTRA, autoaprobada: false }]);
    expect(auditoria.acciones()).toEqual([
      'cuentas-por-cobrar.autorizaciones:autorizar',
      'cuentas-por-cobrar.funciones:configurar',
    ]);
  });

  it('la credencial de la misma persona o de quien no tiene el permiso no sirve', async () => {
    const mismaPersona = solicitud({ caja: false, segundaPersona: { usuario: 'yo', contrasena: 'clave-de-yo' } });
    const desconocida = solicitud({ caja: false, segundaPersona: { usuario: 'otra', contrasena: 'mal' } });

    for (const intento of [mismaPersona, desconocida]) {
      await expect(cambiar.ejecutar(operador, intento)).rejects.toMatchObject({ codigo: 'autorizacion_invalida' });
    }
    expect(funciones.actuales).toEqual(CON_CAJA);
  });

  it('en un negocio de una sola persona se permite y queda autoaprobada', async () => {
    personas.usuariosConPermiso = [YO];

    await cambiar.ejecutar(operador, solicitud({ caja: false }));

    expect(autorizaciones.registradas).toMatchObject([{ autorizadaPor: YO, autoaprobada: true }]);
  });
});

describe('CambiarFunciones: apagar el control de existencias', () => {
  const apagarExistencias = (cambios: Partial<SolicitudDeCambioDeFunciones> = {}) =>
    solicitud({ controlDeExistencias: false, segundaPersona: conOtra, ...cambios });

  it('se rechaza con descargas pendientes', async () => {
    consultas.descargas = 4;

    await expect(cambiar.ejecutar(operador, apagarExistencias())).rejects.toMatchObject({
      codigo: 'existencias_con_pendientes',
    });
  });

  it('sin mercadería se apaga con segunda persona y sin conteo', async () => {
    await cambiar.ejecutar(operador, apagarExistencias());

    expect(funciones.actuales).toEqual({ ...CON_CAJA, controlDeExistencias: false });
    expect(inventarios.conteos).toEqual([]);
  });

  it('con mercadería exige el conteo a la fecha del cambio', async () => {
    consultas.existencias = true;

    await expect(cambiar.ejecutar(operador, apagarExistencias())).rejects.toMatchObject({
      codigo: 'existencias_sin_conteo',
    });
    expect(inventarios.conteos).toEqual([]);
  });

  it('con mercadería y conteo lo deja como inventario periódico, a la fecha de hoy y en centavos', async () => {
    consultas.existencias = true;

    await cambiar.ejecutar(operador, apagarExistencias({ conteo: { valor: '1234.50' } }));

    expect(inventarios.conteos).toEqual([
      { fecha: '2026-11-30', valorCentavos: 123_450, contadoPor: YO, autorizadoPor: OTRA, motivo: 'Cambio de prueba' },
    ]);
    expect(auditoria.entradas.at(-1)?.anterior).toMatchObject({ conteoCentavos: 123_450 });
  });
  it('un segundo conteo del mismo día reemplaza al anterior y deja el rastro de la anulación', async () => {
    consultas.existencias = true;
    await cambiar.ejecutar(operador, apagarExistencias({ conteo: { valor: '100.00' } }));
    funciones.actuales = CON_CAJA;

    await cambiar.ejecutar(operador, apagarExistencias({ conteo: { valor: '120.00' } }));

    const anulacion = auditoria.entradas.find((entrada) => entrada.accion === 'anular');
    expect(anulacion).toMatchObject({
      recurso: 'cuentas-por-cobrar.inventarios-periodicos',
      anterior: { valorCentavos: 10_000 },
    });
    expect(inventarios.conteos.at(-1)).toMatchObject({ valorCentavos: 12_000 });
  });
});
